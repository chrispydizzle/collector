try:
    import manuf
    _parser = manuf.MacParser()

    def lookup(mac: str) -> str:
        try:
            result = _parser.get_manuf(mac)
            return result if result else "Unknown"
        except Exception:
            return "Unknown"

except ImportError:
    # Fallback: minimal inline OUI table for the most common vendors
    _INLINE = {
        "00:50:56": "VMware",
        "00:0C:29": "VMware",
        "B8:27:EB": "Raspberry Pi",
        "DC:A6:32": "Raspberry Pi",
        "E4:5F:01": "Raspberry Pi",
        "00:1A:11": "Google",
        "3C:5A:B4": "Google",
        "F8:8F:CA": "Apple",
        "A4:C3:F0": "Apple",
        "00:17:F2": "Apple",
        "18:65:90": "Apple",
        "78:4F:43": "Samsung",
        "00:26:37": "Samsung",
        "58:CB:52": "Intel",
        "00:21:6A": "Intel",
    }

    def lookup(mac: str) -> str:  # type: ignore[misc]
        prefix = mac.upper()[:8]
        return _INLINE.get(prefix, "Unknown")
