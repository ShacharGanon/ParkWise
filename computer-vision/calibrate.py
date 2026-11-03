import cv2
import json
import os
import sys
import urllib.request
import urllib.error
import numpy as np

sys.path.append(os.path.join(os.path.dirname(__file__), "src"))
from config_loader import SpotConfigLoader

BACKEND_SYNC_URL = "http://localhost:5000/api/cv/sync-spots"

def sync_spots_to_backend(spots):
    """Synchronize calibrated spots with types and calculated distances to backend DB."""
    try:
        payload = json.dumps({"spots": spots}).encode("utf-8")
        req = urllib.request.Request(
            BACKEND_SYNC_URL,
            data=payload,
            headers={"Content-Type": "application/json"},
            method="POST"
        )
        with urllib.request.urlopen(req, timeout=3) as resp:
            if resp.status == 200:
                print(f"[Backend Sync] Successfully synced {len(spots)} spots to backend database!")
                return True
    except Exception as e:
        print(f"[Backend Sync Warning] Could not sync to backend directly ({e}). Saved locally to JSON.")
    return False

def calculate_spot_metrics(polygon_pts):
    """
    Calculate center, normalized Y position, and distance from entrance.
    In camera perspective, the bottom of the frame (Y close to 1.0) is near the entrance.
    As Y decreases towards 0.0, the spot is further inside the garage.
    """
    xs = [pt[0] for pt in polygon_pts]
    ys = [pt[1] for pt in polygon_pts]
    center_x = round(sum(xs) / len(xs), 3)
    center_y = round(sum(ys) / len(ys), 3)

    # Invert Y distance so closer to entrance (high Y) has lower distance
    # Distance scales realistically from 7m (closest) to 25m (farthest)
    clamped_y = max(0.05, min(0.95, center_y))
    dist_weight = round(7.0 + (1.0 - clamped_y) * 18.0, 1)

    return center_x, center_y, dist_weight

def main():
    print("=" * 70)
    print("   ParkWise - Professional Interactive Spot Calibrator")
    print("=" * 70)

    loader = SpotConfigLoader()
    camera_source = loader.get_camera_source()

    cap = cv2.VideoCapture(camera_source)
    if not cap.isOpened():
        print(f"Error: Could not open camera {camera_source}")
        return

    ret, frame = cap.read()
    if not ret or frame is None:
        print("Error: Could not capture frame from camera.")
        cap.release()
        return

    height, width = frame.shape[:2]
    print(f"Camera frame resolution: {width}x{height}")
    print("\nInstructions:")
    print(" 1. Click on the spot type button [ACCESSIBLE] / [ELECTRIC] / [REGULAR] to change type.")
    print(" 2. Click 4 corners around each parking spot.")
    print("    -> It automatically calculates distance and advances to next spot!")
    print(" 3. When finished, click [SAVE & SYNC] or press 's' / Space / Enter.")
    print(" 4. To undo: click [UNDO] or press 'u' / Backspace.\n")

    calibrated_spots = []
    clicks = []
    spot_counter = 1
    save_requested = False

    # Current selected spot type
    current_spot_type = "ACCESSIBLE"  # Initial default

    # UI Button dimensions (x1, y1, x2, y2)
    BTN_ACCESSIBLE = (10, 6, 125, 42)
    BTN_ELECTRIC   = (135, 6, 235, 42)
    BTN_REGULAR    = (245, 6, 345, 42)

    BTN_UNDO = (width - 250, 6, width - 150, 42)
    BTN_SAVE = (width - 140, 6, width - 10, 42)

    def mouse_callback(event, x, y, flags, param):
        nonlocal clicks, spot_counter, save_requested, current_spot_type

        if event == cv2.EVENT_LBUTTONDOWN:
            # Check type selector clicks
            if BTN_ACCESSIBLE[0] <= x <= BTN_ACCESSIBLE[2] and BTN_ACCESSIBLE[1] <= y <= BTN_ACCESSIBLE[3]:
                current_spot_type = "ACCESSIBLE"
                print("Selected spot type: ACCESSIBLE (Disabled)")
                return

            if BTN_ELECTRIC[0] <= x <= BTN_ELECTRIC[2] and BTN_ELECTRIC[1] <= y <= BTN_ELECTRIC[3]:
                current_spot_type = "ELECTRIC"
                print("Selected spot type: ELECTRIC (EV Charging)")
                return

            if BTN_REGULAR[0] <= x <= BTN_REGULAR[2] and BTN_REGULAR[1] <= y <= BTN_REGULAR[3]:
                current_spot_type = "REGULAR"
                print("Selected spot type: REGULAR")
                return

            # Check [SAVE & SYNC]
            if BTN_SAVE[0] <= x <= BTN_SAVE[2] and BTN_SAVE[1] <= y <= BTN_SAVE[3]:
                save_requested = True
                return

            # Check [UNDO]
            if BTN_UNDO[0] <= x <= BTN_UNDO[2] and BTN_UNDO[1] <= y <= BTN_UNDO[3]:
                if clicks:
                    clicks.pop()
                    print(f"Undid point (now at {len(clicks)}/4)")
                elif calibrated_spots:
                    deleted = calibrated_spots.pop()
                    spot_counter = max(1, spot_counter - 1)
                    print(f"Removed spot {deleted['spot_code']}")
                return

            # Don't register points if clicked in the top header bar (Y < 50)
            if y < 50:
                return

            # Normal spot corner click
            norm_x = round(x / width, 3)
            norm_y = round(y / height, 3)
            clicks.append([norm_x, norm_y])
            current_code = f"A{spot_counter:02d}"
            print(f"[{current_code}] Point {len(clicks)}/4: ({x}, {y})")

            # Auto-advance as soon as 4 corners are clicked!
            if len(clicks) == 4:
                cx, cy, dist_weight = calculate_spot_metrics(clicks)
                calibrated_spots.append({
                    "spot_code": current_code,
                    "spot_type": current_spot_type,
                    "distance_weight": dist_weight,
                    "center": [cx, cy],
                    "polygon": clicks.copy()
                })
                print(f"-> Spot {current_code} recorded! Type: {current_spot_type}, Distance: {dist_weight}m")
                print(f"   Moving to A{spot_counter + 1:02d}...")
                clicks.clear()
                spot_counter += 1

                # Smart auto-advance type recommendation
                if spot_counter == 3 and current_spot_type == "ACCESSIBLE":
                    current_spot_type = "ELECTRIC"
                elif spot_counter == 5 and current_spot_type == "ELECTRIC":
                    current_spot_type = "REGULAR"

    window_name = "ParkWise - Dynamic Spot Calibrator"
    cv2.namedWindow(window_name, cv2.WINDOW_NORMAL)
    cv2.setMouseCallback(window_name, mouse_callback)

    while True:
        # Read continuous live video stream from camera
        ret, live_frame = cap.read()
        if ret and live_frame is not None:
            frame = live_frame

        display = frame.copy()
        current_code = f"A{spot_counter:02d}"

        # Draw already completed spots (color coded by type)
        for s in calibrated_spots:
            pts = np.array([[int(pt[0] * width), int(pt[1] * height)] for pt in s["polygon"]], dtype=np.int32)
            stype = s.get("spot_type", "REGULAR")
            
            # Color by type: Accessible (Blue), Electric (Yellow), Regular (Green)
            if stype == "ACCESSIBLE":
                color = (255, 120, 0) # Blue
            elif stype == "ELECTRIC":
                color = (0, 215, 255) # Yellow/Gold
            else:
                color = (0, 230, 70)  # Green

            cv2.polylines(display, [pts], True, color, 2)
            bx, by, bw, bh = cv2.boundingRect(pts)
            
            # Badge with spot code + distance
            badge_text = f"{s['spot_code']} ({s.get('distance_weight', 10)}m)"
            cv2.rectangle(display, (bx, by - 22), (bx + 85, by), color, -1)
            cv2.putText(display, badge_text, (bx + 3, by - 6), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (0, 0, 0), 1, cv2.LINE_AA)

        # Draw points clicked so far for the active spot (Red dots)
        for idx, pt in enumerate(clicks):
            px, py = int(pt[0] * width), int(pt[1] * height)
            cv2.circle(display, (px, py), 6, (0, 0, 255), -1)
            cv2.putText(display, str(idx + 1), (px + 8, py - 6), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 0, 255), 2)

        # Draw connecting line between clicked points (Black line with white outline for clear visibility)
        if len(clicks) >= 2:
            pts_preview = np.array([[int(p[0] * width), int(p[1] * height)] for p in clicks], dtype=np.int32)
            cv2.polylines(display, [pts_preview], False, (255, 255, 255), 3)  # White outline
            cv2.polylines(display, [pts_preview], False, (0, 0, 0), 2)        # Black core line

        # Top Control Banner background
        cv2.rectangle(display, (0, 0), (width, 50), (20, 20, 30), -1)

        # Draw Spot Type Buttons with selection highlight
        # ACCESSIBLE
        is_acc = current_spot_type == "ACCESSIBLE"
        acc_bg = (255, 120, 0) if is_acc else (60, 40, 20)
        cv2.rectangle(display, (BTN_ACCESSIBLE[0], BTN_ACCESSIBLE[1]), (BTN_ACCESSIBLE[2], BTN_ACCESSIBLE[3]), acc_bg, -1)
        if is_acc:
            cv2.rectangle(display, (BTN_ACCESSIBLE[0], BTN_ACCESSIBLE[1]), (BTN_ACCESSIBLE[2], BTN_ACCESSIBLE[3]), (255, 255, 255), 2)
        cv2.putText(display, "ACCESSIBLE", (BTN_ACCESSIBLE[0] + 10, BTN_ACCESSIBLE[1] + 24), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (255, 255, 255), 1, cv2.LINE_AA)

        # ELECTRIC
        is_elec = current_spot_type == "ELECTRIC"
        elec_bg = (0, 200, 230) if is_elec else (40, 50, 20)
        cv2.rectangle(display, (BTN_ELECTRIC[0], BTN_ELECTRIC[1]), (BTN_ELECTRIC[2], BTN_ELECTRIC[3]), elec_bg, -1)
        if is_elec:
            cv2.rectangle(display, (BTN_ELECTRIC[0], BTN_ELECTRIC[1]), (BTN_ELECTRIC[2], BTN_ELECTRIC[3]), (255, 255, 255), 2)
        cv2.putText(display, "ELECTRIC", (BTN_ELECTRIC[0] + 14, BTN_ELECTRIC[1] + 24), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (0, 0, 0) if is_elec else (255, 255, 255), 1, cv2.LINE_AA)

        # REGULAR
        is_reg = current_spot_type == "REGULAR"
        reg_bg = (0, 200, 70) if is_reg else (20, 50, 30)
        cv2.rectangle(display, (BTN_REGULAR[0], BTN_REGULAR[1]), (BTN_REGULAR[2], BTN_REGULAR[3]), reg_bg, -1)
        if is_reg:
            cv2.rectangle(display, (BTN_REGULAR[0], BTN_REGULAR[1]), (BTN_REGULAR[2], BTN_REGULAR[3]), (255, 255, 255), 2)
        cv2.putText(display, "REGULAR", (BTN_REGULAR[0] + 16, BTN_REGULAR[1] + 24), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (255, 255, 255), 1, cv2.LINE_AA)

        # Status text in middle
        info_x = BTN_REGULAR[2] + 20
        cv2.putText(
            display,
            f"Spot: {current_code} ({len(clicks)}/4 pts) | Total: {len(calibrated_spots)}",
            (info_x, 30),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.55,
            (0, 255, 255),
            1,
            cv2.LINE_AA,
        )

        # Draw on-screen [UNDO] button (Orange)
        cv2.rectangle(display, (BTN_UNDO[0], BTN_UNDO[1]), (BTN_UNDO[2], BTN_UNDO[3]), (0, 140, 230), -1)
        cv2.putText(display, "UNDO", (BTN_UNDO[0] + 25, BTN_UNDO[1] + 24), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1, cv2.LINE_AA)

        # Draw on-screen [SAVE & SYNC] button (Green)
        cv2.rectangle(display, (BTN_SAVE[0], BTN_SAVE[1]), (BTN_SAVE[2], BTN_SAVE[3]), (0, 180, 50), -1)
        cv2.putText(display, "SAVE & SYNC", (BTN_SAVE[0] + 10, BTN_SAVE[1] + 24), cv2.FONT_HERSHEY_SIMPLEX, 0.48, (255, 255, 255), 1, cv2.LINE_AA)

        cv2.imshow(window_name, display)
        key = cv2.waitKey(20) & 0xFF

        # Keyboard shortcuts for types: '1' -> Accessible, '2' -> Electric, '3' -> Regular
        if key == ord('1'):
            current_spot_type = "ACCESSIBLE"
            print("Switched type to ACCESSIBLE")
        elif key == ord('2'):
            current_spot_type = "ELECTRIC"
            print("Switched type to ELECTRIC")
        elif key == ord('3'):
            current_spot_type = "REGULAR"
            print("Switched type to REGULAR")

        # Check for save trigger (mouse button click or keyboard keys)
        if save_requested or key in (ord('s'), ord('S'), 13, 32, 227):
            if not calibrated_spots and len(clicks) < 4:
                print("No spots calibrated yet. Click 4 corners around a spot first.")
                save_requested = False
                continue

            with open(loader.config_path, "r", encoding="utf-8") as f:
                data = json.load(f)
            data["spots"] = calibrated_spots
            with open(loader.config_path, "w", encoding="utf-8") as f:
                json.dump(data, f, indent=2)

            print(f"\n[Saved] Successfully saved {len(calibrated_spots)} spots to {loader.config_path}!")

            # Immediately synchronize with backend and database!
            sync_spots_to_backend(calibrated_spots)
            break

        # Quit without saving (Esc = 27, 'q', 'Q', '/')
        if key in (27, ord('q'), ord('Q'), ord('/')):
            print("Calibration cancelled.")
            break

        # Undo last point ('u', 'U', Backspace = 8, Hebrew 'ו')
        if key in (ord('u'), ord('U'), 8, 240):
            if clicks:
                clicks.pop()
                print(f"Undid click (now at {len(clicks)}/4)")
            elif calibrated_spots:
                deleted = calibrated_spots.pop()
                spot_counter = max(1, spot_counter - 1)
                print(f"Removed spot {deleted['spot_code']}")

    cap.release()
    cv2.destroyAllWindows()

if __name__ == "__main__":
    main()
