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
export async function composeImage(img: ImagePrompt, background?: string): Promise<string> {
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
    ctx.fillStyle = hex;
    ctx.fillRect(0, 0, W, H);
  }

  // Headline panel in the top third, like the brief asks for.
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
  const onPhoto = Boolean(background);
  const panelFill = onPhoto ? "rgba(248,245,238,0.94)" : "transparent";
  const ink = onPhoto || lightBackground(hex) ? "#16140f" : "#f8f5ee";
  if (onPhoto) {
    ctx.fillStyle = panelFill;
    ctx.fillRect(pad, pad, W - pad * 2, panelH);
    ctx.fillStyle = hex;
    ctx.fillRect(pad, pad, Math.max(8, W * 0.012), panelH);
  }
  ctx.fillStyle = ink;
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
