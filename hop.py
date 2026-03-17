import subprocess
import threading
import time

import config


class ChannelHopper(threading.Thread):
    """Background thread that cycles the WiFi adapter through channels."""

    def __init__(self):
        super().__init__(daemon=True, name="ChannelHopper")
        self._stop_event = threading.Event()
        self.current_channel: int = config.HOP_CHANNELS[0]

    def run(self) -> None:
        iface = config.WIFI_INTERFACE
        channels = config.HOP_CHANNELS
        interval = config.HOP_INTERVAL
        idx = 0
        while not self._stop_event.is_set():
            ch = channels[idx % len(channels)]
            try:
                subprocess.run(
                    ["iw", "dev", iface, "set", "channel", str(ch)],
                    check=True,
                    capture_output=True,
                )
                self.current_channel = ch
            except subprocess.CalledProcessError:
                pass  # adapter may be busy; skip and try next
            idx += 1
            self._stop_event.wait(interval)

    def stop(self) -> None:
        self._stop_event.set()
