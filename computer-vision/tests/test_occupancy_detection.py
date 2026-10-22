import unittest
import numpy as np
import sys
import os
from unittest.mock import patch, MagicMock

sys.path.append(os.path.join(os.path.dirname(os.path.dirname(__file__)), "src"))

from spot_detector import ParkingSpotDetector
from api_client import BackendSyncClient

class TestOccupancyDetectionAndSync(unittest.TestCase):
    """
    Automated test suite verifying User Story 4 Acceptance Criteria:
    - Computer Vision classifies each spot as Free or Occupied.
    - State transitions trigger status updates to database/API within seconds.
    - Reliable detection under shadow and lighting variations without false flickering.
    """

    def setUp(self):
        self.detector = ParkingSpotDetector()
        self.spots = [
            {
                "spot_code": "A01",
                "spot_type": "ACCESSIBLE",
                "polygon": [[0.1, 0.1], [0.3, 0.1], [0.3, 0.3], [0.1, 0.3]],
            },
            {
                "spot_code": "A02",
                "spot_type": "REGULAR",
                "polygon": [[0.4, 0.1], [0.6, 0.1], [0.6, 0.3], [0.4, 0.3]],
            },
        ]

    def test_empty_frame_classified_as_free(self):
        """AC1: Empty white/uniform frame is accurately classified as Free."""
        frame = np.full((720, 1280, 3), 240, dtype=np.uint8)
        # Feed multiple frames to fill temporal filter
        for _ in range(5):
            occupancy = self.detector.evaluate_spots(frame, self.spots)

        self.assertIn("A01", occupancy)
        self.assertIn("A02", occupancy)
        self.assertFalse(occupancy["A01"]["occupied"], "A01 on empty white paper must be FREE")
        self.assertFalse(occupancy["A02"]["occupied"], "A02 on empty white paper must be FREE")

    def test_occupied_spot_classified_as_occupied(self):
        """AC1 & AC3: High-contrast patterned object (car) inside slot is classified as Occupied."""
        frame = np.full((720, 1280, 3), 240, dtype=np.uint8)
        
        # Draw a simulated car (noisy high-contrast block) in A01
        h, w = 720, 1280
        y1, y2 = int(0.12 * h), int(0.28 * h)
        x1, x2 = int(0.12 * w), int(0.28 * w)
        noise = np.random.randint(0, 80, (y2 - y1, x2 - x1, 3), dtype=np.uint8)
        frame[y1:y2, x1:x2] = noise

        for _ in range(7):
            occupancy = self.detector.evaluate_spots(frame, self.spots)

        self.assertTrue(occupancy["A01"]["occupied"], "A01 with car pattern must be OCCUPIED")
        self.assertFalse(occupancy["A02"]["occupied"], "A02 without car must remain FREE")

    @patch("requests.post")
    def test_state_transition_triggers_api_update(self, mock_post):
        """AC2: State transition triggers an HTTP status update to the database API."""
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_post.return_value = mock_response

        client = BackendSyncClient(base_url="http://localhost:5000")
        client.update_spot("A01", True)

        # Allow worker thread to process queue
        import time
        time.sleep(0.3)
        client.stop()

        mock_post.assert_called_once()
        args, kwargs = mock_post.call_args
        self.assertIn("/api/cv/spot-status", args[0])
        self.assertEqual(kwargs["json"], {"spot_code": "A01", "occupied": True})

if __name__ == "__main__":
    unittest.main()

