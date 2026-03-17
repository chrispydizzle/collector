import * as d3 from "https://cdn.jsdelivr.net/npm/d3@7/+esm";
import { vendorColor, COLORS, makeTooltip, showTip, hideTip } from "./theme.js";

const tip = makeTooltip();

export function draw(container, sightings) {
  _render(container, sightings);
}

export function update(container, sightings) {
  d3.select(container).select("svg").remove();
  _render(container, sightings);
}

function _render(container, sightings) {
  const W = container.clientWidth;
  const H = container.clientHeight;
  const cx = W / 2, cy = H / 2;
  const outerR = Math.min(W, H) / 2 - 30;

  // Aggregate: by channel, count sightings per vendor
  const channels = d3.range(1, 12); // 1–11
  const byChannel = new Map(channels.map(ch => [ch, { total: 0, byVendor: new Map() }]));
  for (const s of sightings) {
    if (!s.channel || s.channel < 1 || s.channel > 11) continue;
    const ch = byChannel.get(s.channel);
    ch.total++;
    ch.byVendor.set(s.vendor || "Unknown", (ch.byVendor.get(s.vendor || "Unknown") || 0) + 1);
  }

  const maxTotal = d3.max([...byChannel.values()], d => d.total) || 1;
  const rScale = d3.scaleLinear().domain([0, maxTotal]).range([0, outerR]);
  const angleStep = (2 * Math.PI) / channels.length;
  const angle = i => i * angleStep - Math.PI / 2;

  const svg = d3.select(container).append("svg")
    .attr("width", W).attr("height", H);
  const g = svg.append("g").attr("transform", `translate(${cx},${cy})`);

  // Concentric grid rings
  [0.25, 0.5, 0.75, 1].forEach(t => {
    g.append("circle").attr("r", outerR * t)
      .attr("fill", "none").attr("stroke", COLORS.grid)
      .attr("stroke-dasharray", "3,3").attr("opacity", 0.6);
  });

  // Spokes
  channels.forEach((_, i) => {
    g.append("line")
      .attr("x1", 0).attr("y1", 0)
      .attr("x2", Math.cos(angle(i)) * outerR)
      .attr("y2", Math.sin(angle(i)) * outerR)
      .attr("stroke", COLORS.grid).attr("opacity", 0.5);
  });

  // Channel labels
  channels.forEach((ch, i) => {
    const r = outerR + 16;
    g.append("text")
      .attr("x", Math.cos(angle(i)) * r)
      .attr("y", Math.sin(angle(i)) * r)
      .attr("text-anchor", "middle").attr("dominant-baseline", "middle")
      .attr("fill", COLORS.textSec).style("font-size", "0.72rem")
      .text(`ch${ch}`);
  });

  // Build polygon per top vendor
  const allVendors = [...new Set(sightings.map(s => s.vendor || "Unknown"))].slice(0, 6);
  allVendors.forEach(vendor => {
    const points = channels.map((ch, i) => {
      const val = byChannel.get(ch)?.byVendor.get(vendor) || 0;
      const r = rScale(val);
      return [Math.cos(angle(i)) * r, Math.sin(angle(i)) * r];
    });
    const pathData = points.map((p, i) => `${i === 0 ? "M" : "L"}${p[0]},${p[1]}`).join(" ") + "Z";
    g.append("path").attr("d", pathData)
      .attr("fill", vendorColor(vendor)).attr("fill-opacity", 0.2)
      .attr("stroke", vendorColor(vendor)).attr("stroke-width", 1.8);
  });

  // Data dots on each channel for total count, with tooltip
  channels.forEach((ch, i) => {
    const total = byChannel.get(ch)?.total || 0;
    const r = rScale(total);
    g.append("circle")
      .attr("cx", Math.cos(angle(i)) * r)
      .attr("cy", Math.sin(angle(i)) * r)
      .attr("r", 4).attr("fill", COLORS.teal).attr("stroke", COLORS.bg).attr("stroke-width", 1.5)
      .style("cursor", "default")
      .on("mouseenter", ev => showTip(tip, ev, `<b>Channel ${ch}</b><br>${total} sighting${total !== 1 ? "s" : ""}`))
      .on("mousemove",  ev => showTip(tip, ev, `<b>Channel ${ch}</b><br>${total} sighting${total !== 1 ? "s" : ""}`))
      .on("mouseleave", () => hideTip(tip));
  });

  // Radar sweep animation
  const sweep = g.append("line")
    .attr("x1", 0).attr("y1", 0)
    .attr("x2", outerR).attr("y2", 0)
    .attr("stroke", COLORS.teal).attr("stroke-width", 1.5)
    .attr("stroke-opacity", 0.6);

  (function rotateSweep() {
    sweep.transition().duration(3000).ease(d3.easeLinear)
      .attrTween("transform", () => d3.interpolateString("rotate(0)", "rotate(360)"))
      .on("end", rotateSweep);
  })();
}
