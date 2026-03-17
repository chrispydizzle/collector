import * as d3 from "https://cdn.jsdelivr.net/npm/d3@7/+esm";
import { vendorColor, COLORS, makeTooltip, showTip, hideTip } from "./theme.js";

let svg, linkSel, nodeSel, sim;
const tip = makeTooltip();

export function draw(container, probes) {
  const W = container.clientWidth;
  const H = container.clientHeight;

  svg = d3.select(container).append("svg")
    .attr("width", W).attr("height", H)
    .call(d3.zoom().scaleExtent([0.3, 3]).on("zoom", e => g.attr("transform", e.transform)));

  const g = svg.append("g");
  svg.append("g").attr("class", "links-layer").each(function() { d3.select(this).raise(); });
  svg.append("g").attr("class", "nodes-layer");

  update(probes);
}

export function update(probes) {
  if (!svg) return;
  const W = +svg.attr("width");
  const H = +svg.attr("height");

  // Build graph nodes & links
  const deviceSet = new Map();
  const ssidSet   = new Map();
  const links     = [];

  for (const row of probes) {
    if (!deviceSet.has(row.mac))  deviceSet.set(row.mac,  { id: row.mac,  type: "device", vendor: row.vendor || "Unknown" });
    if (!ssidSet.has(row.ssid))   ssidSet.set(row.ssid,   { id: row.ssid, type: "ssid" });
    links.push({ source: row.mac, target: row.ssid });
  }

  const nodes = [...deviceSet.values(), ...ssidSet.values()];

  if (sim) sim.stop();

  sim = d3.forceSimulation(nodes)
    .force("link",    d3.forceLink(links).id(d => d.id).distance(70))
    .force("charge",  d3.forceManyBody().strength(-180))
    .force("center",  d3.forceCenter(W / 2, H / 2))
    .force("collide", d3.forceCollide(20));

  const g       = svg.select("g");
  const linkG   = g.select(".links-layer").empty() ? g.append("g").attr("class", "links-layer") : g.select(".links-layer");
  const nodeG   = g.select(".nodes-layer").empty() ? g.append("g").attr("class", "nodes-layer") : g.select(".nodes-layer");

  linkG.selectAll("line").data(links).join("line")
    .attr("stroke", COLORS.border)
    .attr("stroke-width", 1.2)
    .attr("stroke-opacity", 0.7);

  const nodeEl = nodeG.selectAll("g.node").data(nodes, d => d.id).join(
    enter => {
      const ng = enter.append("g").attr("class", "node").style("cursor", "pointer")
        .call(d3.drag()
          .on("start", (ev, d) => { if (!ev.active) sim.alphaTarget(0.3).restart(); d.fx = d.x; d.fy = d.y; })
          .on("drag",  (ev, d) => { d.fx = ev.x; d.fy = ev.y; })
          .on("end",   (ev, d) => { if (!ev.active) sim.alphaTarget(0); d.fx = null; d.fy = null; }))
        .on("mouseenter", (ev, d) => showTip(tip, ev,
          d.type === "device"
            ? `<b>${d.id}</b><br>Vendor: ${d.vendor}`
            : `📶 <b>${d.id}</b>`))
        .on("mousemove", (ev, d) => showTip(tip, ev,
          d.type === "device"
            ? `<b>${d.id}</b><br>Vendor: ${d.vendor}`
            : `📶 <b>${d.id}</b>`))
        .on("mouseleave", () => hideTip(tip));

      // Device = circle, SSID = rounded rect
      ng.filter(d => d.type === "device")
        .append("circle").attr("r", 10)
        .attr("fill", d => vendorColor(d.vendor)).attr("fill-opacity", 0.9)
        .attr("stroke", COLORS.border).attr("stroke-width", 1.5);

      ng.filter(d => d.type === "ssid")
        .append("rect").attr("x", -28).attr("y", -11).attr("width", 56).attr("height", 22).attr("rx", 6)
        .attr("fill", "#252836").attr("stroke", COLORS.teal).attr("stroke-width", 1.5);
      ng.filter(d => d.type === "ssid")
        .append("text").text(d => d.id.length > 12 ? d.id.slice(0, 11) + "…" : d.id)
        .attr("text-anchor", "middle").attr("dy", "0.35em")
        .attr("fill", COLORS.teal).style("font-size", "0.65rem").style("pointer-events", "none");

      return ng;
    }
  );

  sim.on("tick", () => {
    linkG.selectAll("line")
      .attr("x1", d => d.source.x).attr("y1", d => d.source.y)
      .attr("x2", d => d.target.x).attr("y2", d => d.target.y);
    nodeEl.attr("transform", d => `translate(${d.x},${d.y})`);
  });
}
