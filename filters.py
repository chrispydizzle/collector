"""
802.11 frame filtering helpers.

We want *client* devices only:
  - Probe Requests  (management, subtype 4)  — phones/laptops scanning for networks
  - Data frames with ToDS=1                  — clients sending data to an AP

We drop:
  - Beacon frames  (management, subtype 8)
  - Probe Responses (management, subtype 5)
  - Any other frame where the transmitter is an AP
"""

from scapy.layers.dot11 import Dot11, Dot11Beacon, Dot11ProbeReq, Dot11Elt

import config


def is_randomized_mac(mac: str) -> bool:
    """
    Returns True if the MAC is locally administered (randomized).
    The second-least-significant bit of the first octet indicates this.
    """
    try:
        first_byte = int(mac.split(":")[0], 16)
        return bool(first_byte & 0x02)
    except (ValueError, IndexError):
        return False


def is_broadcast_or_multicast(mac: str) -> bool:
    try:
        first_byte = int(mac.split(":")[0], 16)
        return bool(first_byte & 0x01) or mac.lower() in ("ff:ff:ff:ff:ff:ff",)
    except (ValueError, IndexError):
        return True


def extract_client(packet) -> dict | None:
    """
    Parse a Scapy Dot11 packet and return a dict with client info, or None
    if the packet should be ignored.

    Returned dict keys: mac, rssi, channel, probe_ssid
    """
    if not packet.haslayer(Dot11):
        return None

    dot11 = packet[Dot11]

    # Drop broadcast/multicast source addresses
    src = dot11.addr2
    if not src or is_broadcast_or_multicast(src):
        return None

    # Optionally skip randomized MACs
    if config.FILTER_RANDOMIZED_MACS and is_randomized_mac(src):
        return None

    probe_ssid = None

    # --- Probe Request (management type=0, subtype=4) ---
    if dot11.type == 0 and dot11.subtype == 4:
        if packet.haslayer(Dot11Elt):
            ssid = packet[Dot11Elt].info
            try:
                probe_ssid = ssid.decode("utf-8", errors="replace") if ssid else None
            except Exception:
                probe_ssid = None

    # --- Data frame with ToDS=1 (client → AP) ---
    elif dot11.type == 2 and (dot11.FCfield & 0x01):  # ToDS bit
        pass  # src = addr2 is the client

    # --- Everything else: skip ---
    else:
        return None

    # Extract RSSI from RadioTap header
    rssi = None
    if packet.haslayer("RadioTap"):
        rssi = getattr(packet["RadioTap"], "dBm_AntSignal", None)

    # Channel is tracked by the hopper; not always in RadioTap
    channel = None
    if packet.haslayer("RadioTap"):
        channel = getattr(packet["RadioTap"], "Channel", None)

    return {
        "mac": src.upper(),
        "rssi": rssi,
        "channel": channel,
        "probe_ssid": probe_ssid,
    }
