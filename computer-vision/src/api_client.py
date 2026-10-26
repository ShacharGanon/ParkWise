import requests
import threading
import queue
import time
from typing import Optional

class BackendSyncClient:
    """
    Asynchronous client for sending real-time spot occupancy updates
    from Computer Vision detection to the ParkWise Backend API (PW-4 Acceptance Criterion 2).
    """

    def __init__(self, base_url: str = "http://localhost:5000"):
        self.base_url = base_url.rstrip("/")
        self.endpoint = f"{self.base_url}/api/cv/spot-status"
        self._queue = queue.Queue()
        self._running = True
        self.last_sync_message: Optional[str] = None
        self.is_connected = False

        # Start background worker thread
        self._worker_thread = threading.Thread(target=self._process_queue, daemon=True)
        self._worker_thread.start()

    def update_spot(self, spot_code: str, occupied: bool):
        """Enqueue a spot occupancy update without blocking the video feed."""
        self._queue.put((spot_code, occupied))

    def _process_queue(self):
        while self._running:
            try:
                spot_code, occupied = self._queue.get(timeout=0.5)
            except queue.Empty:
                continue

            payload = {
                "spot_code": spot_code.upper().strip(),
                "occupied": bool(occupied),
            }

            status_str = "OCCUPIED" if occupied else "AVAILABLE"

            try:
                response = requests.post(
                    self.endpoint,
                    json=payload,
                    timeout=2.0,
                    headers={"Content-Type": "application/json"}
                )
                if response.status_code == 200:
                    self.is_connected = True
                    resp_data = response.json()
                    spot_info = resp_data.get("spot", {})
                    stype = spot_info.get("spot_type", "")
                    avail = resp_data.get("availability", {}).get("by_type", {})
                    self.last_sync_message = f"{spot_code} [{stype[:3]}] -> {status_str}"
                    print(
                        f"[BackendSync] Success: {spot_code} ({stype}) marked {status_str} in database. "
                        f"Available: REG={avail.get('REGULAR', '?')}, EV={avail.get('ELECTRIC', '?')}, ACC={avail.get('ACCESSIBLE', '?')}"
                    )
                else:
                    self.is_connected = False
                    self.last_sync_message = f"{spot_code} Error: HTTP {response.status_code}"
                    print(f"[BackendSync] Server returned {response.status_code}: {response.text}")
            except Exception as e:
                self.is_connected = False
                self.last_sync_message = f"Sync Error: {str(e)[:30]}"
                print(f"[BackendSync] Could not reach {self.endpoint}: {e}")
            finally:
                self._queue.task_done()

    def stop(self):
        self._running = False

