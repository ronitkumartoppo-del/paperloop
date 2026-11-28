export type Palette = {
  id: string;
  name: string;
  bg: string;
  ink: string;
  muted: string;
  accent: string;
  onAccent: string;
  highlight: string;
  onHighlight: string;
};

export const PALETTES: Palette[] = [
  {
    id: "ivory",
    name: "Ivory",
    bg: "#f3efe6",
    ink: "#1a1814",
    muted: "#5e584f",
    accent: "#2347d6",
    onAccent: "#f4f6ff",
    highlight: "#ffe7a3",
    onHighlight: "#1a1814",
  },
  {
    id: "night",
    name: "Night",
    bg: "#14161c",
    ink: "#f6f1e8",
    muted: "#c4baae",
    accent: "#ffe7a3",
    onAccent: "#1a1814",
    highlight: "#2347d6",
    onHighlight: "#f4f6ff",
  },
  {
    id: "clay",
    name: "Clay",
    bg: "#f7f1ea",
    ink: "#2a1612",
    muted: "#7a5348",
    accent: "#9d3b28",
    onAccent: "#fff7f3",
    highlight: "#ffe7a3",
    onHighlight: "#2a1612",
  },
];

export function paletteById(id: string): Palette {
  return PALETTES.find((p) => p.id === id) ?? PALETTES[0];
}
