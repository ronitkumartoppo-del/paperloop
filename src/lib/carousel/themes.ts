// The looks Paperloop can wear. Colours live in src/styles.css under html[data-theme="…"].
export const THEMES = [
  { id: "studio", name: "Studio", mood: "Clean dashboard", swatch: ["#eef0f5", "#0f172a", "#ff5a36"] },
  { id: "peach", name: "Peach", mood: "Warm & soft", swatch: ["#f2c9b3", "#fff8f1", "#f0a500"] },
  { id: "glass", name: "Glass", mood: "Frosted, Apple-like", swatch: ["#7dd3fc", "#ffffff", "#0a84ff"] },
  { id: "midnight", name: "Midnight", mood: "Calm dark", swatch: ["#07090d", "#10141b", "#c6ff3d"], dark: true },
  { id: "swiss", name: "Swiss", mood: "Bold editorial", swatch: ["#ffffff", "#0a0a0a", "#e10600"] },
  { id: "retro", name: "Retro", mood: "70s groove", swatch: ["#f5e6c8", "#3b2416", "#e8642c"] },
  { id: "future", name: "Future", mood: "Sci-fi HUD", swatch: ["#040a14", "#081526", "#22d3ee"], dark: true },
  { id: "neon", name: "Neon", mood: "Synthwave glow", swatch: ["#0d0218", "#180727", "#ff2bd6"], dark: true },
  { id: "cyberpunk", name: "Cyberpunk", mood: "Acid yellow, glitch", swatch: ["#0b0b0d", "#f5e50a", "#ff3b3b"], dark: true },
  { id: "riso", name: "Riso", mood: "Print shop", swatch: ["#efeae0", "#16140f", "#ff4f1f"] },
] as const;

export const isDarkTheme = (t: string) => ["midnight", "future", "neon", "cyberpunk"].includes(t);

export type Theme = (typeof THEMES)[number]["id"];

export function isTheme(v: unknown): v is Theme {
  return THEMES.some((t) => t.id === v);
}

/** Switch with a short colour fade instead of a hard snap. */
export function applyTheme(theme: Theme, animate: boolean) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    root.classList.add("theme-anim");
    window.setTimeout(() => root.classList.remove("theme-anim"), 520);
  }
  root.dataset.theme = theme;
}
