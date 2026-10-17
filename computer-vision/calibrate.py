import cv2
import json
import os
import sys
import numpy as np

sys.path.append(os.path.join(os.path.dirname(__file__), "src"))
from config_loader import SpotConfigLoader

def main():
    print("=" * 70)
    print("   ParkWise - Dynamic Spot Coordinate Calibrator (Unlimited Spots)")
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
    print(" 1. For each spot, click 4 corners around the slot.")
    print(" 2. Press 'n' to finish current spot and start a new one (A01, A02, A03...).")
    print(" 3. Press 'u' to undo the last clicked corner.")
    print(" 4. Press 'd' to delete the last completed spot.")
    print(" 5. Press 's' at ANY time to SAVE all spots (5, 10, 20, 30+ spots!).")
    print(" 6. Press 'q' to Quit.\n")

    calibrated_spots = []
    clicks = []
    spot_counter = 1

    def mouse_callback(event, x, y, flags, param):
        nonlocal clicks
        if event == cv2.EVENT_LBUTTONDOWN:
            norm_x = round(x / width, 3)
            norm_y = round(y / height, 3)
            clicks.append([norm_x, norm_y])
            current_code = f"A{spot_counter:02d}"
            print(f"[{current_code}] Point {len(clicks)}/4: ({x}, {y})")

    window_name = "ParkWise - Dynamic Spot Calibrator"
    cv2.namedWindow(window_name, cv2.WINDOW_NORMAL)
    cv2.setMouseCallback(window_name, mouse_callback)

    while True:
        display = frame.copy()
        current_code = f"A{spot_counter:02d}"

        # Draw already completed spots
        for s in calibrated_spots:
            pts = np.array([[int(pt[0] * width), int(pt[1] * height)] for pt in s["polygon"]], dtype=np.int32)
            cv2.polylines(display, [pts], True, (0, 255, 0), 2)
            cv2.putText(display, s["spot_code"], (pts[0][0] + 4, pts[0][1] + 18), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 255, 0), 1)

        # Draw points clicked so far for the active spot
        for idx, pt in enumerate(clicks):
            px, py = int(pt[0] * width), int(pt[1] * height)
            cv2.circle(display, (px, py), 5, (0, 0, 255), -1)
            cv2.putText(display, str(idx + 1), (px + 6, py - 6), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (0, 0, 255), 1)

        # Draw connecting line between clicked points
        if len(clicks) >= 2:
            pts_preview = np.array([[int(p[0] * width), int(p[1] * height)] for p in clicks], dtype=np.int32)
            cv2.polylines(display, [pts_preview], False, (0, 220, 255), 1)

        # Header instructions banner
        cv2.rectangle(display, (0, 0), (width, 45), (20, 20, 30), -1)
        cv2.putText(
            display,
            f"Active: {current_code} (Points: {len(clicks)}/4) | Completed: {len(calibrated_spots)} | 'n': Next | 's': Save | 'u': Undo",
            (15, 30),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.65,
            (0, 255, 255),
            2,
            cv2.LINE_AA,
        )

        cv2.imshow(window_name, display)
        key = cv2.waitKey(20) & 0xFF

        if key == ord('q'):
            print("Calibration cancelled.")
            break
        elif key == ord('u'):
            if clicks:
                removed = clicks.pop()
                print(f"Undid point {len(clicks) + 1}")
        elif key == ord('d'):
            if calibrated_spots:
                deleted = calibrated_spots.pop()
                spot_counter = max(1, spot_counter - 1)
                print(f"Deleted spot {deleted['spot_code']}")
        elif key == ord('n'):
            if len(clicks) >= 4:
                calibrated_spots.append({
                    "spot_code": current_code,
                    "spot_type": "ACCESSIBLE" if spot_counter <= 2 else ("ELECTRIC" if spot_counter <= 4 else "REGULAR"),
                    "polygon": clicks.copy()
                })
                print(f"-> Spot {current_code} recorded! Moving to A{spot_counter + 1:02d}...")
                clicks.clear()
                spot_counter += 1
            else:
                print(f"Please click all 4 corners for {current_code} before pressing 'n'. (Currently have {len(clicks)}/4)")
        elif key == ord('s'):
            # If user clicked 4 corners on current spot and pressed 's', include it too
            if len(clicks) >= 4:
                calibrated_spots.append({
                    "spot_code": current_code,
                    "spot_type": "REGULAR",
                    "polygon": clicks.copy()
                })

            if not calibrated_spots:
                print("No spots were calibrated to save.")
                continue

            with open(loader.config_path, "r", encoding="utf-8") as f:
                data = json.load(f)
            data["spots"] = calibrated_spots
            with open(loader.config_path, "w", encoding="utf-8") as f:
                json.dump(data, f, indent=2)

            print(f"\n[Saved] Successfully saved {len(calibrated_spots)} spots to {loader.config_path}!\n")
            break

    cap.release()
    cv2.destroyAllWindows()

if __name__ == "__main__":
    main()
