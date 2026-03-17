import { draw as drawBubbles, update as updateBubbles } from "./viz/bubbles.js";
import { draw as drawNetwork, update as updateNetwork } from "./viz/network.js";
import { draw as drawHeatmap, update as updateHeatmap } from "./viz/heatmap.js";
import { draw as drawTimeline, update as updateTimeline } from "./viz/timeline.js";
import { draw as drawRadar, update as updateRadar } from "./viz/radar.js";

const API = window.location.origin;
const REFRESH_MS = 30_000;

let initialized = false;
let refreshTimer;

function toISO(localStr) {
  return localStr ? new Date(localStr).toISOString() : undefined;
}

function buildParams() {
  const p = new URLSearchParams();
  const start = toISO(document.getElementById("startTime").value);
  const end   = toISO(document.getElementById("endTime").value);
  const bucket = document.getElementById("bucket").value;
  if (start) p.set("start", start);
  if (end)   p.set("end",   end);
  p.set("bucket_minutes", bucket);
  return p;
}

async function fetchAll() {
  const p = buildParams();

  const [devices, stats, probes, heatmap, sightings] = await Promise.all([
    fetch(`${API}/api/devices?limit=500`).then(r => r.json()),
    fetch(`${API}/api/stats?${p}`).then(r => r.json()),
    fetch(`${API}/api/probes`).then(r => r.json()),
    fetch(`${API}/api/heatmap`).then(r => r.json()),
    fetch(`${API}/api/sightings?limit=2000`).then(r => r.json()),
  ]);

  if (!initialized) {
    drawBubbles(document.getElementById("viz-bubbles"), devices);
    drawNetwork(document.getElementById("viz-network"), probes);
    drawHeatmap(document.getElementById("viz-heatmap"), heatmap);
    drawTimeline(document.getElementById("viz-timeline"), stats);
    drawRadar(document.getElementById("viz-radar"), sightings);
    initialized = true;
  } else {
    updateBubbles(devices);
    updateNetwork(document.getElementById("viz-network"), probes);
    updateHeatmap(document.getElementById("viz-heatmap"), heatmap);
    updateTimeline(document.getElementById("viz-timeline"), stats);
    updateRadar(document.getElementById("viz-radar"), sightings);
  }
}

// ── Controls ──────────────────────────────────────────
document.getElementById("refresh").addEventListener("click", () => {
  clearInterval(refreshTimer);
  fetchAll();
  refreshTimer = setInterval(fetchAll, REFRESH_MS);
});

// Set default range: last 2 hours
const now = new Date();
const twoHoursAgo = new Date(now - 7_200_000);
document.getElementById("endTime").value   = now.toISOString().slice(0, 16);
document.getElementById("startTime").value = twoHoursAgo.toISOString().slice(0, 16);

fetchAll();
refreshTimer = setInterval(fetchAll, REFRESH_MS);
