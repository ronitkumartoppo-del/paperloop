import type { Palette } from "@/lib/carousel/palettes";
import type { Slide } from "@/lib/carousel/types";

export const SLIDE_W = 1080;
export const SLIDE_H = 1350;

type Layout = {
  lines: string[];
  size: number;
  gap: number;
};

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let line = "";
  const pushLong = (word: string) => {
    let chunk = "";
    for (const ch of word) {
      const next = chunk + ch;
      if (ctx.measureText(next).width > maxWidth && chunk) {
        lines.push(chunk);
        chunk = ch;
      } else chunk = next;
    }
    line = chunk;
  };
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      line = test;
      continue;
    }
    if (line) lines.push(line);
    if (ctx.measureText(word).width > maxWidth) pushLong(word);
    else line = word;
  }
  if (line) lines.push(line);
  return lines;
}

function fit(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
  sizes: number[],
  font: (size: number) => string,
  gapRatio: number,
): Layout {
  let chosen: Layout = { lines: [text], size: sizes[sizes.length - 1], gap: sizes[sizes.length - 1] * gapRatio };
  for (const size of sizes) {
    ctx.font = font(size);
    const lines = wrap(ctx, text, maxWidth);
    if (lines.length <= maxLines) {
      return { lines, size, gap: size * gapRatio };
    }
    chosen = { lines, size, gap: size * gapRatio };
  }
  ctx.font = font(chosen.size);
  const lines = chosen.lines.slice(0, maxLines);
  if (chosen.lines.length > maxLines && lines.length > 0) {
    let last = lines[lines.length - 1];
    while (last.length > 0 && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
    lines[lines.length - 1] = `${last.trimEnd()}…`;
  }
  return { lines, size: chosen.size, gap: chosen.gap };
}

function drawLines(
  ctx: CanvasRenderingContext2D,
  layout: Layout,
  x: number,
  y: number,
  color: string,
  font: (size: number) => string,
): number {
  ctx.fillStyle = color;
  ctx.font = font(layout.size);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  layout.lines.forEach((line, i) => {
    ctx.fillText(line, x, y + i * layout.gap);
  });
  return y + layout.lines.length * layout.gap;
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export async function ensureSlideFonts() {
  if (typeof document === "undefined" || !document.fonts) return;
  await Promise.all([
    document.fonts.load("560 80px Fraunces"),
    document.fonts.load("italic 560 80px Fraunces"),
    document.fonts.load("500 32px Outfit"),
    document.fonts.ready,
  ]);
}

const display = (size: number, italic = true) =>
  `${italic ? "italic " : ""}560 ${size}px Fraunces, Georgia, serif`;
const sans = (size: number, weight = 500) => `${weight} ${size}px Outfit, ui-sans-serif, sans-serif`;

export function drawSlide(
  ctx: CanvasRenderingContext2D,
  slide: Slide,
  index: number,
  total: number,
  handle: string,
  palette: Palette,
) {
  const close = slide.role === "close";
  const bg = close ? palette.accent : palette.bg;
  const ink = close ? palette.onAccent : palette.ink;
  const muted = close ? palette.onAccent : palette.muted;
  const x = 88;
  const maxW = SLIDE_W - x - 72;

  ctx.clearRect(0, 0, SLIDE_W, SLIDE_H);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, SLIDE_W, SLIDE_H);
  ctx.fillStyle = close ? palette.highlight : palette.accent;
  ctx.fillRect(0, 0, 18, SLIDE_H);

  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.fillStyle = close ? palette.highlight : palette.accent;
  ctx.font = sans(26, 600);
  ctx.fillText(slide.kicker.toUpperCase(), x, 128);

  ctx.fillStyle = palette.highlight;
  ctx.fillRect(x, 176, 84, 12);

  const titleSizes = slide.role === "cover" ? [100, 84, 72, 60, 52] : close ? [92, 76, 64, 54] : [68, 58, 50, 44];
  const title = fit(ctx, slide.title, maxW, slide.role === "cover" ? 6 : 4, titleSizes, (s) => display(s), 1.08);
  let y = drawLines(ctx, title, x, 220, ink, (s) => display(s));

  if (slide.body) {
    y += slide.role === "cover" ? 36 : 28;
    const body = fit(ctx, slide.body, maxW, close ? 6 : 5, [36, 32, 28], (s) => sans(s, 400), 1.35);
    ctx.globalAlpha = close ? 0.92 : 1;
    drawLines(ctx, body, x, y, muted, (s) => sans(s, 400));
    ctx.globalAlpha = 1;
  }

  const footY = SLIDE_H - 148;
  ctx.strokeStyle = close ? palette.onAccent : palette.ink;
  ctx.globalAlpha = 0.2;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, footY);
  ctx.lineTo(SLIDE_W - 72, footY);
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.fillStyle = ink;
  ctx.font = display(40);
  ctx.textAlign = "left";
  ctx.fillText(pad(index + 1), x, footY + 28);
  const numW = ctx.measureText(pad(index + 1)).width;
  ctx.font = sans(28, 500);
  ctx.globalAlpha = 0.7;
  ctx.fillText(`/  ${pad(total)}`, x + numW + 16, footY + 40);
  ctx.globalAlpha = 1;

  const name = handle ? `@${handle}` : "faceless";
  ctx.font = sans(28, 500);
  ctx.textAlign = "right";
  ctx.fillText(name, SLIDE_W - 72, footY + 40);
  ctx.textAlign = "left";
}
