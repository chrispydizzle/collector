import * as d3 from "https://cdn.jsdelivr.net/npm/d3@7/+esm";
import { COLORS, makeTooltip, showTip, hideTip } from "./theme.js";

const DAY_NAMES  = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const tip = makeTooltip();

export function draw(container, data) {
  _render(container, data);
}

export function update(container, data) {
  d3.select(container).select("svg").remove();
  _render(container, data);
}

function _render(container, data) {
  const W  = container.clientWidth;
  const H  = container.clientHeight;
  const mg = { top: 20, right: 20, bottom: 50, left: 44 };
  const iW = W - mg.left - mg.right;
  const iH = H - mg.top  - mg.bottom;

  const cellW = iW / 24;
  const cellH = iH / 7;

  const maxCount = d3.max(data, d => d.count) || 1;
  const colorScale = d3.scaleSequential(d3.interpolate(COLORS.card, COLORS.blue))
    .domain([0, maxCount]);

  const svg = d3.select(container).append("svg")
    .attr("width", W).attr("height", H);
  const g = svg.append("g").attr("transform", `translate(${mg.left},${mg.top})`);

  // Cells
  g.selectAll("rect.cell").data(data).join("rect")
    .attr("class", "cell")
    .attr("x",      d => d.hour * cellW + 1)
    .attr("y",      d => d.day  * cellH + 1)
    .attr("width",  cellW - 2)
    .attr("height", cellH - 2)
    .attr("rx", 3)
    .attr("fill", d => colorScale(d.count))
    .on("mouseenter", (ev, d) => showTip(tip, ev,
      `<b>${DAY_NAMES[d.day]} ${String(d.hour).padStart(2,"0")}:00</b><br>${d.count} unique device${d.count !== 1 ? "s" : ""}`))
    .on("mousemove",  (ev, d) => showTip(tip, ev,
      `<b>${DAY_NAMES[d.day]} ${String(d.hour).padStart(2,"0")}:00</b><br>${d.count} unique device${d.count !== 1 ? "s" : ""}`))
    .on("mouseleave", () => hideTip(tip));

  // Y axis — day names
  g.selectAll("text.day-label").data(DAY_NAMES).join("text")
    .attr("class", "day-label")
    .attr("x", -8)
    .attr("y", (_, i) => i * cellH + cellH / 2)
    .attr("text-anchor", "end")
    .attr("dominant-baseline", "middle")
    .attr("fill", COLORS.textSec)
    .style("font-size", "0.72rem")
    .text(d => d);

  // X axis — hours
  g.selectAll("text.hour-label").data(d3.range(0, 24, 3)).join("text")
    .attr("class", "hour-label")
    .attr("x", d => d * cellW + cellW / 2)
    .attr("y", iH + 18)
    .attr("text-anchor", "middle")
    .attr("fill", COLORS.textSec)
    .style("font-size", "0.72rem")
    .text(d => `${String(d).padStart(2,"0")}:00`);
}
