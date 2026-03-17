import * as d3 from "https://cdn.jsdelivr.net/npm/d3@7/+esm";
import { vendorColor, COLORS, makeTooltip, showTip, hideTip, fmtRssi, fmtTime } from "./theme.js";

let svg, sim, nodeGroup;
const tip = makeTooltip();

export function draw(container, devices) {
  const W = container.clientWidth;
  const H = container.clientHeight;

  svg = d3.select(container).append("svg")
    .attr("width", W).attr("height", H);

  nodeGroup = svg.append("g");
  update(devices);
}

export function update(devices) {
  if (!svg) return;
  const W = +svg.attr("width");
  const H = +svg.attr("height");

  // Build node data: radius from RSSI (clamp -90…-30 dBm → 6…28px)
  const rssiScale = d3.scaleLinear().domain([-90, -30]).range([6, 28]).clamp(true);
  const nodes = devices.map(d => ({
    id:       d.mac,
    vendor:   d.vendor || "Unknown",
    rssi:     d.rssi,
    lastSeen: d.last_seen,
    r:        rssiScale(d.rssi ?? -75),
  }));

  // Maintain stable simulation
  if (!sim) {
    sim = d3.forceSimulation(nodes)
      .force("center",    d3.forceCenter(W / 2, H / 2).strength(0.05))
      .force("collide",   d3.forceCollide(d => d.r + 3).strength(0.8))
      .force("charge",    d3.forceManyBody().strength(-20))
      .alphaDecay(0.01)
      .on("tick", ticked);
  } else {
    // Merge new/removed nodes
    const existing = new Map(sim.nodes().map(n => [n.id, n]));
    const merged = nodes.map(n => {
      const prev = existing.get(n.id);
      if (prev) { Object.assign(prev, { rssi: n.rssi, lastSeen: n.lastSeen, r: n.r }); return prev; }
      return { ...n, x: W / 2 + (Math.random() - 0.5) * 50, y: H / 2 + (Math.random() - 0.5) * 50 };
    });
    sim.nodes(merged).alpha(0.3).restart();
  }

  function ticked() {
    const circles = nodeGroup.selectAll("circle").data(sim.nodes(), d => d.id);

    circles.enter().append("circle")
        .attr("r", 0)
        .attr("fill", d => vendorColor(d.vendor))
        .attr("fill-opacity", 0.85)
        .attr("stroke", d => d3.color(vendorColor(d.vendor)).brighter(0.5))
        .attr("stroke-width", 1.5)
        .style("cursor", "pointer")
        .on("mouseenter", (event, d) => showTip(tip, event,
          `<b>${d.id}</b><br>Vendor: ${d.vendor}<br>RSSI: ${fmtRssi(d.rssi)}<br>Last seen: ${fmtTime(d.lastSeen)}`))
        .on("mousemove", (event, d) => showTip(tip, event,
          `<b>${d.id}</b><br>Vendor: ${d.vendor}<br>RSSI: ${fmtRssi(d.rssi)}<br>Last seen: ${fmtTime(d.lastSeen)}`))
        .on("mouseleave", () => hideTip(tip))
        .call(d3.drag()
          .on("start", (event, d) => { if (!event.active) sim.alphaTarget(0.3).restart(); d.fx = d.x; d.fy = d.y; })
          .on("drag",  (event, d) => { d.fx = event.x; d.fy = event.y; })
          .on("end",   (event, d) => { if (!event.active) sim.alphaTarget(0.01); d.fx = null; d.fy = null; }))
      .transition().duration(600).attr("r", d => d.r)
      .merge(circles)
        .attr("cx", d => d.x)
        .attr("cy", d => d.y)
        .attr("r",  d => d.r);

    circles.exit()
      .transition().duration(400).attr("r", 0).remove();
  }
}
