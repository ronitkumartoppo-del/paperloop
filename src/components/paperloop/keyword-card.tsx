import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { field, quietBtn } from "@/components/paperloop/ui";
import { sharpenKeywords } from "@/lib/carousel/brain.functions";
import {
  allintitleLink,
  applySharpen,
  expandKeywords,
  forumLinks,
  kgr,
  pickForPlatform,
  type Candidate,
} from "@/lib/carousel/keywords";
import { PLATFORMS, type Platform } from "@/lib/carousel/types";
import type { EngineId } from "@/lib/carousel/engines";

const label = (id: string) => PLATFORMS.find((p) => p.id === id)?.label ?? id;

/** Card 00: find, sharpen and inspect keywords for the topic. Without it, jobs still target keywords automatically. */
export function KeywordCard({
  seed,
  affiliate,
  outputs,
  cands,
  setCands,
  auth,
  hasKey,
  track,
}: {
  seed: string;
  affiliate: boolean;
  outputs: Platform[];
  cands: Candidate[] | null;
  setCands: (c: Candidate[] | null) => void;
  auth: Record<string, unknown>;
  hasKey: boolean;
  track: (engine: EngineId | undefined, switched: boolean) => void;
}) {
  const sharpen = useServerFn(sharpenKeywords);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [kgrPhrase, setKgrPhrase] = useState("");
  const [allintitle, setAllintitle] = useState("");
  const [volume, setVolume] = useState("");
  const platforms = outputs.filter((o) => o !== "breakdown");
  const picks = useMemo(() => (cands ? platforms.map((p) => [p, pickForPlatform(cands, p, 0)] as const) : []), [cands, platforms.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const ok = seed.trim().length >= 3;
  const kgrResult = kgr(Number(allintitle), Number(volume));
  const target = kgrPhrase || picks[0]?.[1].primary || seed;

  return (
    <section className="sheet regmark flex flex-col gap-4 rounded-lg border border-ink/80 bg-surface p-5 sm:col-span-2" aria-label="Step 0: Keywords">
      <div className="flex items-baseline gap-3 pr-8">
        <span className="font-mono text-[0.6875rem] tabular-nums text-muted">00</span>
        <h2 className="font-display text-3xl italic leading-none">Keywords</h2>
      </div>
      <p className="label -mt-2">Every angle from your research → the best keywords for each platform</p>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={quietBtn}
          disabled={!ok}
          onClick={() => {
            const c = expandKeywords(seed, { affiliate });
            setCands(c);
            setMsg(`${c.length} keyword ideas from every angle (free, offline).`);
          }}
        >
          Find keywords
        </button>
        <button
          type="button"
          className={quietBtn}
          disabled={!ok || !hasKey || busy}
          title="One AI call: drops unnatural phrases, adds realistic searches"
          onClick={async () => {
            setBusy(true);
            const base = cands ?? expandKeywords(seed, { affiliate });
            const r = await sharpen({ data: { ...auth, seed, phrases: base.slice(0, 80).map((c) => c.phrase) } }).catch((e: unknown) => ({
              ok: false as const,
              error: e instanceof Error ? e.message : "Failed.",
            }));
            setBusy(false);
            if (r.ok) {
              track(r.engine, Boolean(r.note));
              const next = applySharpen(base, r.keep, r.add, seed, affiliate);
              setCands(next);
              setMsg(`Sharpened: kept ${r.keep.length || base.length}, added ${r.add.length} → ${next.length} keywords.${r.note ? ` ${r.note}` : ""}`);
            } else setMsg(r.error);
          }}
        >
          {busy ? "Sharpening…" : "Sharpen with AI"}
        </button>
        {cands ? (
          <button type="button" className={`${quietBtn} border-line`} onClick={() => (setCands(null), setMsg(""))}>
            Clear
          </button>
        ) : null}
      </div>
      <p className="text-sm text-muted">
        {msg ||
          "Skip this and Paperloop still targets keywords from your topic automatically. Live Google / YouTube / Pinterest suggestions come with the laptop's research browser."}
      </p>

      {picks.length ? (
        <div className="flex flex-col divide-y divide-dashed divide-line rounded-lg border border-line bg-bg">
          {picks.map(([p, k]) => (
            <div key={p} className="grid gap-1 p-3 sm:grid-cols-[9rem_1fr]">
              <p className="label pt-1">{label(p)}</p>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-md border-2 border-ink bg-surface px-2 py-0.5 font-mono text-[0.8125rem] font-semibold">{k.primary}</span>
                {k.secondary.slice(0, 5).map((s) => (
                  <span key={s} className="rounded-md border border-line bg-surface px-2 py-0.5 font-mono text-[0.75rem] text-muted">
                    {s}
                  </span>
                ))}
                {k.hashtags.map((h) => (
                  <span key={h} className="font-mono text-[0.75rem] text-ink">
                    {h}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {cands ? (
        <details className="rounded-lg border border-line bg-bg px-3 py-2">
          <summary className="font-mono text-[0.75rem] uppercase tracking-[0.08em]">All {cands.length} keywords</summary>
          <ul className="mt-2 max-h-64 overflow-auto font-mono text-[0.75rem]">
            {cands.map((c) => (
              <li key={c.phrase} className="grid grid-cols-[2.5rem_1fr_auto] gap-2 border-b border-dashed border-line py-1 last:border-0">
                <span className="tabular-nums text-muted">{c.score}</span>
                <button type="button" className="text-left hover:underline" onClick={() => setKgrPhrase(c.phrase)} title="Check this one">
                  {c.phrase}
                </button>
                <span className="text-muted">
                  {c.intent} · {c.type}
                </span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      <details className="rounded-lg border border-line bg-bg px-3 py-2">
        <summary className="font-mono text-[0.75rem] uppercase tracking-[0.08em]">Check competition (KGR + forums)</summary>
        <div className="mt-3 flex flex-col gap-3 text-sm">
          <p className="text-muted">
            Checking: <span className="font-mono text-ink">{target}</span> (click any keyword in the list to switch)
          </p>
          <div className="flex flex-wrap gap-2 font-mono text-[0.75rem]">
            <a className="underline" href={allintitleLink(target)} target="_blank" rel="noreferrer">
              allintitle count ↗
            </a>
            {forumLinks(target).map((l) => (
              <a key={l.label} className="underline" href={l.url} target="_blank" rel="noreferrer">
                {l.label} ↗
              </a>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1">
              <span className="label">allintitle results</span>
              <input className={`${field} py-2 font-mono text-sm`} inputMode="numeric" value={allintitle} onChange={(e) => setAllintitle(e.target.value.replace(/\D/g, ""))} />
            </label>
            <label className="flex flex-col gap-1">
              <span className="label">Monthly searches</span>
              <input className={`${field} py-2 font-mono text-sm`} inputMode="numeric" value={volume} onChange={(e) => setVolume(e.target.value.replace(/\D/g, ""))} />
            </label>
          </div>
          <p className="font-mono text-[0.8125rem]">
            KGR {kgrResult.ratio === null ? "—" : kgrResult.ratio.toFixed(2)} · {kgrResult.verdict}
          </p>
          <p className="text-[0.75rem] text-muted">
            Reddit or Quora in Google's top 3 for this phrase = no good blog post exists yet, an easy win.
          </p>
        </div>
      </details>
    </section>
  );
}
