import { useEffect, useRef } from "react";
import { drawSlide, ensureSlideFonts, SLIDE_H, SLIDE_W } from "@/lib/carousel/draw";
import { paletteById } from "@/lib/carousel/palettes";
import type { Slide } from "@/lib/carousel/types";

export function SlideCanvas({
  slide,
  index,
  total,
  handle,
  paletteId,
}: {
  slide: Slide;
  index: number;
  total: number;
  handle: string;
  paletteId: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let cancel = false;
    const palette = paletteById(paletteId);
    (async () => {
      await ensureSlideFonts();
      if (cancel) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      canvas.width = SLIDE_W;
      canvas.height = SLIDE_H;
      drawSlide(ctx, slide, index, total, handle, palette);
    })();
    return () => {
      cancel = true;
    };
  }, [slide, index, total, handle, paletteId]);

  return (
    <canvas
      ref={ref}
      width={SLIDE_W}
      height={SLIDE_H}
      aria-label={`Slide ${index + 1} of ${total}: ${slide.title}`}
      className="h-auto w-full rounded-2xl border border-line bg-surface"
    />
  );
}
