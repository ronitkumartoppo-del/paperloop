import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { copyText, quietBtn } from "@/components/paperloop/ui";
import { composeImage, downloadDataUrl } from "@/components/paperloop/compose-image";
import { makeImage } from "@/lib/carousel/media.functions";
import { checkDownloads, saveImageFile } from "@/lib/files/inbox.functions";
import { HANDOFF_SITES, handoffPrompt, useToday, type SiteId } from "@/lib/files/handoff";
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
  const look = useServerFn(checkDownloads);
  const keep = useServerFn(saveImageFile);
  const [waiting, setWaiting] = useState<{ site: SiteId; since: number } | null>(null);
  const [saved, setSaved] = useState("");
  const timer = useRef<number | null>(null);

  async function useBackground(dataUrl: string, from: string) {
    try {
      const out = await composeImage(img, dataUrl);
      setSrc(out);
      desk.trackImage();
      const r = await keep({ data: { folder: label(brief.platform), name: img.filename, dataUrl: out } }).catch(() => null);
      setSaved(r?.ok ? `From ${from} · saved: ${r.file}` : `From ${from} · not saved to the laptop folder (use Download).`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not use that picture.");
    }
  }

  async function handOff(site: (typeof HANDOFF_SITES)[number]) {
    setErr("");
    setSaved("");
    await copyText(handoffPrompt(aiImagePrompt(img), img.size.width, img.size.height));
    desk.useHandoff(site.id);
    window.open(site.url, "_blank", "noopener");
    setWaiting({ site: site.id, since: Date.now() - 3000 });
  }

  useEffect(() => {
    if (!waiting) return;
    const started = Date.now();
    const tick = async () => {
      const r = await look({ data: { since: waiting.since } }).catch(() => null);
      if (r && !r.ok) {
        setErr(r.error);
        setWaiting(null);
        return;
      }
      if (r?.ok && r.found) {
        setWaiting(null);
        await useBackground(r.found.dataUrl, `${HANDOFF_SITES.find((x) => x.id === waiting.site)?.name} (${r.found.name})`);
        return;
      }
      if (Date.now() - started > 15 * 60 * 1000) {
        setWaiting(null);
        setErr("Stopped waiting after 15 minutes. Click the button again, or use “Pick file”.");
        return;
      }
      timer.current = window.setTimeout(tick, 2500);
    };
    timer.current = window.setTimeout(tick, 2500);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting]);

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
      <div className="flex flex-col gap-1.5 rounded-md bg-surface p-2">
        <p className="text-[0.75rem] font-semibold">Make it with your subscription (no key)</p>
        <div className="flex flex-wrap gap-2">
          {HANDOFF_SITES.map((site) => {
            const used = useToday(desk.handoffUse)[site.id];
            const full = used >= desk.handoffLimit;
            return (
              <button
                key={site.id}
                type="button"
                className={`${quietBtn} min-h-9 text-[0.6875rem]`}
                disabled={Boolean(busy) || full}
                onClick={() => void handOff(site)}
                title={full ? `Today's ${desk.handoffLimit} used in ${site.name}. Try another app or tomorrow.` : site.tip}
              >
                Make in {site.name} · {used}/{desk.handoffLimit}
              </button>
            );
          })}
          <label className={`${quietBtn} min-h-9 cursor-pointer text-[0.6875rem]`}>
            Pick file
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const r = new FileReader();
                r.onload = () => void useBackground(String(r.result), f.name);
                r.readAsDataURL(f);
                e.target.value = "";
              }}
            />
          </label>
        </div>
        {waiting ? (
          <p className="text-[0.75rem]" role="status">
            Prompt copied. In {HANDOFF_SITES.find((x) => x.id === waiting.site)?.name}: paste (Ctrl+V), send, download the picture. Watching your Downloads folder…{" "}
            <button type="button" className="underline" onClick={() => setWaiting(null)}>
              Stop
            </button>
          </p>
        ) : saved ? (
          <p className="break-all text-[0.75rem] text-muted">{saved}</p>
        ) : (
          <p className="text-[0.75rem] text-muted">Copies the prompt (no text in the picture, right shape) and opens the site. Paperloop picks up the download, crops it and adds your headline.</p>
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
