import cv2
import sys
import os

sys.path.append(os.path.join(os.path.dirname(__file__), "src"))

from config_loader import SpotConfigLoader
from spot_detector import ParkingSpotDetector
from api_client import BackendSyncClient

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

    # 2. Initialize Spot Detector & Backend Sync Client (PW-4 AC 2)
    detector = ParkingSpotDetector(yolo_confidence=0.15)
    sync_client = BackendSyncClient(base_url="http://localhost:5000")
    last_sent_status = {}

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

            # 2. Draw parking spots (Red = Occupied, Green = Free) & trigger DB updates
            occupied_count = 0
            for code, data in occupancy_map.items():
                pts = data["pts"]
                is_occ = data["occupied"]
                if is_occ:
                    occupied_count += 1
                    color = (0, 0, 240)    # Red (Occupied)
                else:
                    color = (0, 230, 70)   # Green (Free)

                # State transition detection (PW-4 Acceptance Criterion 2):
                # When vehicle arrives or departs, trigger update to database
                prev_occ = last_sent_status.get(code)
                if prev_occ is None or prev_occ != is_occ:
                    last_sent_status[code] = is_occ
                    sync_client.update_spot(code, is_occ)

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
            cv2.rectangle(display, (0, 0), (display.shape[1], 48), (20, 20, 30), -1)
            cv2.putText(
                display,
                f"ParkWise AI | FREE: {free_count}  |  OCCUPIED: {occupied_count}",
                (15, 32),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.7,
                (0, 255, 255),
                2,
                cv2.LINE_AA,
            )

            # DB Sync feedback indicator
            if sync_client.last_sync_message:
                cv2.putText(
                    display,
                    f"DB: {sync_client.last_sync_message}",
                    (max(20, display.shape[1] - 420), 32),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.5,
                    (0, 230, 100) if sync_client.is_connected else (0, 160, 255),
                    1,
                    cv2.LINE_AA,
                )

            cv2.imshow(window_name, display)

            key = cv2.waitKey(1) & 0xFF
            if key == ord('q'):
                break
            elif key == ord('r'):
                loader.reload()
                spots = loader.get_spots()
                last_sent_status.clear()
                print("Reloaded spots_config.json!")

    except KeyboardInterrupt:
        pass
    finally:
        sync_client.stop()
        cap.release()
        cv2.destroyAllWindows()

if __name__ == "__main__":
    main()
