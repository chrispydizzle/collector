#!/usr/bin/env bash
# Run as root on Raspberry Pi OS
set -e

echo "=== WiFi Collector — Install Script ==="

# 1. System dependencies
apt-get update -qq
apt-get install -y --no-install-recommends \
  python3 python3-pip python3-venv \
  aircrack-ng iw net-tools

# 2. Python virtual environment
VENV="/opt/collector-venv"
python3 -m venv "$VENV"
"$VENV/bin/pip" install --upgrade pip -q
"$VENV/bin/pip" install -r "$(dirname "$0")/../requirements.txt" -q

echo "Dependencies installed in $VENV"

# 3. Optional systemd service for sniffer
COLLECTOR_DIR="$(realpath "$(dirname "$0")/..")"
SERVICE_FILE="/etc/systemd/system/wifi-collector.service"

cat > "$SERVICE_FILE" <<EOF
[Unit]
Description=WiFi Device Collector Sniffer
After=network.target

[Service]
Type=simple
WorkingDirectory=${COLLECTOR_DIR}
ExecStartPre=/bin/bash ${COLLECTOR_DIR}/scripts/setup_monitor.sh
ExecStart=${VENV}/bin/python ${COLLECTOR_DIR}/sniffer.py
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable wifi-collector.service

echo ""
echo "Done. To start:"
echo "  sudo systemctl start wifi-collector   # sniffer"
echo "  sudo ${VENV}/bin/python web/server.py # dashboard"
