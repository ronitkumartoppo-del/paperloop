import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { field, quietBtn } from "@/components/paperloop/ui";
import { sharpenKeywords } from "@/lib/carousel/brain.functions";
import { liveResearch } from "@/lib/carousel/research.functions";
import { PAID_SOURCES, RESEARCH_SOURCES, type RedditQuestion, type SourceId } from "@/lib/carousel/research";
import { useDesk } from "@/lib/carousel/store";
import { copyText } from "./ui";
import { HANDOFF_SITES, parseResearchAnswer, researchPrompt, roomiest, todayUse } from "@/lib/files/handoff";
import { APP_IDS, APPS, chooseApp } from "@/lib/ai-apps/apps";
import { askAppFn } from "@/lib/ai-apps/apps.functions";
import {
  allintitleLink,
  addLive,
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
  const live = useServerFn(liveResearch);
  const desk = useDesk();
  const [sources, setSources] = useState<SourceId[]>(["google", "youtube", "reddit"]);
  const [depth, setDepth] = useState<"quick" | "deep">("quick");
  const [liveBusy, setLiveBusy] = useState(false);
  const [liveReport, setLiveReport] = useState<{ source: SourceId; found: number; error?: string }[]>([]);
  const [questions, setQuestions] = useState<RedditQuestion[]>([]);
  const [answer, setAnswer] = useState("");
  const [asked, setAsked] = useState("");
  const [trends, setTrends] = useState<string[]>([]);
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
  const askApp = useServerFn(askAppFn);
  const [autoBusy, setAutoBusy] = useState(false);

  function applyAnswer(text: string, from: string) {
    const r = parseResearchAnswer(text);
    const phrases = [...r.keywords, ...r.questions];
    if (!phrases.length) return setMsg("Couldn't find a list in that answer. Paste the whole reply, including the KEYWORDS: part.");
    const next = addLive(cands ?? expandKeywords(seed, { affiliate }), phrases, seed, affiliate);
    setCands(next);
    setTrends(r.trends);
    for (const q of r.questions.slice(0, 10)) desk.addIdea(`Answer: ${q}`);
    setMsg(`Added ${r.keywords.length} keywords and ${r.questions.length} questions from ${from} → ${next.length} keywords. Questions are also on the table as ideas.`);
    setAnswer("");
  }

  /** Your Research app answers by itself (official command-line tool on the laptop). */
  async function askAuto() {
    const app = chooseApp("research", desk.appRoutes, APP_IDS, todayUse(desk.handoffUse), desk.handoffLimit);
    if (!app) return setMsg("All your AI apps are used up for today.");
    setAutoBusy(true);
    setMsg(`Asking ${APPS[app].name}… (can take a minute or two)`);
    const r = await askApp({ data: { app, prompt: researchPrompt(seed, platforms.map((x) => PLATFORMS.find((q) => q.id === x)?.label ?? String(x))), label: "research" } }).catch(
      (e: unknown) => ({ ok: false as const, app, error: e instanceof Error ? e.message : "Failed." }),
    );
    setAutoBusy(false);
    if (!r.ok) return setMsg(`${r.error} You can still use the copy-and-paste buttons.`);
    desk.useHandoff(APPS[app].counter);
    applyAnswer(r.text, APPS[app].name);
  }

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
        <summary className="font-mono text-[0.75rem] uppercase tracking-[0.08em]">Live research (real searches)</summary>
        <div className="mt-3 flex flex-col gap-3 text-sm">
          <p className="text-muted">
            What people actually type into Google, YouTube and Amazon, plus real Reddit questions. Free, no key. Runs on your
            laptop; the cloud can't reach these sites.
          </p>
          <div className="flex flex-wrap gap-3">
            {RESEARCH_SOURCES.map((r) => (
              <label key={r.id} className="flex items-center gap-2" title={r.what}>
                <input
                  type="checkbox"
                  className="size-4"
                  checked={sources.includes(r.id)}
                  onChange={(e) => setSources(e.target.checked ? [...sources, r.id] : sources.filter((x) => x !== r.id))}
                />
                {r.name}
              </label>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select className={`${field} w-auto py-2 text-sm`} value={depth} onChange={(e) => setDepth(e.target.value as "quick" | "deep")} aria-label="Depth">
              <option value="quick">Quick (8 searches per source)</option>
              <option value="deep">Deep (+ a–z alphabet soup, ~34 per source)</option>
            </select>
            <button
              type="button"
              className={quietBtn}
              disabled={!ok || liveBusy || sources.length === 0}
              onClick={async () => {
                setLiveBusy(true);
                const r = await live({ data: { seed, sources, depth } }).catch((e: unknown) => ({ ok: false as const, error: e instanceof Error ? e.message : "Failed." }));
                setLiveBusy(false);
                if (!r.ok) return setMsg(r.error);
                setLiveReport(r.report);
                setQuestions(r.questions);
                const phrases = [...r.phrases.map((x) => x.phrase), ...r.questions.map((q) => q.title)];
                if (phrases.length) {
                  const next = addLive(cands ?? expandKeywords(seed, { affiliate }), phrases, seed, affiliate);
                  setCands(next);
                  setMsg(`Live research added ${phrases.length} real searches/questions → ${next.length} keywords.`);
                } else setMsg("Live research found nothing new (see why below).");
              }}
            >
              {liveBusy ? "Searching slowly…" : "Get live suggestions"}
            </button>
          </div>
          {liveReport.length ? (
            <ul className="flex flex-col gap-1 font-mono text-[0.75rem]">
              {liveReport.map((r) => (
                <li key={r.source} className={r.error ? "text-clay" : ""}>
                  {r.error ? "✗" : "✓"} {RESEARCH_SOURCES.find((x) => x.id === r.source)?.name}: {r.error ?? `${r.found} found`}
                </li>
              ))}
            </ul>
          ) : null}
          {questions.length ? (
            <div>
              <p className="label">Reddit questions (most discussed first)</p>
              <ul className="mt-2 flex flex-col gap-1.5">
                {questions.map((q) => (
                  <li key={q.url || q.title} className="flex items-center gap-2">
                    <a className="min-w-0 flex-1 truncate underline-offset-2 hover:underline" href={q.url} target="_blank" rel="noreferrer">
                      {q.title}
                    </a>
                    <span className="shrink-0 text-[0.75rem] text-muted">
                      r/{q.sub} · {q.comments}
                    </span>
                    <button type="button" className="shrink-0 text-[0.75rem] font-semibold text-cobalt" onClick={() => desk.addIdea(`Answer: ${q.title}`)}>
                      + Idea
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <p className="text-[0.75rem] text-muted">
            Paid tools with real volumes ({PAID_SOURCES.map((p) => p.name).join(", ")}) can be added as slots if you ever subscribe.
          </p>
        </div>
      </details>

      <details className="rounded-lg border border-line bg-bg px-3 py-2">
        <summary className="font-mono text-[0.75rem] uppercase tracking-[0.08em]">Ask your AI apps (no key)</summary>
        <div className="mt-3 flex flex-col gap-3 text-sm">
          <p className="text-muted">
            Use your ChatGPT, Grok or Gemini subscription: they search the web live. Paperloop copies a research question and opens the app; paste the
            answer back here.
          </p>
          <div className="flex flex-wrap gap-2">
            {HANDOFF_SITES.map((site) => {
              const used = todayUse(desk.handoffUse)[site.id];
              const best = roomiest(desk.handoffUse, desk.handoffLimit) === site.id;
              return (
                <button
                  key={site.id}
                  type="button"
                  className={`${quietBtn} ${best ? "ring-2 ring-cobalt" : ""}`}
                  disabled={!ok || used >= desk.handoffLimit}
                  title={best ? "Most room left today" : undefined}
                  onClick={async () => {
                    await copyText(researchPrompt(seed, platforms.map((x) => PLATFORMS.find((q) => q.id === x)?.label ?? String(x))));
                    desk.useHandoff(site.id);
                    window.open(site.url, "_blank", "noopener");
                    setAsked(site.name);
                  }}
                >
                  Ask {site.name} · {used}/{desk.handoffLimit}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2 rounded-md border border-line bg-surface p-2">
            <button type="button" className={quietBtn} disabled={!ok || autoBusy} onClick={() => void askAuto()} title="Runs your Research app's command-line tool on the laptop and reads the answer itself">
              {autoBusy ? "Asking…" : `Ask automatically (${APPS[desk.appRoutes.research].name})`}
            </button>
            <span className="text-[0.75rem] text-muted">Laptop: uses your subscription through its official command-line tool. Set it up on the Connect tab.</span>
          </div>
          {asked ? <p className="text-[0.75rem]">Question copied. In {asked}: paste (Ctrl+V), send, then copy the whole answer and paste it below.</p> : null}
          <textarea className={`${field} min-h-28 text-sm`} value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Paste the AI's answer here" aria-label="Pasted AI answer" />
          <button
            type="button"
            className={`${quietBtn} self-start`}
            disabled={!answer.trim()}
            onClick={() => applyAnswer(answer, asked || "your AI")}
          >
            Use this answer
          </button>
          {trends.length ? (
            <div>
              <p className="label">Trends right now (check the sources)</p>
              <ul className="mt-1 list-disc pl-5 text-[0.8125rem]">
                {trends.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </details>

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
