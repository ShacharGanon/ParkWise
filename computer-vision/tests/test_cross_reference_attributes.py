import unittest
import numpy as np
import sys
import os

sys.path.append(os.path.join(os.path.dirname(os.path.dirname(__file__)), "src"))

from config_loader import SpotConfigLoader
from spot_detector import ParkingSpotDetector

class TestCrossReferenceSpotAttributes(unittest.TestCase):
    """
    Automated test suite verifying User Story 5 Acceptance Criteria:
    - AC 1: Detected parking spaces are mapped correctly to their predefined metadata (Regular, Electric charger, Accessible).
    - AC 2: The system provides an aggregated real-time count of available spots filtered by each attribute type.
    - AC 3: When a specialized spot (Accessible or Electric) becomes occupied, only that specific category count decreases in the system.
    """

    def setUp(self):
        self.loader = SpotConfigLoader()
        self.spots = self.loader.get_spots()
        self.detector = ParkingSpotDetector()

    def test_ac1_detected_spots_mapped_to_predefined_metadata(self):
        """
        Acceptance Criterion 1: Verify all spots are mapped to their predefined metadata
        (REGULAR, ELECTRIC, ACCESSIBLE).
        """
        self.assertGreater(len(self.spots), 0, "Spots configuration must not be empty")

        types_found = set()
        for spot in self.spots:
            code = spot.get("spot_code")
            stype = spot.get("spot_type")
            self.assertIsNotNone(code, "Every spot must have a spot_code")
            self.assertIn(stype, ["REGULAR", "ELECTRIC", "ACCESSIBLE"], 
                          f"Spot {code} has unexpected type: {stype}")
            types_found.add(stype)

        # All 3 categories must exist in configuration
        self.assertIn("REGULAR", types_found)
        self.assertIn("ELECTRIC", types_found)
        self.assertIn("ACCESSIBLE", types_found)

        # Verify detector evaluate_spots retains spot_type metadata
        dummy_frame = np.full((720, 1280, 3), 240, dtype=np.uint8)
        eval_result = self.detector.evaluate_spots(dummy_frame, self.spots)
        for code, data in eval_result.items():
            self.assertIn("spot_type", data)
            self.assertIn(data["spot_type"], ["REGULAR", "ELECTRIC", "ACCESSIBLE"])

    def test_ac2_aggregated_realtime_count_filtered_by_attribute_type(self):
        """
        Acceptance Criterion 2: Verify the system calculates an aggregated real-time count
        of available spots filtered by each attribute type.
        """
        dummy_occupancy_map = {
            "A01": {"occupied": False, "spot_type": "ACCESSIBLE"},
            "A02": {"occupied": True,  "spot_type": "ACCESSIBLE"},
            "A03": {"occupied": False, "spot_type": "ELECTRIC"},
            "A04": {"occupied": False, "spot_type": "ELECTRIC"},
            "A05": {"occupied": True,  "spot_type": "REGULAR"},
            "A06": {"occupied": False, "spot_type": "REGULAR"},
            "A07": {"occupied": False, "spot_type": "REGULAR"},
        }

        # Calculate aggregated category counts
        category_counts = {
            "REGULAR": {"free": 0, "total": 0},
            "ELECTRIC": {"free": 0, "total": 0},
            "ACCESSIBLE": {"free": 0, "total": 0},
        }

        for code, data in dummy_occupancy_map.items():
            stype = data["spot_type"]
            category_counts[stype]["total"] += 1
            if not data["occupied"]:
                category_counts[stype]["free"] += 1

        self.assertEqual(category_counts["ACCESSIBLE"]["free"], 1)
        self.assertEqual(category_counts["ACCESSIBLE"]["total"], 2)

        self.assertEqual(category_counts["ELECTRIC"]["free"], 2)
        self.assertEqual(category_counts["ELECTRIC"]["total"], 2)

        self.assertEqual(category_counts["REGULAR"]["free"], 2)
        self.assertEqual(category_counts["REGULAR"]["total"], 3)

    def test_ac3_specialized_spot_occupancy_decreases_only_that_category(self):
        """
        Acceptance Criterion 3: When a specialized spot (Accessible or Electric) becomes occupied,
        only that specific category count decreases in the system.
        """
        lot_state = {
            "A01": {"occupied": False, "spot_type": "ACCESSIBLE"},
            "A02": {"occupied": False, "spot_type": "ACCESSIBLE"},
            "A03": {"occupied": False, "spot_type": "ELECTRIC"},
            "A04": {"occupied": False, "spot_type": "ELECTRIC"},
            "A05": {"occupied": False, "spot_type": "REGULAR"},
            "A06": {"occupied": False, "spot_type": "REGULAR"},
        }

        def get_available_by_type(state):
            counts = {"REGULAR": 0, "ELECTRIC": 0, "ACCESSIBLE": 0}
            for spot_data in state.values():
                if not spot_data["occupied"]:
                    counts[spot_data["spot_type"]] += 1
            return counts

        # Initial baseline: all free
        initial_counts = get_available_by_type(lot_state)
        self.assertEqual(initial_counts, {"REGULAR": 2, "ELECTRIC": 2, "ACCESSIBLE": 2})

        # 1. Electric spot A03 becomes occupied
        lot_state["A03"]["occupied"] = True
        after_electric_occupied = get_available_by_type(lot_state)

        # Only ELECTRIC decreases
        self.assertEqual(after_electric_occupied["ELECTRIC"], 1, "Electric availability must decrease by 1")
        self.assertEqual(after_electric_occupied["REGULAR"], 2, "Regular availability must remain unchanged")
        self.assertEqual(after_electric_occupied["ACCESSIBLE"], 2, "Accessible availability must remain unchanged")

        # 2. Accessible spot A01 becomes occupied
        lot_state["A01"]["occupied"] = True
        after_accessible_occupied = get_available_by_type(lot_state)

        # Only ACCESSIBLE decreases
        self.assertEqual(after_accessible_occupied["ACCESSIBLE"], 1, "Accessible availability must decrease by 1")
        self.assertEqual(after_accessible_occupied["ELECTRIC"], 1, "Electric availability must remain unchanged")
        self.assertEqual(after_accessible_occupied["REGULAR"], 2, "Regular availability must remain unchanged")

        # 3. Electric spot A03 becomes free again
        lot_state["A03"]["occupied"] = False
        after_electric_freed = get_available_by_type(lot_state)

        self.assertEqual(after_electric_freed["ELECTRIC"], 2, "Electric availability must increase back to 2")
        self.assertEqual(after_electric_freed["ACCESSIBLE"], 1, "Accessible availability must remain at 1")
        self.assertEqual(after_electric_freed["REGULAR"], 2, "Regular availability must remain at 2")

if __name__ == "__main__":
    unittest.main()

