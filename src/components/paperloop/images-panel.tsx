import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { copyText, quietBtn } from "@/components/paperloop/ui";
import { composeImage, downloadDataUrl } from "@/components/paperloop/compose-image";
import { makeImage } from "@/lib/carousel/media.functions";
import { aiImagePrompt, type PostBrief } from "@/lib/carousel/brief";
import { useDesk } from "@/lib/carousel/store";
import { PLATFORMS } from "@/lib/carousel/types";

const label = (id: string) => PLATFORMS.find((p) => p.id === id)?.label ?? id;

/** One card per brief that has an image: AI picture (NVIDIA) or a free drawn design, both with the real headline. */
export function ImagesPanel({ briefs }: { briefs: PostBrief[] }) {
  const withImage = briefs.filter((b) => b.image);
  if (withImage.length === 0) return null;
  return (
    <section className="reveal rounded-lg border border-ink/80 bg-surface p-5" aria-label="Images">
      <p className="label">Images · exact platform sizes · headline drawn by Paperloop (always spelled right)</p>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        {withImage.map((b) => (
          <ImageCard key={b.id} brief={b} />
        ))}
      </div>
    </section>
  );
}

function ImageCard({ brief }: { brief: PostBrief }) {
  const desk = useDesk();
  const make = useServerFn(makeImage);
  const img = brief.image!;
  const [src, setSrc] = useState("");
  const [busy, setBusy] = useState<"" | "ai" | "draw">("");
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);
  const hasNim = desk.nimKey.trim().length >= 10;

  async function ai() {
    setBusy("ai");
    setErr("");
    const r = await make({ data: { nimKey: desk.nimKey, prompt: aiImagePrompt(img), width: img.size.width, height: img.size.height, seed: brief.variation * 7919 } }).catch(
      (e: unknown) => ({ ok: false as const, error: e instanceof Error ? e.message : "Failed." }),
    );
    if (r.ok) {
      desk.trackImage();
      try {
        setSrc(await composeImage(img, r.dataUrl));
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Could not draw the headline.");
      }
    } else setErr(`${r.error} You can still use "Draw design".`);
    setBusy("");
  }

  async function draw() {
    setBusy("draw");
    setErr("");
    try {
      setSrc(await composeImage(img, undefined, { handle: desk.brief.handle }));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not draw.");
    }
    setBusy("");
  }

  return (
    <article className="flex flex-col gap-2 rounded-lg border border-line bg-bg p-3">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm">
          {label(brief.platform)}
          {brief.of > 1 ? <span className="text-muted"> · v{brief.variation}</span> : null}
        </p>
        <p className="font-mono text-[0.6875rem] tabular-nums text-muted">
          {img.size.width}×{img.size.height}
        </p>
      </div>
      <p className="font-mono text-[0.6875rem] text-muted">
        {img.layout.id} {img.layout.name} · {img.color_theme}
      </p>
      <div
        className="grid place-items-center overflow-hidden rounded-md border border-dashed border-line bg-surface"
        style={{ aspectRatio: `${img.size.width} / ${img.size.height}`, maxHeight: 360 }}
      >
        {src ? (
          <img src={src} alt={img.alt_text} className="h-full w-full object-contain" />
        ) : (
          <span className="px-4 text-center font-mono text-[0.75rem] text-muted">{busy ? "Making…" : "No image yet"}</span>
        )}
      </div>
      {err ? <p className="font-mono text-[0.6875rem] text-clay">{err}</p> : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={`${quietBtn} min-h-9 text-[0.6875rem]`}
          disabled={!hasNim || Boolean(busy)}
          title={hasNim ? "FLUX on NVIDIA NIM" : "Add an NVIDIA key on the Brief tab"}
          onClick={ai}
        >
          {busy === "ai" ? "Making…" : "Make image (NVIDIA)"}
        </button>
        <button type="button" className={`${quietBtn} min-h-9 text-[0.6875rem]`} disabled={Boolean(busy)} onClick={draw}>
          Draw design (free)
        </button>
        {src ? (
          <button type="button" className={`${quietBtn} min-h-9 text-[0.6875rem]`} onClick={() => downloadDataUrl(src, img.filename)}>
            Download
          </button>
        ) : null}
        <button
          type="button"
          className={`${quietBtn} min-h-9 text-[0.6875rem]`}
          onClick={async () => setCopied(await copyText(img.prompt))}
          title="Paste into any image tool"
        >
          {copied ? "Copied" : "Copy prompt"}
        </button>
      </div>
      <p className="text-[0.75rem] text-muted">
        File: <span className="font-mono">{img.filename}</span> · Alt: {img.alt_text}
      </p>
    </article>
  );
}
