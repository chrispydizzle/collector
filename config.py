import os

# WiFi interface name — update to match your adapter (e.g. wlan1mon after monitor mode)
WIFI_INTERFACE = os.getenv("WIFI_INTERFACE", "wlan1mon")

# SQLite database path
DB_PATH = os.getenv("DB_PATH", os.path.join(os.path.dirname(__file__), "collector.db"))

# Channel hopping: list of channels to cycle through, and dwell time in seconds
HOP_CHANNELS = list(range(1, 12))  # 2.4GHz channels 1-11
HOP_INTERVAL = float(os.getenv("HOP_INTERVAL", "0.5"))  # seconds per channel

# Batch write interval: how often (seconds) to flush in-memory sightings to DB
BATCH_INTERVAL = float(os.getenv("BATCH_INTERVAL", "5.0"))

# Filter out locally-administered (randomized) MACs from storage
FILTER_RANDOMIZED_MACS = os.getenv("FILTER_RANDOMIZED_MACS", "false").lower() == "true"

# Web server settings
WEB_HOST = os.getenv("WEB_HOST", "0.0.0.0")
WEB_PORT = int(os.getenv("WEB_PORT", "5000"))
