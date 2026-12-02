// Draw the final post image in the browser: an AI background (or a flat colour) + the headline in real type.
import { COLOR_HEX, lightBackground, type ImagePrompt } from "@/lib/carousel/brief";
import { ensureSlideFonts } from "@/lib/carousel/draw";

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load the image."));
    img.src = src;
  });
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const w of text.split(/\s+/)) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > max && line) {
      out.push(line);
      line = w;
    } else line = t;
  }
  if (line) out.push(line);
  return out;
}

/** Returns a PNG data URL at the exact platform size. */
export async function composeImage(img: ImagePrompt, background?: string, opts: { handle?: string } = {}): Promise<string> {
  await ensureSlideFonts();
  const { width: W, height: H } = img.size;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not draw the image.");
  const hex = COLOR_HEX[img.color_theme] ?? "#16140f";

  if (background) {
    const bg = await loadImage(background);
    const scale = Math.max(W / bg.width, H / bg.height); // cover
    const w = bg.width * scale;
    const h = bg.height * scale;
    ctx.drawImage(bg, (W - w) / 2, (H - h) / 2, w, h);
  } else {
    return drawPoster(ctx, img, W, H, hex, opts);
  }

  // Photo background: headline panel in the top third, like the brief asks for.
  const pad = Math.round(W * 0.07);
  const headline = img.text_on_image[0] ?? "";
  const sub = img.text_on_image[1] ?? "";
  let size = Math.round(W * 0.085);
  ctx.font = `italic 600 ${size}px Fraunces, Georgia, serif`;
  let lines = wrap(ctx, headline, W - pad * 4);
  while (lines.length > 4 && size > 28) {
    size -= 4;
    ctx.font = `italic 600 ${size}px Fraunces, Georgia, serif`;
    lines = wrap(ctx, headline, W - pad * 4);
  }
  const subSize = Math.round(size * 0.42);
  const panelH = lines.length * size * 1.1 + (sub ? subSize * 2 : 0) + pad * 1.4;
  ctx.fillStyle = "rgba(248,245,238,0.94)";
  ctx.fillRect(pad, pad, W - pad * 2, panelH);
  ctx.fillStyle = hex;
  ctx.fillRect(pad, pad, Math.max(8, W * 0.012), panelH);
  ctx.fillStyle = "#16140f";
  ctx.textBaseline = "top";
  ctx.font = `italic 600 ${size}px Fraunces, Georgia, serif`;
  lines.forEach((l, i) => ctx.fillText(l, pad * 2, pad + pad * 0.6 + i * size * 1.1));
  if (sub) {
    ctx.font = `500 ${subSize}px Outfit, sans-serif`;
    ctx.globalAlpha = 0.8;
    ctx.fillText(sub, pad * 2, pad + pad * 0.6 + lines.length * size * 1.1 + subSize * 0.5);
    ctx.globalAlpha = 1;
  }
  return canvas.toDataURL("image/png");
}

export function downloadDataUrl(dataUrl: string, filename: string) {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function shade(hex: string, amt: number): string {
  const n = parseInt(hex.replace("#", ""), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v + amt * 255)));
  return `rgb(${c((n >> 16) & 255)}, ${c((n >> 8) & 255)}, ${c(n & 255)})`;
}

/** Free design without an AI picture: a typographic poster in the brief's colour. */
function drawPoster(ctx: CanvasRenderingContext2D, img: ImagePrompt, W: number, H: number, hex: string, opts: { handle?: string }): string {
  const light = lightBackground(hex);
  const ink = light ? "#16140f" : "#f8f5ee";
  const soft = light ? "rgba(22,20,15,0.65)" : "rgba(248,245,238,0.78)";
  const minSide = Math.min(W, H);
  const pad = Math.round(minSide * 0.08);
  const wide = W / H > 1.3;

  // Paper-flat background with two soft shapes for depth.
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = shade(hex, light ? -0.06 : 0.07);
  ctx.beginPath();
  ctx.arc(W * 0.92, H * (wide ? 0.1 : 0.12), minSide * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = shade(hex, light ? -0.12 : 0.13);
  ctx.beginPath();
  ctx.arc(W * 0.92, H * (wide ? 0.1 : 0.12), minSide * 0.2, 0, Math.PI * 2);
  ctx.fill();

  // Top label.
  const labelSize = Math.round(minSide * 0.03);
  ctx.fillStyle = soft;
  ctx.textBaseline = "top";
  ctx.font = `600 ${labelSize}px Outfit, sans-serif`;
  const label = (img.purpose.includes("Pinterest") ? "SAVE FOR LATER" : img.purpose.includes("thumbnail") ? "WATCH" : "GUIDE").split("").join(" ");
  ctx.fillText(label, pad, pad);
  ctx.fillRect(pad, pad + labelSize * 1.7, minSide * 0.12, Math.max(3, minSide * 0.006));

  // Headline: as big as fits, centred in the middle band.
  const headline = img.text_on_image[0] ?? "";
  const sub = img.text_on_image[1] ?? "";
  const maxW = W - pad * 2 - (wide ? W * 0.25 : 0);
  let size = Math.round(minSide * (wide ? 0.16 : 0.13));
  let lines: string[] = [];
  for (; size > 24; size -= 4) {
    ctx.font = `italic 600 ${size}px Fraunces, Georgia, serif`;
    lines = wrap(ctx, headline, maxW);
    if (lines.length <= (wide ? 3 : 4) && lines.length * size * 1.05 < H * 0.5) break;
  }
  const subSize = Math.round(Math.max(18, size * 0.34));
  const blockH = lines.length * size * 1.05 + (sub ? subSize * 2.2 : 0);
  let y = Math.max(pad * 2.6, (H - blockH) / 2 - H * 0.03);
  ctx.fillStyle = ink;
  ctx.font = `italic 600 ${size}px Fraunces, Georgia, serif`;
  for (const l of lines) {
    ctx.fillText(l, pad, y);
    y += size * 1.05;
  }
  if (sub) {
    ctx.fillStyle = soft;
    ctx.font = `500 ${subSize}px Outfit, sans-serif`;
    ctx.fillText(wrap(ctx, sub, maxW)[0] ?? sub, pad, y + subSize * 0.7);
  }

  // Footer: rule, handle, call to action.
  const footSize = Math.round(minSide * 0.03);
  const fy = H - pad - footSize;
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = ink;
  ctx.fillRect(pad, fy - footSize * 1.2, W - pad * 2, Math.max(2, minSide * 0.003));
  ctx.globalAlpha = 1;
  ctx.font = `500 ${footSize}px Outfit, sans-serif`;
  ctx.fillStyle = soft;
  if (opts.handle?.trim()) ctx.fillText(`@${opts.handle.trim().replace(/^@/, "")}`, pad, fy);
  const cta = img.purpose.includes("Pinterest")
    ? "Save this pin →"
    : img.purpose.includes("carousel")
      ? "Swipe →"
      : img.purpose.includes("Shorts")
        ? "Watch →"
        : "";
  if (cta) {
    ctx.textAlign = "right";
    ctx.fillText(cta, W - pad, fy);
    ctx.textAlign = "left";
  }
  return ctx.canvas.toDataURL("image/png");
}
