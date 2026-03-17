#!/usr/bin/env python3
"""
WiFi client device sniffer.
Must be run as root with the WiFi adapter already in monitor mode.

Usage:
    sudo python sniffer.py
"""

import os
import signal
import sys
import threading
import time
from collections import defaultdict
from datetime import datetime, timezone

from scapy.all import sniff, conf as scapy_conf

import config
import db
import filters
import oui
from hop import ChannelHopper


# Disable Scapy's verbose output
scapy_conf.verb = 0

# Thread-safe buffer: mac → list of sighting dicts
_buffer_lock = threading.Lock()
_buffer: dict[str, list[dict]] = defaultdict(list)
_running = True


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _packet_callback(packet) -> None:
    client = filters.extract_client(packet)
    if client is None:
        return
    ts = _now_iso()
    client["timestamp"] = ts
    with _buffer_lock:
        _buffer[client["mac"]].append(client)


def _flush_loop() -> None:
    """Periodically drain _buffer and write to SQLite."""
    while _running:
        time.sleep(config.BATCH_INTERVAL)
        _flush()


def _flush() -> None:
    with _buffer_lock:
        if not _buffer:
            return
        snapshot = dict(_buffer)
        _buffer.clear()

    now = _now_iso()
    device_rows = []
    sighting_rows = []

    for mac, sightings in snapshot.items():
        vendor = oui.lookup(mac)
        first_seen = sightings[0]["timestamp"]
        last_seen = sightings[-1]["timestamp"]
        device_rows.append({
            "mac": mac,
            "vendor": vendor,
            "first_seen": first_seen,
            "last_seen": last_seen,
        })
        for s in sightings:
            sighting_rows.append({
                "mac": s["mac"],
                "timestamp": s["timestamp"],
                "rssi": s.get("rssi"),
                "channel": s.get("channel"),
                "probe_ssid": s.get("probe_ssid"),
            })

    db.upsert_devices_batch(device_rows)
    db.insert_sightings_batch(sighting_rows)
    print(f"[{now}] Flushed {len(sighting_rows)} sightings from {len(device_rows)} devices")


def _handle_sigint(sig, frame) -> None:
    global _running
    print("\nShutting down — flushing remaining data...")
    _running = False
    _flush()
    sys.exit(0)


def main() -> None:
    if os.geteuid() != 0:
        sys.exit("Error: sniffer must run as root (sudo python sniffer.py)")

    db.init_db()

    hopper = ChannelHopper()
    hopper.start()

    flush_thread = threading.Thread(target=_flush_loop, daemon=True, name="FlushLoop")
    flush_thread.start()

    signal.signal(signal.SIGINT, _handle_sigint)
    signal.signal(signal.SIGTERM, _handle_sigint)

    print(f"Sniffing on {config.WIFI_INTERFACE} — press Ctrl+C to stop")
    sniff(
        iface=config.WIFI_INTERFACE,
        prn=_packet_callback,
        store=False,
    )


if __name__ == "__main__":
    main()
