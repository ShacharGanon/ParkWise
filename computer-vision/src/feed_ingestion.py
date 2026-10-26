import cv2
import numpy as np
from typing import Dict, List, Tuple, Any, Optional

class FeedIngestionPipeline:
    """
    Ingests video streams (webcam, RTSP feed, or video file) and extracts
    defined parking slot regions of interest (ROIs) frame-by-frame (PW-6 AC1 & AC2).
    """

    def __init__(self, camera_source: Any = 0, spots_config: Optional[List[Dict[str, Any]]] = None, coordinate_mode: str = "normalized"):
        self.camera_source = camera_source
        self.spots_config = spots_config or []
        self.coordinate_mode = coordinate_mode
        self.cap: Optional[cv2.VideoCapture] = None

    def start(self) -> bool:
        """Opens video capture device or file."""
        self.cap = cv2.VideoCapture(self.camera_source)
        if not self.cap.isOpened():
            print(f"[FeedIngestion] Failed to open video source: {self.camera_source}")
            return False
        print(f"[FeedIngestion] Video feed opened successfully from source: {self.camera_source}")
        return True

    def read_frame(self) -> Tuple[bool, Optional[np.ndarray]]:
        """Reads a single frame from the video source."""
        if self.cap is None or not self.cap.isOpened():
            return False, None
        ret, frame = self.cap.read()
        return ret, frame

    def get_pixel_polygon(self, polygon: List[List[float]], frame_width: int, frame_height: int) -> np.ndarray:
        """Converts normalized or absolute coordinates to pixel polygon array."""
        if self.coordinate_mode == "normalized":
            pts = [[int(pt[0] * frame_width), int(pt[1] * frame_height)] for pt in polygon]
        else:
            pts = [[int(pt[0]), int(pt[1])] for pt in polygon]
        return np.array(pts, dtype=np.int32)

    def extract_spot_rois(self, frame: np.ndarray) -> Dict[str, Dict[str, Any]]:
        """
        Extracts each parking spot ROI from the current frame.
        Returns a dictionary mapping spot_code to:
          - 'roi': Cropped image bounding box of the slot
          - 'polygon': np.ndarray of pixel polygon coordinates
          - 'bbox': (x, y, w, h)
          - 'spot_type': spot type
        """
        height, width = frame.shape[:2]
        extracted_spots = {}

        for spot in self.spots_config:
            spot_code = spot["spot_code"]
            spot_type = spot.get("spot_type", "REGULAR")
            raw_poly = spot["polygon"]

            poly_pts = self.get_pixel_polygon(raw_poly, width, height)

            # Get bounding rectangle for cropping
            x, y, w, h = cv2.boundingRect(poly_pts)

            # Bound safety checks
            x = max(0, x)
            y = max(0, y)
            w = min(w, width - x)
            h = min(h, height - y)

            if w > 0 and h > 0:
                crop = frame[y:y+h, x:x+w].copy()

                # Optional: create polygon mask inside bounding box for precise slot boundary
                mask = np.zeros((h, w), dtype=np.uint8)
                shifted_poly = poly_pts - [x, y]
                cv2.fillPoly(mask, [shifted_poly], 255)
                masked_crop = cv2.bitwise_and(crop, crop, mask=mask)

                extracted_spots[spot_code] = {
                    "roi": crop,
                    "masked_roi": masked_crop,
                    "polygon": poly_pts,
                    "bbox": (x, y, w, h),
                    "spot_type": spot_type,
                }

        return extracted_spots

    def draw_spot_overlays(self, frame: np.ndarray, spot_occupancy: Optional[Dict[str, bool]] = None) -> np.ndarray:
        """
        Draws visual slot boundaries and labels onto the frame for monitoring.
        If spot_occupancy is provided (spot_code -> is_occupied), uses:
          - Red: Occupied
          - Green: Free / Available
          - Cyan: Default
        """
        display_frame = frame.copy()
        height, width = display_frame.shape[:2]

        for spot in self.spots_config:
            spot_code = spot["spot_code"]
            poly_pts = self.get_pixel_polygon(spot["polygon"], width, height)

            is_occ = spot_occupancy.get(spot_code) if spot_occupancy else None
            if is_occ is True:
                color = (0, 0, 240)  # Red (Occupied)
            elif is_occ is False:
                color = (0, 230, 70)  # Green (Free)
            else:
                color = (255, 220, 0) # Cyan/Yellow (Default monitoring)

            cv2.polylines(display_frame, [poly_pts], isClosed=True, color=color, thickness=2)

            # Draw spot code label with spot_type metadata badge (PW-5 AC 1)
            x, y, w, h = cv2.boundingRect(poly_pts)
            stype = str(spot.get("spot_type", "REGULAR")).upper()
            badge = "ACC" if stype == "ACCESSIBLE" else ("EV" if stype == "ELECTRIC" else "REG")
            label = f"{spot_code} [{badge}]"
            cv2.putText(
                display_frame,
                label,
                (x + 4, y + 20),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.55,
                (255, 255, 255),
                2,
                cv2.LINE_AA,
            )

        return display_frame

    def release(self) -> None:
        """Releases the camera or video resource."""
        if self.cap is not None:
            self.cap.release()
            self.cap = None
            print("[FeedIngestion] Video feed released.")

