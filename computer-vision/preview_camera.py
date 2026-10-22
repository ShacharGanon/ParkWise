import cv2
import sys

def main():
    print("=" * 60)
    print("   ParkWise - Camera Alignment & Preview Tool")
    print("=" * 60)
    print("Controls:")
    print("  [s] - Switch camera (toggle between 0 and 1)")
    print("  [q] - Quit and save selected camera index")
    print("=" * 60)

    current_idx = 0
    cap = cv2.VideoCapture(current_idx)

    if not cap.isOpened():
        print(f"[Notice] Camera {current_idx} could not be opened. Trying Camera 1...")
        current_idx = 1
        cap = cv2.VideoCapture(current_idx)

    if not cap.isOpened():
        print("[Error] No camera found on index 0 or 1. Please ensure your USB camera is plugged in.")
        return

    window_name = "ParkWise - Camera Preview (Press 's' to switch, 'q' to quit)"
    cv2.namedWindow(window_name, cv2.WINDOW_NORMAL)

    while True:
        ret, frame = cap.read()
        if not ret or frame is None:
            print(f"[Warning] Failed to grab frame from Camera {current_idx}.")
            break

        h, w = frame.shape[:2]

        # Draw a subtle grid and center crosshair to help align the paper
        cv2.line(frame, (w // 2, 0), (w // 2, h), (100, 100, 100), 1)
        cv2.line(frame, (0, h // 2), (w, h // 2), (100, 100, 100), 1)

        # Info banner
        cv2.rectangle(frame, (0, 0), (w, 40), (20, 20, 30), -1)
        cv2.putText(
            frame,
            f"Active Camera Index: {current_idx} | Res: {w}x{h} | 's': Switch Cam | 'q': Quit",
            (10, 26),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.6,
            (0, 255, 255),
            2,
            cv2.LINE_AA,
        )

        cv2.imshow(window_name, frame)

        key = cv2.waitKey(1) & 0xFF
        if key == ord('q'):
            print(f"\n[Done] Camera {current_idx} is selected and ready!")
            break
        elif key == ord('s'):
            # Switch to next camera
            cap.release()
            current_idx = 1 if current_idx == 0 else 0
            print(f"Switching to Camera {current_idx}...")
            cap = cv2.VideoCapture(current_idx)
            if not cap.isOpened():
                print(f"[Warning] Could not open Camera {current_idx}, switching back...")
                current_idx = 1 if current_idx == 0 else 0
                cap = cv2.VideoCapture(current_idx)

    cap.release()
    cv2.destroyAllWindows()

if __name__ == "__main__":
    main()

