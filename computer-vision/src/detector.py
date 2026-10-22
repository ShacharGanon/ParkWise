import cv2
import numpy as np
from typing import Dict, Any

class SpotOccupancyDetector:
    """
    Analyzes parking slot regions of interest (ROIs) to determine
    whether a spot is OCCUPIED (car present) or FREE/AVAILABLE.
    Uses edge/texture density, contrast, and color variation.
    """

    def __init__(self, edge_threshold: float = 28.0, std_threshold: float = 24.0):
        self.edge_threshold = edge_threshold
        self.std_threshold = std_threshold

    def is_occupied(self, roi: np.ndarray, masked_roi: np.ndarray = None) -> Dict[str, Any]:
        """
        Evaluates a single spot crop/ROI image.
        Returns dict with:
          - 'occupied': bool
          - 'confidence': float
          - 'edge_density': float
          - 'variance': float
        """
        img = masked_roi if masked_roi is not None else roi
        if img is None or img.size == 0:
            return {"occupied": False, "confidence": 0.0, "edge_density": 0.0, "variance": 0.0}

        # Convert to grayscale
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

        # Apply slight blur to reduce camera noise
        blurred = cv2.GaussianBlur(gray, (5, 5), 0)

        # Canny edge detector: cars have sharp contours, windows, wheels, metal edges
        edges = cv2.Canny(blurred, 50, 150)
        
        # Calculate percentage of edge pixels
        total_pixels = edges.size
        edge_pixels = cv2.countNonZero(edges)
        edge_density = (edge_pixels / total_pixels) * 100.0

        # Calculate standard deviation of pixel intensities (texture variance)
        mean_val, std_val = cv2.meanStdDev(gray)
        variance = float(std_val[0][0])

        # A parked car exhibits high edge density and high standard deviation compared to plain concrete/paper
        is_occ = (edge_density > self.edge_threshold) or (variance > self.std_threshold)

        return {
            "occupied": is_occ,
            "edge_density": round(edge_density, 2),
            "variance": round(variance, 2),
        }

