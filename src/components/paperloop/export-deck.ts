import JSZip from "jszip";
import { drawSlide, ensureSlideFonts, SLIDE_H, SLIDE_W } from "@/lib/carousel/draw";
import { paletteById } from "@/lib/carousel/palettes";
import { cleanHandle } from "@/lib/carousel/compose";
import type { Deck } from "@/lib/carousel/types";

async function renderPng(
  deck: Deck,
  index: number,
  handle: string,
  paletteId: string,
): Promise<Blob> {
  await ensureSlideFonts();
  const canvas = document.createElement("canvas");
  canvas.width = SLIDE_W;
  canvas.height = SLIDE_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not draw the slide.");
  drawSlide(ctx, deck.slides[index], index, deck.slides.length, handle, paletteById(paletteId));
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Could not export the slide.");
  return blob;
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function downloadSlide(deck: Deck, index: number, handle: string, paletteId: string) {
  const blob = await renderPng(deck, index, cleanHandle(handle), paletteId);
  saveBlob(blob, `paperloop-${String(index + 1).padStart(2, "0")}.png`);
}

export async function downloadPack(deck: Deck, handle: string, paletteId: string) {
  const clean = cleanHandle(handle);
  const zip = new JSZip();
  for (let i = 0; i < deck.slides.length; i++) {
    const blob = await renderPng(deck, i, clean, paletteId);
    zip.file(`${String(i + 1).padStart(2, "0")}.png`, blob);
  }
  zip.file("caption.txt", `${deck.caption}\n\n${deck.hashtags.join(" ")}\n`);
  zip.file("first-comment.txt", `${deck.firstComment}\n`);
  zip.file("dm.txt", `Keyword: ${deck.dmKeyword}\n\n${deck.dmMessage}\n`);
  zip.file(
    "read-me.txt",
    `${deck.postingNote}\n\nPaperloop does not log into Instagram. Post the PNGs in order, then paste the caption.\n`,
  );
  const out = await zip.generateAsync({ type: "blob" });
  saveBlob(out, "paperloop-carousel.zip");
}
