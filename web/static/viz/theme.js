// Shared dark-theme design tokens and helpers for all D3 viz modules
import * as d3 from "https://cdn.jsdelivr.net/npm/d3@7/+esm";

export const COLORS = {
  bg:        "#0f1117",
  card:      "#1a1d27",
  border:    "#2d3148",
  blue:      "#4f6ef7",
  teal:      "#06b6d4",
  amber:     "#f59e0b",
  red:       "#ef4444",
  purple:    "#8b5cf6",
  green:     "#22c55e",
  pink:      "#ec4899",
  muted:     "#64748b",
  textPri:   "#e2e8f0",
  textSec:   "#94a3b8",
  grid:      "#2d3148",
};

export const VENDOR_PALETTE = [
  COLORS.blue, COLORS.teal, COLORS.amber, COLORS.red,
  COLORS.purple, COLORS.green, COLORS.pink, COLORS.muted,
];

/** Ordinal color scale for vendor names */
export const vendorColor = d3.scaleOrdinal(VENDOR_PALETTE);

/** Standard chart margins */
export const MARGIN = { top: 20, right: 20, bottom: 40, left: 50 };

/** Returns { width, height } of a DOM element minus padding */
export function innerSize(el) {
  const rect = el.getBoundingClientRect();
  const style = getComputedStyle(el);
  const pw = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
  const ph = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
  return { width: rect.width - pw, height: rect.height - ph };
}

/** Create or reuse a floating tooltip div */
export function makeTooltip() {
  let tip = d3.select("#d3-tooltip");
  if (tip.empty()) {
    tip = d3.select("body").append("div")
      .attr("id", "d3-tooltip")
      .style("position", "absolute")
      .style("pointer-events", "none")
      .style("background", "#252836")
      .style("border", `1px solid ${COLORS.border}`)
      .style("color", COLORS.textPri)
      .style("font-size", "0.78rem")
      .style("padding", "0.5rem 0.75rem")
      .style("border-radius", "8px")
      .style("opacity", 0)
      .style("z-index", 9999)
      .style("max-width", "220px")
      .style("line-height", "1.5");
  }
  return tip;
}

/** Show tooltip near mouse event */
export function showTip(tip, event, html) {
  tip.html(html)
    .style("opacity", 1)
    .style("left", (event.pageX + 14) + "px")
    .style("top",  (event.pageY - 28) + "px");
}

/** Hide tooltip */
export function hideTip(tip) {
  tip.style("opacity", 0);
}

/** Format ISO timestamp to locale string */
export function fmtTime(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString();
}

/** Format RSSI value */
export function fmtRssi(v) {
  return v != null ? `${v} dBm` : "—";
}
