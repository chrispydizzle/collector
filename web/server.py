import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from flask import Flask, jsonify, request, render_template

import config
import db

app = Flask(__name__, template_folder="templates", static_folder="static")


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/devices")
def api_devices():
    limit = min(int(request.args.get("limit", 200)), 1000)
    offset = int(request.args.get("offset", 0))
    rows = db.get_devices(limit=limit, offset=offset)
    return jsonify([dict(r) for r in rows])


@app.route("/api/sightings")
def api_sightings():
    mac = request.args.get("mac")
    start = request.args.get("start")
    end = request.args.get("end")
    limit = min(int(request.args.get("limit", 1000)), 5000)
    rows = db.get_sightings(mac=mac, start=start, end=end, limit=limit)
    return jsonify([dict(r) for r in rows])


@app.route("/api/stats")
def api_stats():
    start = request.args.get("start")
    end = request.args.get("end")
    bucket = int(request.args.get("bucket_minutes", 5))
    rows = db.get_device_count_over_time(start=start, end=end, bucket_minutes=bucket)
    return jsonify([dict(r) for r in rows])


@app.route("/api/probes")
def api_probes():
    rows = db.get_probe_edges()
    return jsonify([dict(r) for r in rows])


@app.route("/api/heatmap")
def api_heatmap():
    rows = db.get_heatmap_data()
    return jsonify([dict(r) for r in rows])


if __name__ == "__main__":
    db.init_db()
    app.run(host=config.WEB_HOST, port=config.WEB_PORT, debug=False)
