// Shared recharts styling so every chart in the app reads as one system.
export const CHART_COLORS = {
  brand: "#2FA9A0",
  amber: "#D98C3D",
  blue: "#5B8DEF",
  violet: "#8B7FD1",
  danger: "#E0615B",
  success: "#4FAE7E",
  grid: "#2B343C",
  axis: "#5C6670",
  tooltipBg: "#1B2229",
};

export const AXIS_PROPS = {
  stroke: CHART_COLORS.axis,
  tick: { fill: CHART_COLORS.axis, fontSize: 11, fontFamily: "'JetBrains Mono', monospace" },
  tickLine: false,
  axisLine: { stroke: CHART_COLORS.grid },
};

export const TOOLTIP_STYLE = {
  contentStyle: {
    background: CHART_COLORS.tooltipBg,
    border: `1px solid ${CHART_COLORS.grid}`,
    borderRadius: 4,
    fontSize: 12,
    fontFamily: "'JetBrains Mono', monospace",
  },
  labelStyle: { color: "#E6EBEF" },
  itemStyle: { color: "#E6EBEF" },
};
