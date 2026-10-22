import cv2
import json
import os
import sys
import numpy as np

sys.path.append(os.path.join(os.path.dirname(__file__), "src"))
from config_loader import SpotConfigLoader

def main():
    print("=" * 70)
    print("   ParkWise - Smart Interactive Spot Calibrator")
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
    print("\nEasy Instructions:")
    print(" 1. Click 4 corners around each parking spot.")
    print("    -> It will AUTOMATICALLY save each spot and advance to the next (A01 -> A02 -> A03)!")
    print(" 2. When you finish all spots, click the green [SAVE & EXIT] button with your mouse,")
    print("    or press 's' / Space / Enter on your keyboard.")
    print(" 3. To undo a click: click the [UNDO] button or press 'u' / Backspace.\n")

    calibrated_spots = []
    clicks = []
    spot_counter = 1
    save_requested = False

    # Define on-screen clickable buttons (x1, y1, x2, y2)
    BTN_SAVE = (width - 160, 5, width - 10, 42)
    BTN_UNDO = (width - 250, 5, width - 170, 42)

    def mouse_callback(event, x, y, flags, param):
        nonlocal clicks, spot_counter, save_requested

        if event == cv2.EVENT_LBUTTONDOWN:
            # Check if clicked on [SAVE & EXIT] button
            if BTN_SAVE[0] <= x <= BTN_SAVE[2] and BTN_SAVE[1] <= y <= BTN_SAVE[3]:
                save_requested = True
                return

            # Check if clicked on [UNDO] button
            if BTN_UNDO[0] <= x <= BTN_UNDO[2] and BTN_UNDO[1] <= y <= BTN_UNDO[3]:
                if clicks:
                    clicks.pop()
                    print(f"Undid click (now at {len(clicks)}/4)")
                elif calibrated_spots:
                    deleted = calibrated_spots.pop()
                    spot_counter = max(1, spot_counter - 1)
                    print(f"Removed spot {deleted['spot_code']}")
                return

            # Normal spot corner click
            norm_x = round(x / width, 3)
            norm_y = round(y / height, 3)
            clicks.append([norm_x, norm_y])
            current_code = f"A{spot_counter:02d}"
            print(f"[{current_code}] Point {len(clicks)}/4: ({x}, {y})")

            # Auto-advance as soon as 4 corners are clicked!
            if len(clicks) == 4:
                calibrated_spots.append({
                    "spot_code": current_code,
                    "spot_type": "ACCESSIBLE" if spot_counter <= 2 else ("ELECTRIC" if spot_counter <= 4 else "REGULAR"),
                    "polygon": clicks.copy()
                })
                print(f"-> Spot {current_code} recorded! Moving to A{spot_counter + 1:02d} automatically...")
                clicks.clear()
                spot_counter += 1

    window_name = "ParkWise - Dynamic Spot Calibrator"
    cv2.namedWindow(window_name, cv2.WINDOW_NORMAL)
    cv2.setMouseCallback(window_name, mouse_callback)

    while True:
        display = frame.copy()
        current_code = f"A{spot_counter:02d}"

        # Draw already completed spots (Green with code label)
        for s in calibrated_spots:
            pts = np.array([[int(pt[0] * width), int(pt[1] * height)] for pt in s["polygon"]], dtype=np.int32)
            cv2.polylines(display, [pts], True, (0, 230, 70), 2)
            bx, by, bw, bh = cv2.boundingRect(pts)
            cv2.rectangle(display, (bx, by - 22), (bx + 50, by), (0, 180, 50), -1)
            cv2.putText(display, s["spot_code"], (bx + 4, by - 6), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (255, 255, 255), 2)

        # Draw points clicked so far for the active spot (Red dots)
        for idx, pt in enumerate(clicks):
            px, py = int(pt[0] * width), int(pt[1] * height)
            cv2.circle(display, (px, py), 6, (0, 0, 255), -1)
            cv2.putText(display, str(idx + 1), (px + 8, py - 6), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 0, 255), 2)

        # Draw connecting line between clicked points (Yellow line)
        if len(clicks) >= 2:
            pts_preview = np.array([[int(p[0] * width), int(p[1] * height)] for p in clicks], dtype=np.int32)
            cv2.polylines(display, [pts_preview], False, (0, 220, 255), 2)

        # Top Banner background
        cv2.rectangle(display, (0, 0), (width, 48), (20, 20, 30), -1)

        # Status text
        cv2.putText(
            display,
            f"Active: {current_code} ({len(clicks)}/4 clicks) | Completed: {len(calibrated_spots)} spots",
            (15, 31),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.65,
            (0, 255, 255),
            2,
            cv2.LINE_AA,
        )

        # Draw on-screen [SAVE & EXIT] button (Green)
        cv2.rectangle(display, (BTN_SAVE[0], BTN_SAVE[1]), (BTN_SAVE[2], BTN_SAVE[3]), (0, 180, 50), -1)
        cv2.putText(display, "SAVE & EXIT", (BTN_SAVE[0] + 12, BTN_SAVE[1] + 25), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (255, 255, 255), 2)

        # Draw on-screen [UNDO] button (Orange)
        cv2.rectangle(display, (BTN_UNDO[0], BTN_UNDO[1]), (BTN_UNDO[2], BTN_UNDO[3]), (0, 140, 230), -1)
        cv2.putText(display, "UNDO", (BTN_UNDO[0] + 15, BTN_UNDO[1] + 25), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (255, 255, 255), 2)

        cv2.imshow(window_name, display)
        key = cv2.waitKey(20) & 0xFF

        # Check for save trigger (mouse button click or keyboard keys)
        # Supports English ('s', 'S'), Hebrew ('ד'), Space (32), Enter (13)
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

            print(f"\n[Saved] Successfully saved {len(calibrated_spots)} spots to {loader.config_path}!\n")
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
