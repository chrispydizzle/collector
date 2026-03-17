import * as d3 from "https://cdn.jsdelivr.net/npm/d3@7/+esm";
import { COLORS, MARGIN, makeTooltip, showTip, hideTip } from "./theme.js";

const tip = makeTooltip();
let svg, xScale, yScale, area, brush, brushG, clipId = "tl-clip";

export function draw(container, data) {
  const W  = container.clientWidth;
  const H  = container.clientHeight;
  const mg = { ...MARGIN, bottom: 50, left: 55 };
  const iW = W - mg.left - mg.right;
  const iH = H - mg.top  - mg.bottom;

  svg = d3.select(container).append("svg").attr("width", W).attr("height", H);

  // Clip path so area doesn't overflow during brush zoom
  svg.append("defs").append("clipPath").attr("id", clipId)
    .append("rect").attr("width", iW).attr("height", iH);

  const g = svg.append("g").attr("transform", `translate(${mg.left},${mg.top})`);

  const parsed = data.map(d => ({ ...d, bucket: new Date(d.bucket) }));

  xScale = d3.scaleTime().domain(d3.extent(parsed, d => d.bucket)).range([0, iW]);
  yScale = d3.scaleLinear().domain([0, d3.max(parsed, d => d.unique_devices) * 1.1 || 1]).range([iH, 0]);

  const gradient = svg.select("defs").append("linearGradient")
    .attr("id", "tl-gradient").attr("x1","0").attr("x2","0").attr("y1","0").attr("y2","1");
  gradient.append("stop").attr("offset","0%").attr("stop-color", COLORS.blue).attr("stop-opacity", 0.5);
  gradient.append("stop").attr("offset","100%").attr("stop-color", COLORS.blue).attr("stop-opacity", 0.02);

  area = d3.area()
    .x(d => xScale(d.bucket))
    .y0(iH).y1(d => yScale(d.unique_devices))
    .curve(d3.curveMonotoneX);

  // Grid lines
  g.append("g").attr("class", "grid-y")
    .call(d3.axisLeft(yScale).ticks(5).tickSize(-iW).tickFormat(""))
    .call(ax => ax.select(".domain").remove())
    .call(ax => ax.selectAll("line").attr("stroke", COLORS.grid).attr("stroke-dasharray","3,3"));

  // Area path
  const areaG = g.append("g").attr("clip-path", `url(#${clipId})`);
  areaG.append("path").datum(parsed).attr("class","tl-area")
    .attr("fill", "url(#tl-gradient)").attr("d", area);

  // Line
  const line = d3.line()
    .x(d => xScale(d.bucket)).y(d => yScale(d.unique_devices)).curve(d3.curveMonotoneX);
  areaG.append("path").datum(parsed).attr("class","tl-line")
    .attr("fill","none").attr("stroke", COLORS.blue).attr("stroke-width", 2.5).attr("d", line);

  // Axes
  const xAxis = g.append("g").attr("class","x-axis").attr("transform", `translate(0,${iH})`)
    .call(d3.axisBottom(xScale).ticks(6).tickSizeOuter(0));
  styleAxis(xAxis);
  const yAxis = g.append("g").attr("class","y-axis").call(d3.axisLeft(yScale).ticks(5).tickSizeOuter(0));
  styleAxis(yAxis);

  // Crosshair
  const crosshair = g.append("line").attr("class","crosshair")
    .attr("y1",0).attr("y2",iH)
    .attr("stroke", COLORS.muted).attr("stroke-width",1).attr("stroke-dasharray","4,3")
    .attr("opacity",0);

  // Invisible overlay for mouse tracking
  g.append("rect").attr("width",iW).attr("height",iH).attr("fill","none").attr("pointer-events","all")
    .on("mousemove", function(event) {
      const [mx] = d3.pointer(event);
      const date = xScale.invert(mx);
      const bisect = d3.bisector(d => d.bucket).left;
      const i = bisect(parsed, date, 1);
      const d0 = parsed[i - 1], d1 = parsed[i];
      if (!d0) return;
      const d = d1 && (date - d0.bucket > d1.bucket - date) ? d1 : d0;
      crosshair.attr("x1", xScale(d.bucket)).attr("x2", xScale(d.bucket)).attr("opacity",1);
      showTip(tip, event, `<b>${d.bucket.toLocaleString()}</b><br>${d.unique_devices} unique devices`);
    })
    .on("mouseleave", () => { crosshair.attr("opacity",0); hideTip(tip); });

  // Brush-to-zoom
  brushG = g.append("g").attr("class","brush");
  brush = d3.brushX().extent([[0,0],[iW,iH]])
    .on("end", function(event) {
      if (!event.selection) return;
      const [x0, x1] = event.selection.map(xScale.invert);
      xScale.domain([x0, x1]);
      brushG.call(brush.move, null);
      _redraw(areaG, g, xAxis, line, area, parsed);
    });
  brushG.call(brush);

  // Double-click resets zoom
  svg.on("dblclick", () => {
    xScale.domain(d3.extent(parsed, d => d.bucket));
    _redraw(areaG, g, xAxis, line, area, parsed);
  });
}

function _redraw(areaG, g, xAxis, line, area, parsed) {
  areaG.select(".tl-area").transition().duration(300).attr("d", area);
  areaG.select(".tl-line").transition().duration(300)
    .attr("d", d3.line().x(d => xScale(d.bucket)).y(d => yScale(d.unique_devices)).curve(d3.curveMonotoneX)(parsed));
  g.select(".x-axis").transition().duration(300).call(d3.axisBottom(xScale).ticks(6).tickSizeOuter(0));
  styleAxis(g.select(".x-axis"));
}

function styleAxis(sel) {
  sel.select(".domain").attr("stroke", COLORS.grid);
  sel.selectAll("text").attr("fill", COLORS.textSec).style("font-size","0.72rem");
  sel.selectAll("line").attr("stroke", COLORS.grid);
}

export function update(container, data) {
  d3.select(container).select("svg").remove();
  draw(container, data);
}
