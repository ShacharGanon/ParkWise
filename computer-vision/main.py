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

            # 2. User Story 5: Aggregated real-time count filtered by attribute type
            type_counts = {
                "REGULAR": {"free": 0, "total": 0},
                "ELECTRIC": {"free": 0, "total": 0},
                "ACCESSIBLE": {"free": 0, "total": 0},
            }
            occupied_count = 0

            for code, data in occupancy_map.items():
                pts = data["pts"]
                is_occ = data["occupied"]
                stype = data.get("spot_type", "REGULAR").upper()

                if stype not in type_counts:
                    type_counts[stype] = {"free": 0, "total": 0}

                type_counts[stype]["total"] += 1
                if is_occ:
                    occupied_count += 1
                    color = (0, 0, 240)    # Red (Occupied)
                else:
                    type_counts[stype]["free"] += 1
                    color = (0, 230, 70)   # Green (Free)

                # State transition detection
                # When vehicle arrives or departs, trigger update to database
                prev_occ = last_sent_status.get(code)
                if prev_occ is None or prev_occ != is_occ:
                    # Update backend with new occupancy status
                    last_sent_status[code] = is_occ
                    # Real-time occupancy update to backend
                    sync_client.update_spot(code, is_occ)

                cv2.polylines(display, [pts], isClosed=True, color=color, thickness=2)

                # PW-5 Acceptance Criterion 1: Predefined metadata mapping badge
                badge = "ACC" if stype == "ACCESSIBLE" else ("EV" if stype == "ELECTRIC" else "REG")
                label = f"{code} [{badge}]"

                bx, by, bw, bh = cv2.boundingRect(pts)
                cv2.putText(
                    display,
                    label,
                    (bx + 2, by + 18),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.45,
                    color,
                    2,
                )

            free_count = len(occupancy_map) - occupied_count

            # PW-5 Acceptance Criterion 2: Aggregated real-time banner display
            cv2.rectangle(display, (0, 0), (display.shape[1], 62), (20, 20, 30), -1)
            cv2.putText(
                display,
                f"ParkWise AI | FREE: {free_count}/{len(occupancy_map)}  |  OCCUPIED: {occupied_count}",
                (15, 24),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.65,
                (0, 255, 255),
                2,
                cv2.LINE_AA,
            )

            # Row 2: Category breakdown (Regular, Electric, Accessible)
            reg_text = f"REGULAR: {type_counts['REGULAR']['free']}/{type_counts['REGULAR']['total']}"
            ev_text = f"EV: {type_counts['ELECTRIC']['free']}/{type_counts['ELECTRIC']['total']}"
            acc_text = f"ACCESSIBLE: {type_counts['ACCESSIBLE']['free']}/{type_counts['ACCESSIBLE']['total']}"
            breakdown_str = f"{reg_text}   |   {ev_text}   |   {acc_text}"

            cv2.putText(
                display,
                breakdown_str,
                (15, 52),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.55,
                (180, 240, 255),
                1,
                cv2.LINE_AA,
            )

            # DB Sync feedback indicator
            if sync_client.last_sync_message:
                cv2.putText(
                    display,
                    f"DB: {sync_client.last_sync_message}",
                    (max(20, display.shape[1] - 440), 24),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.48,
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
