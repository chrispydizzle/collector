import sqlite3
import threading
from datetime import datetime, timezone

import config


_local = threading.local()


def _get_conn() -> sqlite3.Connection:
    """Return a thread-local SQLite connection in WAL mode."""
    if not hasattr(_local, "conn"):
        conn = sqlite3.connect(config.DB_PATH, check_same_thread=False)
        conn.execute("PRAGMA journal_mode=WAL")
        conn.execute("PRAGMA foreign_keys=ON")
        conn.row_factory = sqlite3.Row
        _local.conn = conn
    return _local.conn


def init_db() -> None:
    conn = _get_conn()
    conn.executescript("""
        CREATE TABLE IF NOT EXISTS devices (
            mac        TEXT PRIMARY KEY,
            vendor     TEXT,
            first_seen TEXT NOT NULL,
            last_seen  TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS sightings (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            mac        TEXT NOT NULL,
            timestamp  TEXT NOT NULL,
            rssi       INTEGER,
            channel    INTEGER,
            probe_ssid TEXT,
            FOREIGN KEY (mac) REFERENCES devices(mac)
        );

        CREATE INDEX IF NOT EXISTS idx_sightings_ts  ON sightings(timestamp);
        CREATE INDEX IF NOT EXISTS idx_sightings_mac ON sightings(mac);
    """)
    conn.commit()


def upsert_device(mac: str, vendor: str, now: str) -> None:
    conn = _get_conn()
    conn.execute("""
        INSERT INTO devices (mac, vendor, first_seen, last_seen)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(mac) DO UPDATE SET
            last_seen = excluded.last_seen,
            vendor = COALESCE(excluded.vendor, vendor)
    """, (mac, vendor, now, now))


def insert_sightings_batch(rows: list[dict]) -> None:
    """Bulk-insert a list of sighting dicts. Caller manages the transaction."""
    if not rows:
        return
    conn = _get_conn()
    conn.executemany("""
        INSERT INTO sightings (mac, timestamp, rssi, channel, probe_ssid)
        VALUES (:mac, :timestamp, :rssi, :channel, :probe_ssid)
    """, rows)
    conn.commit()


def upsert_devices_batch(devices: list[dict]) -> None:
    if not devices:
        return
    conn = _get_conn()
    conn.executemany("""
        INSERT INTO devices (mac, vendor, first_seen, last_seen)
        VALUES (:mac, :vendor, :first_seen, :last_seen)
        ON CONFLICT(mac) DO UPDATE SET
            last_seen = excluded.last_seen,
            vendor = COALESCE(excluded.vendor, vendor)
    """, devices)
    conn.commit()


# ---------------------------------------------------------------------------
# Query helpers for the web API
# ---------------------------------------------------------------------------

def get_devices(limit: int = 200, offset: int = 0) -> list[sqlite3.Row]:
    conn = _get_conn()
    return conn.execute("""
        SELECT mac, vendor, first_seen, last_seen
        FROM devices
        ORDER BY last_seen DESC
        LIMIT ? OFFSET ?
    """, (limit, offset)).fetchall()


def get_sightings(mac: str | None, start: str | None, end: str | None,
                  limit: int = 1000) -> list[sqlite3.Row]:
    conn = _get_conn()
    clauses, params = [], []
    if mac:
        clauses.append("s.mac = ?")
        params.append(mac)
    if start:
        clauses.append("s.timestamp >= ?")
        params.append(start)
    if end:
        clauses.append("s.timestamp <= ?")
        params.append(end)
    where = ("WHERE " + " AND ".join(clauses)) if clauses else ""
    params.append(limit)
    return conn.execute(
        f"SELECT s.mac, s.timestamp, s.rssi, s.channel, s.probe_ssid, d.vendor "
        f"FROM sightings s LEFT JOIN devices d ON s.mac = d.mac {where} "
        f"ORDER BY s.timestamp DESC LIMIT ?",
        params
    ).fetchall()


def get_probe_edges() -> list[sqlite3.Row]:
    """Return deduplicated device→SSID pairs with vendor, for the network graph."""
    conn = _get_conn()
    return conn.execute("""
        SELECT DISTINCT s.mac, s.probe_ssid AS ssid, d.vendor
        FROM sightings s
        JOIN devices d ON s.mac = d.mac
        WHERE s.probe_ssid IS NOT NULL AND s.probe_ssid != ''
        ORDER BY s.mac
    """).fetchall()


def get_heatmap_data() -> list[sqlite3.Row]:
    """Return unique device count per day-of-week × hour-of-day bucket."""
    conn = _get_conn()
    return conn.execute("""
        SELECT
            CAST(strftime('%w', timestamp) AS INTEGER) AS day,
            CAST(strftime('%H', timestamp) AS INTEGER) AS hour,
            COUNT(DISTINCT mac) AS count
        FROM sightings
        GROUP BY day, hour
        ORDER BY day, hour
    """).fetchall()


def get_device_count_over_time(start: str | None, end: str | None,
                               bucket_minutes: int = 5) -> list[sqlite3.Row]:
    """Return count of unique MACs per time bucket."""
    conn = _get_conn()
    clauses, params = [], []
    if start:
        clauses.append("timestamp >= ?")
        params.append(start)
    if end:
        clauses.append("timestamp <= ?")
        params.append(end)
    where = ("WHERE " + " AND ".join(clauses)) if clauses else ""
    # SQLite datetime bucketing via strftime with integer truncation
    bucket_secs = bucket_minutes * 60
    return conn.execute(f"""
        SELECT
            datetime(CAST(strftime('%s', timestamp) / {bucket_secs} AS INTEGER) * {bucket_secs}, 'unixepoch') AS bucket,
            COUNT(DISTINCT mac) AS unique_devices,
            COUNT(*) AS total_sightings
        FROM sightings
        {where}
        GROUP BY bucket
        ORDER BY bucket
    """, params).fetchall()
