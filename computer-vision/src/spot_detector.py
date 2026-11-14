import cv2
import numpy as np
from typing import List, Dict, Any

class ParkingSpotDetector:
    """
    Spot Occupancy Detector for camera feeds.
    Determines whether a parking spot is OCCUPIED or FREE by analyzing:
    1. Edge density & contour complexity (a car has sharp windows, wheels, metallic lines).
    2. Variance & contrast deviation from the empty white slot.
    3. YOLO vehicle detection when applicable.
    """

    def __init__(self, yolo_confidence: float = 0.15):
        self.yolo_model = None
        try:
            import os
            from ultralytics import YOLO
            model_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "yolov8n.pt"))
            if not os.path.exists(model_path):
                model_path = "yolov8n.pt"
            self.yolo_model = YOLO(model_path)
            print(f"[Detector] YOLO model initialized from {model_path}.")
        except Exception as e:
            print(f"[Detector] Running in high-precision visual mode: {e}")
        self.yolo_confidence = yolo_confidence
        self.history: Dict[str, List[bool]] = {}

    def detect_vehicles_yolo(self, frame: np.ndarray) -> List[Dict[str, Any]]:
        """Runs YOLO detection if available."""
        if self.yolo_model is None:
            return []
        try:
            results = self.yolo_model.predict(source=frame, conf=self.yolo_confidence, verbose=False)
            vehicles = []
            if results and results[0].boxes is not None:
                for box in results[0].boxes:
                    cls_id = int(box.cls[0].item())
                    conf = float(box.conf[0].item())
                    cls_name = self.yolo_model.names.get(cls_id, "object")
                    if cls_id in (2, 3, 5, 7) or cls_name in ('car', 'truck', 'bus', 'vehicle'):
                        x1, y1, x2, y2 = box.xyxy[0].tolist()
                        vehicles.append({
                            "bbox": (int(x1), int(y1), int(x2), int(y2)),
                            "center": (int((x1 + x2) / 2), int((y1 + y2) / 2)),
                            "confidence": round(conf, 2),
                            "class": cls_name,
                        })
            return vehicles
        except Exception:
            return []

    def evaluate_spots(
        self,
        frame: np.ndarray,
        spots: List[Dict[str, Any]],
        vehicles: List[Dict[str, Any]] = None,
    ) -> Dict[str, Dict[str, Any]]:
        """
        Evaluates occupancy for each calibrated parking spot.
        """
        height, width = frame.shape[:2]
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        occupancy = {}

        if vehicles is None:
            vehicles = self.detect_vehicles_yolo(frame)

        for spot in spots:
            code = spot["spot_code"]
            poly = spot["polygon"]

            # Convert normalized polygon (0.0 to 1.0) to pixel points
            pts = np.array(
                [[int(p[0] * width), int(p[1] * height)] for p in poly],
                dtype=np.int32
            )

            is_occupied = False
            confidence = 0.0

            # Method 1: Check if YOLO vehicle is inside this spot
            for veh in vehicles:
                vcx, vcy = veh["center"]
                if cv2.pointPolygonTest(pts, (float(vcx), float(vcy)), False) >= 0:
                    is_occupied = True
                    confidence = veh["confidence"]
                    break

            # Method 2: High-contrast slot analysis (Cars have windows, roof, wheels on white paper)
            if not is_occupied:
                sx, sy, sw, sh = cv2.boundingRect(pts)
                sx = max(0, sx)
                sy = max(0, sy)
                sw = min(sw, width - sx)
                sh = min(sh, height - sy)

                if sw > 15 and sh > 15:
                    # Mask to only examine the interior of this spot
                    mask = np.zeros((sh, sw), dtype=np.uint8)
                    shifted_poly = pts - [sx, sy]
                    cv2.fillPoly(mask, [shifted_poly], 255)

                    spot_crop = gray[sy:sy+sh, sx:sx+sw]
                    
                    # Erode mask slightly to ignore drawn slot boundary lines/pen marks
                    kernel = np.ones((5, 5), np.uint8)
                    eroded_mask = cv2.erode(mask, kernel, iterations=1)
                    eval_mask = eroded_mask if cv2.countNonZero(eroded_mask) > 40 else mask

                    # Compute standard deviation (texture contrast) inside the spot
                    _, std_dev = cv2.meanStdDev(spot_crop, mask=eval_mask)
                    variance = float(std_dev[0][0])

                    # Compute edges inside the eroded interior
                    blurred = cv2.GaussianBlur(spot_crop, (3, 3), 0)
                    edges = cv2.Canny(blurred, 40, 120)
                    masked_edges = cv2.bitwise_and(edges, edges, mask=eval_mask)
                    edge_count = cv2.countNonZero(masked_edges)
                    slot_pixel_count = max(1, cv2.countNonZero(eval_mask))
                    edge_density = (edge_count / slot_pixel_count) * 100.0

                    # A car creates distinct interior texture + edges
                    # Empty paper has low variance (< 20) and negligible interior edges (< 4%)
                    if (variance >= 25.0 and edge_density >= 6.0) or edge_density >= 14.0 or variance >= 32.0:
                        is_occupied = True
                        confidence = 0.95

            # Temporal smoothing (Debounce): require consistent detection over frames
            if code not in self.history:
                self.history[code] = []
            self.history[code].append(is_occupied)
            if len(self.history[code]) > 6:
                self.history[code].pop(0)

            stable_occupied = sum(self.history[code]) >= (len(self.history[code]) // 2 + 1)

            occupancy[code] = {
                "occupied": stable_occupied,
                "pts": pts,
                "confidence": confidence,
                "spot_type": spot.get("spot_type", "REGULAR"),
            }

        return occupancy

