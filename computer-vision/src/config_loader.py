import json
import os
from typing import Dict, List, Any, Optional

class SpotConfigLoader:
    """
    Loads and validates parking slot ROIs / bounding polygons from an external
    JSON configuration file (PW-6 Acceptance Criterion 3).
    Allows adding or updating camera angles and spot boundaries without code changes.
    """

    def __init__(self, config_path: Optional[str] = None):
        if config_path is None:
            base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
            config_path = os.path.join(base_dir, "config", "spots_config.json")
        self.config_path = config_path
        self._config_cache: Dict[str, Any] = {}
        self.load()

    def load(self) -> Dict[str, Any]:
        """Loads configuration from the file system."""
        if not os.path.exists(self.config_path):
            raise FileNotFoundError(f"Configuration file not found: {self.config_path}")

        with open(self.config_path, "r", encoding="utf-8") as f:
            data = json.load(f)

        self._validate(data)
        self._config_cache = data
        return self._config_cache

    def reload(self) -> Dict[str, Any]:
        """Reloads configuration dynamically without restarting the application."""
        return self.load()

    def get_camera_source(self) -> Any:
        """Returns camera source (device integer ID or video/RTSP string URL)."""
        return self._config_cache.get("camera_source", 0)

    def get_spots(self) -> List[Dict[str, Any]]:
        """Returns list of parking spot configurations."""
        return self._config_cache.get("spots", [])

    def get_coordinate_mode(self) -> str:
        """Returns coordinate mode: 'normalized' (0.0 to 1.0) or 'absolute' (pixels)."""
        return self._config_cache.get("coordinate_mode", "normalized")

    def _validate(self, data: Dict[str, Any]) -> None:
        """Validates configuration schema."""
        if "spots" not in data or not isinstance(data["spots"], list):
            raise ValueError("Invalid configuration: 'spots' array is required.")

        for spot in data["spots"]:
            if "spot_code" not in spot:
                raise ValueError("Each spot must have a 'spot_code'.")
            if "polygon" not in spot or not isinstance(spot["polygon"], list) or len(spot["polygon"]) < 3:
                raise ValueError(f"Spot {spot.get('spot_code')} must have a 'polygon' with at least 3 points.")

