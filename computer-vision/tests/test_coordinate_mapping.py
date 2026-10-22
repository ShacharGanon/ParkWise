import unittest
import numpy as np
import sys
import os

sys.path.append(os.path.join(os.path.dirname(os.path.dirname(__file__)), "src"))

from config_loader import SpotConfigLoader
from feed_ingestion import FeedIngestionPipeline

class TestCameraCoordinateMapping(unittest.TestCase):
    """
    Automated test suite verifying PW-6 Acceptance Criteria:
    - Bounding polygons / ROIs defined for each spot
    - Extraction of defined regions frame-by-frame
    - Spot boundary mapping stored in external configuration
    """

    def setUp(self):
        self.loader = SpotConfigLoader()
        self.spots = self.loader.get_spots()

    def test_spots_configuration_loaded(self):
        """AC1 & AC3: Verify spots are configured from external JSON file."""
        self.assertGreater(len(self.spots), 0, "Spots configuration must not be empty")
        spot_codes = [s["spot_code"] for s in self.spots]
        for expected in ["A01", "A02", "A03", "A04", "A05", "A06", "A07", "A08", "A09", "A10"]:
            self.assertIn(expected, spot_codes, f"Spot {expected} should be configured")

    def test_polygon_boundaries_validity(self):
        """AC1: Verify every spot has valid polygon coordinates."""
        for spot in self.spots:
            poly = spot.get("polygon")
            self.assertIsInstance(poly, list)
            self.assertGreaterEqual(len(poly), 3, f"Spot {spot['spot_code']} must have at least 3 points")
            for pt in poly:
                self.assertEqual(len(pt), 2)
                # If normalized, should be between 0 and 1
                self.assertGreaterEqual(pt[0], 0.0)
                self.assertLessEqual(pt[0], 1.0)
                self.assertGreaterEqual(pt[1], 0.0)
                self.assertLessEqual(pt[1], 1.0)

    def test_frame_roi_extraction(self):
        """AC2: Pipeline ingests frame and extracts defined regions for frame-by-frame analysis."""
        pipeline = FeedIngestionPipeline(
            camera_source=0,
            spots_config=self.spots,
            coordinate_mode="normalized"
        )

        # Create dummy simulated video frame (720p)
        dummy_frame = np.zeros((720, 1280, 3), dtype=np.uint8)

        # Extract ROIs
        rois = pipeline.extract_spot_rois(dummy_frame)

        self.assertEqual(len(rois), len(self.spots))
        for spot in self.spots:
            code = spot["spot_code"]
            self.assertIn(code, rois)
            roi_data = rois[code]
            self.assertIn("roi", roi_data)
            self.assertIn("masked_roi", roi_data)
            self.assertIn("bbox", roi_data)
            self.assertGreater(roi_data["roi"].shape[0], 0)
            self.assertGreater(roi_data["roi"].shape[1], 0)

    def test_draw_spot_overlays(self):
        """Verify overlay drawing outputs matching frame dimensions."""
        pipeline = FeedIngestionPipeline(
            camera_source=0,
            spots_config=self.spots,
            coordinate_mode="normalized"
        )
        dummy_frame = np.zeros((720, 1280, 3), dtype=np.uint8)
        annotated = pipeline.draw_spot_overlays(dummy_frame, {"A01": True, "A02": False})
        self.assertEqual(annotated.shape, dummy_frame.shape)

if __name__ == "__main__":
    unittest.main()

