# WiFi Device Collector

Passively detects nearby WiFi **client devices** (phones, laptops — not routers) using a Raspberry Pi in monitor mode, stores observations in SQLite, and serves a live web dashboard.

> **Responsible use**: This tool only listens passively. It does not transmit, deauthenticate, or interfere with any network. Use only on networks you own or have permission to monitor.

---

## Architecture

```
WiFi Adapter (monitor mode)
        │
   scapy sniff()
        │
   filters.py ──── drops Beacons / AP frames
        │
   sniffer.py ──── batches writes every 5s
        │
     db.py ─────── SQLite (WAL mode)
                       │
                   web/server.py  (Flask)
                       │
                   web/static/app.js  (Chart.js dashboard)
```

---

## Hardware Requirements

- Raspberry Pi (any model with USB)
- WiFi adapter that supports **monitor mode** (e.g. Alfa AWUS036ACH, TP-Link TL-WN722N v1)
- The built-in Pi WiFi chip does **not** support monitor mode

---

## Setup

### 1. Clone and install

```bash
git clone <repo-url> /opt/collector
cd /opt/collector
sudo bash scripts/install.sh
```

### 2. Enable monitor mode

```bash
sudo bash scripts/setup_monitor.sh wlan1
# Creates wlan1mon — update WIFI_INTERFACE in config.py if needed
```

### 3. Configure (optional)

Edit `config.py` or set environment variables:

| Variable | Default | Description |
|---|---|---|
| `WIFI_INTERFACE` | `wlan1mon` | Monitor mode interface |
| `DB_PATH` | `collector.db` | SQLite file path |
| `HOP_INTERVAL` | `0.5` | Seconds per channel |
| `BATCH_INTERVAL` | `5.0` | DB flush interval (seconds) |
| `FILTER_RANDOMIZED_MACS` | `false` | Skip randomized MACs |

### 4. Run

```bash
# Sniffer (needs root)
sudo /opt/collector-venv/bin/python sniffer.py

# Dashboard (separate terminal)
sudo /opt/collector-venv/bin/python web/server.py
# Open http://<pi-ip>:5000
```

Or with systemd (auto-starts on boot):

```bash
sudo systemctl start wifi-collector
```

---

## Notes on Randomized MACs

Modern smartphones randomize their MAC address during WiFi scanning. These appear with the **locally administered bit** set in the first octet. The collector captures them (they show as `Randomized` vendor) but you can filter them out by setting `FILTER_RANDOMIZED_MACS=true`.

---

## Project Structure

```
collector/
├── config.py          # All tunable settings
├── sniffer.py         # Main capture loop
├── db.py              # SQLite schema + queries
├── oui.py             # MAC → vendor lookup
├── filters.py         # Frame classification
├── hop.py             # Channel hopping thread
├── web/
│   ├── server.py      # Flask API
│   ├── templates/index.html
│   └── static/
│       ├── app.js     # Chart.js dashboard
│       └── style.css
└── scripts/
    ├── setup_monitor.sh
    └── install.sh
```
