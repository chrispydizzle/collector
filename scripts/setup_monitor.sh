#!/usr/bin/env bash
# Usage: sudo bash scripts/setup_monitor.sh [interface]
# Default interface: wlan1

#IFACE="${1:-wlan1}"
#MON_IFACE="${IFACE}mon"

#set -e
#
#if [[ $EUID -ne 0 ]]; then
#  echo "Error: run as root (sudo)" >&2
#  exit 1
#fi

# Kill processes that might interfere (NetworkManager, wpa_supplicant)
#airmon-ng check kill 2>/dev/null || true

# Try airmon-ng first, fall back to manual iw
#if command -v airmon-ng &>/dev/null; then
#  airmon-ng start "$IFACE"
#  echo "Monitor interface ready: ${MON_IFACE}"
#else
#  ip link set "$IFACE" down
#  iw dev "$IFACE" set type monitor
#  ip link set "$IFACE" #up
 ### MON_IFACE="$IFACE"
 # echo "Monitor interface ready: ${MON_IFACE}"
#fi

#echo "Update WIFI_INTERFACE in config.py or set: export WIFI_INTERFACE=${MON_IFACE}"
