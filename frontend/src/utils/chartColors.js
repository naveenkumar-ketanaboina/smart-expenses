// Modern, pleasing color palette (teal, blue, rose, amber, purple, emerald)
// Works great for both light and dark modes

export const COLORS = [
    "#14b8a6", // teal
    "#3b82f6", // blue
    "#f43f5e", // rose
    "#f59e0b", // amber
    "#8b5cf6", // purple
    "#10b981", // emerald
    "#ec4899", // pink
    "#0ea5e9", // sky
    "#84cc16", // lime
    "#6366f1", // indigo
  ];
  
  export function getChartColors(count) {
    return COLORS.slice(0, count);
  }
  