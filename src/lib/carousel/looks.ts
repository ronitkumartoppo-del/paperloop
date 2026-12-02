// Colour combos that sit on top of ANY theme (the theme keeps its fonts, shapes and surfaces).
// Each combo: accent + second colour (+ optional extra gradient stops). Tile colours and readable text
// colours are worked out here, so every combo stays legible. Pure + tested.

export type Combo = { id: string; name: string; mood: string; a: string; b: string; stops?: string[] };

export const COMBOS: Combo[] = [
  { id: "acid", name: "Acid", mood: "Cyberpunk acid yellow + hot pink", a: "#e6ff00", b: "#ff2e63" },
  { id: "toxic", name: "Toxic", mood: "Radioactive green", a: "#39ff14", b: "#00e5a0" },
  { id: "vaporwave", name: "Vaporwave", mood: "Pink, cyan, purple", a: "#ff71ce", b: "#b967ff", stops: ["#ff71ce", "#01cdfe", "#b967ff"] },
  { id: "aurora", name: "Aurora", mood: "Northern lights", a: "#00d9a5", b: "#8b5cf6", stops: ["#00f5a0", "#00d9f5", "#8b5cf6"] },
  { id: "sunset", name: "Sunset", mood: "Orange into magenta", a: "#ff512f", b: "#dd2476" },
  { id: "golden", name: "Golden hour", mood: "Soft gold and peach", a: "#f6b93b", b: "#fd8a65" },
  { id: "lemonade", name: "Lemonade", mood: "Sunny and bright", a: "#ffd23f", b: "#ff8c42" },
  { id: "coral", name: "Coral reef", mood: "Coral and apricot", a: "#ff6f61", b: "#ffb88c" },
  { id: "flamingo", name: "Flamingo", mood: "Pink and blush", a: "#ff5d8f", b: "#ffa69e" },
  { id: "bubblegum", name: "Bubblegum", mood: "Candy pink + lilac", a: "#ff77e9", b: "#a78bfa" },
  { id: "berry", name: "Berry", mood: "Raspberry and plum", a: "#c2185b", b: "#7b1fa2" },
  { id: "cherry", name: "Cherry cola", mood: "Deep red + rose", a: "#b3202a", b: "#e85d75" },
  { id: "rose", name: "Midnight rose", mood: "Crimson glow", a: "#e11d48", b: "#fb7185" },
  { id: "grape", name: "Grape soda", mood: "Violet fizz", a: "#6a00f4", b: "#db00b6" },
  { id: "royal", name: "Royal", mood: "Indigo into purple", a: "#4338ca", b: "#a855f7" },
  { id: "lavender", name: "Lavender", mood: "Calm lilac", a: "#8e7dff", b: "#c3aed6" },
  { id: "electric", name: "Electric", mood: "Blue into cyan", a: "#2563eb", b: "#06b6d4" },
  { id: "ocean", name: "Ocean", mood: "Deep sea blues", a: "#0077b6", b: "#48cae4" },
  { id: "ice", name: "Ice", mood: "Frosty cyan + periwinkle", a: "#67e8f9", b: "#a5b4fc" },
  { id: "cobaltorange", name: "Cobalt & orange", mood: "Bold opposites", a: "#0047ab", b: "#ff7f11" },
  { id: "mint", name: "Mint fresh", mood: "Teal into lime", a: "#00c9a7", b: "#92fe9d" },
  { id: "seaglass", name: "Sea glass", mood: "Teal and sand", a: "#2a9d8f", b: "#e9c46a" },
  { id: "forest", name: "Forest", mood: "Deep and soft greens", a: "#2d6a4f", b: "#95d5b2" },
  { id: "matcha", name: "Matcha", mood: "Earthy green tea", a: "#6a994e", b: "#d6e4a6" },
  { id: "terracotta", name: "Terracotta", mood: "Clay and amber", a: "#c8553d", b: "#f28f3b" },
  { id: "desert", name: "Desert", mood: "Sand and mustard", a: "#bc8a5f", b: "#e9c46a" },
  { id: "espresso", name: "Espresso", mood: "Coffee and cream", a: "#6f4e37", b: "#d4a373" },
  { id: "mono", name: "Monochrome", mood: "Ink and graphite", a: "#111827", b: "#6b7280" },
];

// --- colour maths ------------------------------------------------------------------

export function isHex(v: unknown): v is string {
  return typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
}

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Mix two hex colours; t = share of the second colour (0-1). */
export function mix(a: string, b: string, t: number): string {
  const x = rgb(a);
  const y = rgb(b);
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
}

function lum(hex: string): number {
  const c = rgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

export function contrast(a: string, b: string): number {
  const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

const DARK = "#111111";
const LIGHT = "#ffffff";

/** Black or white text, whichever reads best on ALL the given backgrounds (gradient stops). */
export function textOn(...bgs: string[]): string {
  const worst = (fg: string) => Math.min(...bgs.map((bg) => contrast(fg, bg)));
  return worst(DARK) >= worst(LIGHT) ? DARK : LIGHT;
}

export function stopsOf(p: Combo): string[] {
  return p.stops?.length ? p.stops : [p.a, p.b];
}

export function gradientCss(p: Combo, angle = 135): string {
  return `linear-gradient(${angle}deg, ${stopsOf(p).join(", ")})`;
}

export type Look = { palette: string; gradient: boolean; wash: boolean; customA: string; customB: string };

export function findPalette(look: Pick<Look, "palette" | "customA" | "customB">): Combo | null {
  if (look.palette === "custom" && isHex(look.customA) && isHex(look.customB)) {
    return { id: "custom", name: "My colours", mood: "Your own pick", a: look.customA, b: look.customB };
  }
  return COMBOS.find((p) => p.id === look.palette) ?? null;
}

/** CSS variables to set on <html>. Empty object = the theme's own colours. */
export function paletteVars(look: Look, dark = false): Record<string, string> {
  const p = findPalette(look);
  if (!p) return {};
  const stops = stopsOf(p);
  const yellow = mix(p.b, LIGHT, 0.55);
  const mint = mix(p.a, LIGHT, 0.7);
  const vars: Record<string, string> = {
    "--color-cobalt": p.a,
    "--color-on-cobalt": look.gradient ? textOn(...stops) : textOn(p.a),
    "--studio-blue": p.a,
    "--studio-violet": p.b,
    "--studio-yellow": yellow,
    "--studio-mint": mint,
    "--tile-blue-fg": textOn(p.a),
    "--tile-yellow-fg": textOn(yellow),
    "--tile-mint-fg": textOn(mint),
    "--press-shadow": `0 14px 30px -12px ${p.a}b3`,
  };
  // Small coloured text (links, labels) on light pages: darken pale accents until readable.
  if (!dark) {
    let ink = p.a;
    for (let i = 1; i <= 8 && contrast(ink, LIGHT) < 4.5; i++) ink = mix(p.a, "#000000", i * 0.1);
    vars["--cobalt-ink"] = ink;
  }
  if (look.gradient) vars["--accent-grad"] = gradientCss(p);
  if (look.wash) {
    vars["--page-art"] = [
      `radial-gradient(1100px 650px at 92% -8%, ${p.a}38 0%, transparent 60%)`,
      `radial-gradient(900px 620px at -8% 108%, ${(stops[stops.length - 1] ?? p.b)}33 0%, transparent 60%)`,
      stops.length > 2 ? `radial-gradient(700px 500px at 50% 50%, ${stops[1]}1f 0%, transparent 60%)` : "",
    ]
      .filter(Boolean)
      .join(", ");
  }
  return vars;
}

export const ALL_VARS = [
  "--color-cobalt",
  "--color-on-cobalt",
  "--studio-blue",
  "--studio-violet",
  "--studio-yellow",
  "--studio-mint",
  "--tile-blue-fg",
  "--tile-yellow-fg",
  "--tile-mint-fg",
  "--cobalt-ink",
  "--press-shadow",
  "--accent-grad",
  "--page-art",
];

/** Put the combo on the page (inline variables win over the theme's). */
export function applyLook(look: Look, dark = false) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  for (const k of ALL_VARS) root.style.removeProperty(k);
  const vars = paletteVars(look, dark);
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
  if (Object.keys(vars).length) root.dataset.palette = look.palette;
  else delete root.dataset.palette;
  if (look.gradient && vars["--accent-grad"]) root.dataset.grad = "on";
  else delete root.dataset.grad;
}

export function cleanLook(raw: Record<string, unknown>): Look {
  const palette = typeof raw.palette === "string" && (raw.palette === "custom" || COMBOS.some((p) => p.id === raw.palette)) ? raw.palette : "";
  return {
    palette,
    gradient: raw.gradient === true,
    wash: raw.wash === true,
    customA: isHex(raw.customA) ? raw.customA : "#ff5a36",
    customB: isHex(raw.customB) ? raw.customB : "#8b5cf6",
  };
}
