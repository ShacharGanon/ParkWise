import cv2
import sys
import os

sys.path.append(os.path.join(os.path.dirname(__file__), "src"))

from config_loader import SpotConfigLoader
from spot_detector import ParkingSpotDetector

def main():
    print("=" * 70)
    print("   ParkWise - Real-Time Parking Spot & Vehicle Monitor (PW-6)")
    print("=" * 70)

    # 1. Load calibrated spots from configuration file
    loader = SpotConfigLoader()
    spots = loader.get_spots()
    camera_source = loader.get_camera_source()

    print(f"Loaded {len(spots)} calibrated spots from: {loader.config_path}")
    print(f"Camera Source: {camera_source}")

    # 2. Initialize Spot Detector
    detector = ParkingSpotDetector(yolo_confidence=0.15)

    # 3. Open Camera Feed
    cap = cv2.VideoCapture(camera_source)
    if not cap.isOpened():
        print(f"[Error] Could not open camera {camera_source}")
        return

    print("\n[Running] Monitoring parking spots. Press 'q' to quit, 'r' to reload config.\n")
    window_name = "ParkWise - Parking Lot Camera Feed"
    cv2.namedWindow(window_name, cv2.WINDOW_NORMAL)

    try:
        while True:
            ret, frame = cap.read()
            if not ret or frame is None:
                break

            # 1. Detect Occupancy across calibrated parking spots
            occupancy_map = detector.evaluate_spots(frame, spots)

            display = frame.copy()

            # 2. Draw parking spots (Red = Occupied, Green = Free)
            occupied_count = 0
            for code, data in occupancy_map.items():
                pts = data["pts"]
                is_occ = data["occupied"]
                if is_occ:
                    occupied_count += 1
                    color = (0, 0, 240)    # Red (Occupied)
                else:
                    color = (0, 230, 70)   # Green (Free)

                cv2.polylines(display, [pts], isClosed=True, color=color, thickness=2)

                # Draw spot code label
                bx, by, bw, bh = cv2.boundingRect(pts)
                cv2.putText(
                    display,
                    f"{code}",
                    (bx + 4, by + 18),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.55,
                    color,
                    2,
                )

            free_count = len(occupancy_map) - occupied_count

            # Status header
            cv2.rectangle(display, (0, 0), (display.shape[1], 45), (20, 20, 30), -1)
            cv2.putText(
                display,
                f"ParkWise AI | FREE: {free_count}  |  OCCUPIED: {occupied_count}",
                (15, 30),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.7,
                (0, 255, 255),
                2,
                cv2.LINE_AA,
            )

            cv2.imshow(window_name, display)

            key = cv2.waitKey(1) & 0xFF
            if key == ord('q'):
                break
            elif key == ord('r'):
                loader.reload()
                spots = loader.get_spots()
                print("Reloaded spots_config.json!")

    except KeyboardInterrupt:
        pass
    finally:
        cap.release()
        cv2.destroyAllWindows()

if __name__ == "__main__":
    main()
