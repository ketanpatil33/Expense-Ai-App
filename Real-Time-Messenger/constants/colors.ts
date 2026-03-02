const ACCENT = "#00E5A0";
const ACCENT_DIM = "#00C988";
const RED = "#FF4D6A";
const YELLOW = "#FFD166";
const BLUE = "#4D9FFF";
const PURPLE = "#B06FFF";
const ORANGE = "#FF8C42";

const dark = {
  bg: "#0A0A0F",
  surface: "#13131A",
  surfaceElevated: "#1C1C26",
  border: "#252530",
  borderMuted: "#1A1A24",
  text: "#F0F0F8",
  textSecondary: "#8888A0",
  textMuted: "#55556A",
  accent: ACCENT,
  accentDim: ACCENT_DIM,
  accentBg: "rgba(0, 229, 160, 0.12)",
  red: RED,
  redBg: "rgba(255, 77, 106, 0.12)",
  yellow: YELLOW,
  blue: BLUE,
  purple: PURPLE,
  orange: ORANGE,
  tabBar: "#0D0D14",
  shadow: "rgba(0, 0, 0, 0.8)",
};

export const CATEGORY_COLORS: Record<string, string> = {
  Food: "#FF8C42",
  Travel: "#4D9FFF",
  Shopping: "#B06FFF",
  Bills: "#FFD166",
  Entertainment: "#FF4D6A",
  Others: "#8888A0",
};

export const CATEGORY_ICONS: Record<string, string> = {
  Food: "restaurant",
  Travel: "airplane",
  Shopping: "bag",
  Bills: "receipt",
  Entertainment: "film",
  Others: "ellipsis-horizontal-circle",
};

export const CATEGORIES = ["Food", "Travel", "Shopping", "Bills", "Entertainment", "Others"] as const;
export type Category = typeof CATEGORIES[number];

export default {
  dark,
  light: dark,
};
