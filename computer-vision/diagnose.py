import cv2
import sys
import os
import numpy as np

sys.path.append(os.path.join(os.path.dirname(__file__), "src"))
from config_loader import SpotConfigLoader

def main():
    loader = SpotConfigLoader()
    spots = loader.get_spots()
    cap = cv2.VideoCapture(loader.get_camera_source())

    if not cap.isOpened():
        print("Cannot open camera")
        return

    ret, frame = cap.read()
    if not ret or frame is None:
        print("Cannot read frame")
        cap.release()
        return

    height, width = frame.shape[:2]
    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)

    print("\n--- Diagnostic Values for Each Spot ---")
    for spot in spots:
        code = spot["spot_code"]
        poly = spot["polygon"]
        pts = np.array([[int(p[0] * width), int(p[1] * height)] for p in poly], dtype=np.int32)
        
        sx, sy, sw, sh = cv2.boundingRect(pts)
        sx = max(0, sx)
        sy = max(0, sy)
        sw = min(sw, width - sx)
        sh = min(sh, height - sy)

        mask = np.zeros((sh, sw), dtype=np.uint8)
        local_pts = pts - [sx, sy]
        cv2.fillPoly(mask, [local_pts], 255)

        crop = gray[sy:sy+sh, sx:sx+sw]
        _, std_val = cv2.meanStdDev(crop, mask=mask)
        variance = round(float(std_val[0][0]), 2)

        edges = cv2.Canny(cv2.GaussianBlur(crop, (3, 3), 0), 30, 100)
        masked_edges = cv2.bitwise_and(edges, edges, mask=mask)
        pixel_count = max(1, cv2.countNonZero(mask))
        edge_density = round((cv2.countNonZero(masked_edges) / pixel_count) * 100.0, 2)

        print(f"Spot {code:4s} -> Variance (contrast): {variance:5.2f} | Edge Density: {edge_density:5.2f}%")

    cap.release()

if __name__ == "__main__":
    main()

