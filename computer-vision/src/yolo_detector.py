import os
import cv2
import numpy as np
from typing import List, Dict, Any, Optional
from ultralytics import YOLO

class YOLOVehicleDetector:
    """
    Dedicated AI vehicle detector using YOLOv8.
    Only detects vehicles (car, truck, bus, motorcycle) in the camera frame,
    and determines which parking spots they occupy based on intersection.
    """

    VEHICLE_CLASSES = {2: 'car', 3: 'motorcycle', 5: 'bus', 7: 'truck'}

    def __init__(self, model_name: Optional[str] = None, confidence_thresh: float = 0.15):
        if model_name is None:
            default_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "yolov8n.pt"))
            model_name = default_path if os.path.exists(default_path) else "yolov8n.pt"
        print(f"[YOLO] Loading {model_name} neural network for vehicle detection...")
        self.model = YOLO(model_name)
        self.confidence_thresh = confidence_thresh
        print("[YOLO] Model loaded successfully.")

    def detect_vehicles(self, frame: np.ndarray) -> List[Dict[str, Any]]:
        """
        Runs YOLO to detect all vehicles present in the frame.
        """
        results = self.model.predict(
            source=frame,
            classes=list(self.VEHICLE_CLASSES.keys()),
            conf=self.confidence_thresh,
            verbose=False,
        )

        vehicles = []
        if not results or results[0].boxes is None:
            return vehicles

        for box in results[0].boxes:
            cls_id = int(box.cls[0].item())
            conf = float(box.conf[0].item())
            x1, y1, x2, y2 = box.xyxy[0].tolist()

            vehicles.append({
                "bbox": (int(x1), int(y1), int(x2), int(y2)),
                "center": (int((x1 + x2) / 2), int((y1 + y2) / 2)),
                "confidence": round(conf, 2),
                "class": self.VEHICLE_CLASSES.get(cls_id, "vehicle"),
            })

        return vehicles

    @staticmethod
    def match_spots_to_vehicles(
        spots: List[Dict[str, Any]],
        vehicles: List[Dict[str, Any]],
        frame_width: int,
        frame_height: int,
    ) -> Dict[str, Dict[str, Any]]:
        """
        Matches detected vehicles to user-calibrated parking spot polygons.
        A spot is OCCUPIED if a detected vehicle's center or bounding box overlaps it.
        """
        occupancy = {}

        for spot in spots:
            code = spot["spot_code"]
            poly = spot["polygon"]

            # Convert normalized polygon (0.0 to 1.0) to pixel coordinates
            pts = np.array(
                [[int(p[0] * frame_width), int(p[1] * frame_height)] for p in poly],
                dtype=np.int32
            )

            is_occupied = False
            occupying_vehicle = None

            # Test each detected car against this parking slot polygon
            for veh in vehicles:
                vx1, vy1, vx2, vy2 = veh["bbox"]
                vcx, vcy = veh["center"]

                # 1. Check if vehicle center point is inside the spot polygon
                center_inside = cv2.pointPolygonTest(pts, (float(vcx), float(vcy)), False) >= 0

                # 2. Check bounding box overlap
                sx, sy, sw, sh = cv2.boundingRect(pts)
                inter_x = max(0, min(sx + sw, vx2) - max(sx, vx1))
                inter_y = max(0, min(sy + sh, vy2) - max(sy, vy1))
                overlap_area = inter_x * inter_y
                spot_area = max(1, sw * sh)

                if center_inside or (overlap_area / spot_area) >= 0.20:
                    is_occupied = True
                    occupying_vehicle = veh
                    break

            occupancy[code] = {
                "occupied": is_occupied,
                "pts": pts,
                "vehicle": occupying_vehicle,
                "spot_type": spot.get("spot_type", "REGULAR"),
            }

        return occupancy
