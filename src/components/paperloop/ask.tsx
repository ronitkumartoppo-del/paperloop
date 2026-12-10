import { CHANNELS, type ChannelId } from "@/lib/carousel/rulebook";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy } from "lucide-react";
import { copyText, field, quietBtn } from "@/components/paperloop/ui";
import { SendTo, useConnections } from "@/components/paperloop/connections";
import { label, postsToText, reportToText } from "@/components/paperloop/outputs-text";
import { briefsFor, runJob, type Calls, type VariationResult } from "@/components/paperloop/pipeline";
import { KeywordCard } from "@/components/paperloop/keyword-card";
import { OUTPUT_HOME, type WorkspaceId } from "@/lib/carousel/workspaces";
import { deckToPlain } from "@/lib/carousel/compose";
import { FlowEditor } from "@/components/paperloop/flow-editor";
import { ImagesPanel } from "@/components/paperloop/images-panel";
import { webNews } from "@/lib/carousel/media.functions";
import { pickForPlatform, type Candidate } from "@/lib/carousel/keywords";
import { buildBriefs, cleanBrief, HANDRAW_CREDIT, type PostBrief } from "@/lib/carousel/brief";
import type { SeoReport } from "@/lib/carousel/seo";
import { TEMPLATES, templateFor } from "@/lib/carousel/templates";
import type { PublicConnection } from "@/lib/connect/vault.server";
import { fetchArticle } from "@/lib/carousel/article.functions";
import { ALL_POSTS, ALL_VIDEO, BUILT_IN_RECIPES, costHint, guessOptions, planFromOptions } from "@/lib/carousel/brain";
import { analyzeVideo, planRequest, summarizeVideo, transformContent, writePosts } from "@/lib/carousel/brain.functions";
import { runGemini } from "@/lib/carousel/gemini.functions";
import { fetchCoverage } from "@/lib/carousel/news.functions";
import { authPayload, hasAnyKey, useDesk } from "@/lib/carousel/store";
import {
  LANGUAGES,
  MAX_SOURCES,
  PLATFORMS,
  STYLES,
  TONES,
  wantsNews,
  type Article,
  type Options,
  type Plan,
  type Platform,
  type Posts,
  type Recipe,
  type VideoReport,
} from "@/lib/carousel/types";

type Step = { label: string; state: "run" | "ok" | "skip" | "err"; detail?: string; at?: number };
type Result = { plan: Plan; reports: VideoReport[]; variations: VariationResult[]; briefs: PostBrief[] };

const select = `${field} py-2 font-mono text-sm`;

export function AskTab({ activeModel, ws }: { activeModel: string; ws?: WorkspaceId }) {
  const desk = useDesk();
  const plan = useServerFn(planRequest);
  const video = useServerFn(summarizeVideo);
  const study = useServerFn(analyzeVideo);
  const read = useServerFn(fetchArticle);
  const find = useServerFn(fetchCoverage);
  const posts = useServerFn(writePosts);
  const news = useServerFn(webNews);
  const transform = useServerFn(transformContent);
  const [pauseMsg, setPauseMsg] = useState<string | null>(null);
  const pauseResolve = useRef<((go: boolean) => void) | null>(null);
  const [stoppedAt, setStoppedAt] = useState<string | undefined>(undefined);
  const carousel = useServerFn(runGemini);

  const [text, setText] = useState(() => desk.draftTopic || "");
  useEffect(() => {
    if (desk.draftTopic) desk.patch({ draftTopic: "" });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [busy, setBusy] = useState(false);
  const [filling, setFilling] = useState(false);
  const [steps, setSteps] = useState<Step[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [kwCands, setKwCands] = useState<Candidate[] | null>(null);
  const [briefEdits, setBriefEdits] = useState<PostBrief[] | null>(null);
  const [briefText, setBriefText] = useState("");
  const [briefErr, setBriefErr] = useState("");
  const [recipeName, setRecipeName] = useState("");
  const [activeRecipe, setActiveRecipe] = useState("");
  const apiKey = hasAnyKey(desk) ? "set" : "";
  const options = desk.options;
  const preview = planFromOptions(text, options);
  const cost = costHint(preview);
  const autoBriefs = kwCands
    ? buildBriefs(preview, (p, v) => pickForPlatform(kwCands, p, v), options.variations)
    : briefsFor(preview);
  const briefs = briefEdits ?? autoBriefs;
  const auth = authPayload(desk, activeModel);

  function setOptions(patch: Partial<Options>) {
    desk.patch({ options: { ...options, ...patch } });
    setActiveRecipe("");
  }
  function applyRecipe(r: Recipe) {
    desk.patch({ options: r.options });
    setActiveRecipe(r.id);
  }
  function push(step: Step) {
    setSteps((s) => [...s, { ...step, at: Date.now() }]);
  }
  function finish(state: Step["state"], detail?: string) {
    setSteps((s) => s.map((x, i) => (i === s.length - 1 ? { ...x, state, detail: detail ?? x.detail } : x)));
  }

  async function fillFromSentence() {
    if (!apiKey) {
      desk.patch({ options: guessOptions(text, options) });
      return;
    }
    setFilling(true);
    const r = await plan({ data: { ...auth, text, options } }).catch(() => null);
    setFilling(false);
    if (r?.ok) {
      desk.track(r.engine, false);
      const { topic: _t, niche: _n, youtubeUrls: _y, articleUrls: _a, understood: _u, ...opts } = r.plan;
      desk.patch({ options: opts });
    } else desk.patch({ options: guessOptions(text, options) });
    setActiveRecipe("");
  }

  async function run() {
    if (!apiKey) return;
    setBusy(true);
    setSteps([]);
    setResult(null);
    setStoppedAt(undefined);
    const thePlan = planFromOptions(text, options);
    try {
      const out = await runJob(thePlan, {
        calls: { study, video, read, find, posts, carousel, webNews: news, transform } as unknown as Calls,
        flow: desk.flow,
        pause: (message) =>
          new Promise<boolean>((resolve) => {
            pauseResolve.current = resolve;
            setPauseMsg(message);
          }),
        auth,
        baseBrief: desk.brief,
        track: desk.track,
        log: { push: (label, state) => push({ label, state }), finish },
        briefs: briefs,
        music: desk.music,
      });
      if (out.deck && out.brief) {
        desk.setBrief(out.brief);
        desk.setCurrent({ id: null, brief: out.brief, deck: out.deck, source: "gemini" });
      }
      setResult({ plan: thePlan, reports: out.reports, variations: out.variations, briefs: out.briefs });
      setStoppedAt(out.stoppedAt);
      desk.trackJob();
      // Save everything made to the work log, filed under its workspace (or the one we're in).
      const items: Parameters<typeof desk.addWork>[0] = [];
      for (const v of out.variations) {
        const tag = out.variations.length > 1 ? ` (v${v.n})` : "";
        for (const t of v.posts ? postsToText(v.posts) : []) {
          const kw = v.keywords[t.id];
          items.push({
            ws: ws ?? OUTPUT_HOME[t.id as keyof typeof OUTPUT_HOME] ?? "blog",
            kind: label(t.id),
            title: `${t.text.split("\n")[0].replace(/^#\s*|^TITLE:\s*|^HOOK:\s*/i, "").slice(0, 120)}${tag}`,
            body: t.text,
            keyword: kw?.primary,
            seo: v.seo.find((r) => r.platform === t.id)?.score,
          });
        }
        if (v.deck) {
          items.push({
            ws: ws ?? "instagram",
            kind: "Instagram carousel",
            title: `${v.deck.slides[0]?.title ?? thePlan.topic}${tag}`,
            body: `${deckToPlain(v.deck)}\n\nCAPTION:\n${v.deck.caption}\n${v.deck.hashtags.join(" ")}`,
            keyword: v.keywords.carousel?.primary,
            seo: v.seo.find((r) => r.platform === "carousel")?.score,
          });
        }
      }
      for (const r of out.reports) items.push({ ws: ws ?? "youtube", kind: "Video breakdown", title: r.title, body: reportToText(r) });
      if (items.length) desk.addWork(items);
    } catch (e) {
      finish("err", e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  const recipes = [...desk.recipes, ...BUILT_IN_RECIPES];

  const done = !busy && steps.length > 0;
  const t0 = steps[0]?.at ?? 0;
  const ready = !!apiKey && text.trim().length >= 4 && options.outputs.length > 0;

  return (
    <div className="flex flex-col gap-8">
      <header className="grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
        <div>
          <p className="label">Job ticket</p>
          <h1 className="mt-2 font-display text-[3.25rem] italic leading-[0.9] tracking-tight md:text-7xl">
            What are we
            <br />
            printing today?
          </h1>
        </div>
        <p className="max-w-xs border-l-2 border-cobalt pl-3 text-sm text-muted md:mb-2">
          Set the plates, feed in a topic or a link, press print. The AI only spends tokens on the writing.
        </p>
      </header>

      {!apiKey ? (
        <p className="rounded-lg border border-ink border-l-4 bg-mustard px-4 py-3 font-mono text-[0.8125rem] text-on-mustard">
          No ink yet: paste a Gemini, Groq or NVIDIA key on the Brief tab (all three have free keys), then come back.
        </p>
      ) : null}

      <section aria-labelledby="recipes-label">
        <p id="recipes-label" className="label">
          Recipes
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {recipes.map((r) => {
            const on = activeRecipe === r.id;
            return (
              <span key={r.id} className="inline-flex items-stretch">
                <button
                  type="button"
                  title={r.note}
                  aria-pressed={on}
                  onClick={() => applyRecipe(r)}
                  className={`min-h-10 rounded-md border px-3 font-mono text-[0.75rem] uppercase tracking-[0.06em] transition-[transform,background-color] duration-150 active:translate-y-px ${on ? "border-ink bg-ink text-bg" : "border-line bg-surface text-ink hover:border-ink"} ${!r.builtIn ? "rounded-r-none" : ""}`}
                >
                  {on ? <span aria-hidden="true" className="mr-2 inline-block size-1.5 -translate-y-px rounded-full bg-cobalt" /> : null}
                  {r.name}
                </button>
                {!r.builtIn ? (
                  <button
                    type="button"
                    aria-label={`Delete recipe ${r.name}`}
                    className="rounded-r-md border border-l-0 border-line bg-surface px-2 font-mono text-xs text-muted hover:border-ink hover:text-ink"
                    onClick={() => desk.deleteRecipe(r.id)}
                  >
                    ×
                  </button>
                ) : null}
              </span>
            );
          })}
        </div>
      </section>

      <section aria-label="Topic and links" className="flex flex-col gap-2">
        <label htmlFor="ask-topic" className="label">
          Feed · topic and any links
        </label>
        <textarea
          id="ask-topic"
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, 2000))}
          rows={3}
          aria-label="Topic and links"
          placeholder="best budget air fryers 2026  —  or paste a YouTube / article link"
          className={`${field} font-display text-2xl italic leading-snug placeholder:text-xl`}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button type="button" className={`${quietBtn} min-h-9`} disabled={filling || text.trim().length < 4} onClick={fillFromSentence}>
            {filling ? "Reading…" : "Set plates from my sentence"}
          </button>
          <span className="font-mono text-[0.6875rem] tabular-nums text-muted">{text.length} / 2000</span>
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-2">
        <KeywordCard
          seed={preview.topic === "Untitled" ? "" : preview.topic}
          affiliate={options.affiliate}
          outputs={options.outputs}
          cands={kwCands}
          setCands={(c) => {
            setKwCands(c);
            setBriefEdits(null);
          }}
          auth={auth}
          hasKey={!!apiKey}
          track={desk.track}
        />
        <Arrow />
        <Node title="Sources" n={1} hint="Where the facts come from">
          <Pick label="Find sources" value={options.sources} onChange={(v) => setOptions({ sources: v as Options["sources"] })}
            items={[["auto", "Auto (links, or news if none)"], ["news", "Always search news"], ["none", "None (cheapest)"]]} />
          <div className="grid grid-cols-2 gap-3">
            <Pick label="Articles" value={String(options.articles)} onChange={(v) => setOptions({ articles: Number(v) })}
              items={[0, 1, 2, 3, 4, 5, 6].map((n) => [String(n), n === 0 ? "0 (skip)" : String(n)])} />
            <Pick label="Days back" value={String(options.daysBack)} onChange={(v) => setOptions({ daysBack: Number(v) })}
              items={[["1", "1 day"], ["3", "3 days"], ["7", "7 days"], ["30", "30 days"]]} />
          </div>
        </Node>
        <Arrow />
        <Node title="Fact check" n={2} hint="How strict the facts are">
          <Segmented
            label="Mode"
            value={options.factCheck}
            onChange={(v) => setOptions({ factCheck: v as Options["factCheck"] })}
            items={[["strict", "Strict"], ["normal", "Normal"], ["off", "Off"]]}
          />
          <p className="text-sm text-muted">
            {options.factCheck === "strict"
              ? "Only facts two or more sources agree on."
              : options.factCheck === "normal"
                ? "One-source facts are labelled “reported by…”."
                : "No comparison. Cheaper; fine for evergreen tips."}
          </p>
        </Node>
        <Arrow />
        <Node title="Write" n={3} hint="The voice">
          <div className="grid grid-cols-2 gap-3">
            <Pick label="Tone" value={options.tone} onChange={(v) => setOptions({ tone: v })} items={TONES.map((t) => [t, t])} />
            <Pick label="Channel rules" value={options.channel ?? "none"} onChange={(v) => setOptions({ channel: v as ChannelId })} items={CHANNELS.map((c) => [c.id, c.name])} />
            <Pick label="Style" value={options.style} onChange={(v) => setOptions({ style: v })} items={STYLES.map((t) => [t, t])} />
            <Pick label="Language" value={options.language} onChange={(v) => setOptions({ language: v })} items={LANGUAGES.map((t) => [t, t])} />
            <Pick label="Length" value={options.length} onChange={(v) => setOptions({ length: v as Options["length"] })}
              items={[["short", "Short"], ["medium", "Medium"], ["long", "Long"]]} />
          </div>
          <Toggle label="Affiliate post" note="adds a disclosure everywhere" checked={options.affiliate} onChange={(v) => setOptions({ affiliate: v })} />
        </Node>
        <Arrow />
        <Node title="Outputs" n={4} hint={`${options.outputs.length} selected · pick a template for each`}>
          <Pick
            label="Versions of each"
            value={String(options.variations)}
            onChange={(v) => setOptions({ variations: Number(v) })}
            items={[["1", "1 version"], ["2", "2 versions (different keywords)"], ["3", "3 versions (different keywords)"]]}
          />
          <div className="flex gap-2">
            <button type="button" className={`${quietBtn} min-h-8 flex-1 text-[0.6875rem]`} onClick={() => setOptions({ outputs: [...new Set([...options.outputs, ...ALL_POSTS])] })}>
              All posts
            </button>
            <button type="button" className={`${quietBtn} min-h-8 flex-1 text-[0.6875rem]`} onClick={() => setOptions({ outputs: [...new Set([...options.outputs, ...ALL_VIDEO])] })}>
              All video
            </button>
            <button type="button" className={`${quietBtn} min-h-8 flex-1 text-[0.6875rem]`} onClick={() => setOptions({ outputs: [] })}>
              None
            </button>
          </div>
          {(["post", "video"] as const).map((group) => (
            <fieldset key={group} className="flex flex-col gap-1.5">
              <legend className="label mb-1.5">{group === "post" ? "Posts" : "Video"}</legend>
              {PLATFORMS.filter((p) => p.group === group).map((p) => {
                const on = options.outputs.includes(p.id);
                const list = TEMPLATES[p.id];
                return (
                  <div key={p.id} className="flex flex-col gap-1">
                    <label className="flex cursor-pointer items-center gap-2.5 text-sm">
                      <input
                        type="checkbox"
                        className="size-4"
                        checked={on}
                        onChange={(e) =>
                          setOptions({
                            outputs: e.target.checked ? [...options.outputs, p.id] : options.outputs.filter((x: Platform) => x !== p.id),
                          })
                        }
                      />
                      {p.label}
                    </label>
                    {on && list.length > 1 ? (
                      <select
                        aria-label={`${p.label} template`}
                        className="ml-6 rounded-md border border-line bg-bg px-2 py-1 font-mono text-[0.75rem] text-ink hover:border-ink"
                        value={templateFor(p.id, options.templates[p.id]).id}
                        onChange={(e) => setOptions({ templates: { ...options.templates, [p.id]: e.target.value } })}
                      >
                        {list.map((t, i) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                            {i === 0 ? " (default)" : ""}
                          </option>
                        ))}
                      </select>
                    ) : null}
                  </div>
                );
              })}
            </fieldset>
          ))}
        </Node>
        <Arrow />
        <FlowEditor />
      </div>

      <section aria-label="Run" className="flex flex-col gap-4">
        <dl className="grid grid-cols-3 divide-x divide-line rounded-lg border border-ink bg-surface font-mono">
          <Meter label="AI calls" value={String(cost.calls)} />
          <Meter label="Cost" value={cost.level} alert={cost.level === "high"} />
          <Meter label="Links" value={`${preview.youtubeUrls.length + preview.articleUrls.length}`} />
        </dl>
        {options.outputs.includes("breakdown") && preview.youtubeUrls.length === 0 ? (
          <p className="font-mono text-[0.75rem] text-clay">The breakdown report needs a YouTube link in the feed.</p>
        ) : null}

        <details
          className="rounded-lg border border-line bg-surface px-4 py-3"
          onToggle={(e) => {
            if ((e.target as HTMLDetailsElement).open) setBriefText(JSON.stringify(briefs, null, 2));
          }}
        >
          <summary className="font-mono text-[0.75rem] uppercase tracking-[0.08em]">
            JSON briefs · {briefs.length} post{briefs.length === 1 ? "" : "s"} {briefEdits ? "· edited" : ""}
          </summary>
          <p className="mt-2 text-sm text-muted">
            What each post will target: keywords, angle, template and the image prompt (layout, colour, size). Edit and
            apply, or copy an image prompt into your image tool.
          </p>
          <textarea
            className={`${field} mt-2 h-72 font-mono text-[0.75rem] leading-relaxed`}
            spellCheck={false}
            value={briefText}
            onChange={(e) => setBriefText(e.target.value)}
            aria-label="JSON briefs"
          />
          {briefErr ? <p className="mt-1 font-mono text-[0.75rem] text-clay">{briefErr}</p> : null}
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              className={`${quietBtn} min-h-9`}
              onClick={() => {
                try {
                  const parsed = JSON.parse(briefText) as unknown[];
                  if (!Array.isArray(parsed)) throw new Error("Expected a list of briefs.");
                  setBriefEdits(autoBriefs.map((b) => cleanBrief(parsed.find((x) => (x as { id?: string })?.id === b.id), b)));
                  setBriefErr("");
                } catch (err) {
                  setBriefErr(`Not valid JSON: ${err instanceof Error ? err.message : "check commas and quotes"}`);
                }
              }}
            >
              Apply edits
            </button>
            <button type="button" className={`${quietBtn} min-h-9`} onClick={() => (setBriefEdits(null), setBriefText(JSON.stringify(autoBriefs, null, 2)), setBriefErr(""))}>
              Reset
            </button>
            <button type="button" className={`${quietBtn} min-h-9`} onClick={() => void copyText(briefText)}>
              Copy JSON
            </button>
          </div>
          <p className="mt-2 text-[0.6875rem] text-muted">
            Image layouts and colours adapted from{" "}
            <a className="underline" href={HANDRAW_CREDIT.url} target="_blank" rel="noreferrer">
              handraw-style by {HANDRAW_CREDIT.author}
            </a>{" "}
            (MIT).
          </p>
        </details>

        <button
          type="button"
          className="press-key"
          data-busy={busy}
          disabled={busy || !ready}
          onClick={run}
          aria-label={busy ? "Printing" : "Print"}
        >
          <span className="key-word">{busy ? "Printing…" : "Print"}</span>
          <span className="flex items-center gap-3 font-mono text-[0.6875rem] uppercase tracking-[0.14em]">
            {busy ? "Job running" : ready ? `${options.outputs.length} output${options.outputs.length === 1 ? "" : "s"}` : "Feed a topic"}
            <span className="key-led" aria-hidden="true" />
          </span>
        </button>

        <div className="flex flex-wrap gap-2">
          <input className={`${field} min-w-0 flex-1 py-2 font-mono text-sm`} placeholder="Name these plates…" aria-label="Recipe name" value={recipeName} maxLength={40} onChange={(e) => setRecipeName(e.target.value)} />
          <button
            type="button"
            className={quietBtn}
            disabled={!recipeName.trim()}
            onClick={() => {
              desk.saveRecipe(recipeName);
              setRecipeName("");
            }}
          >
            Save recipe
          </button>
        </div>
      </section>

      {steps.length ? (
        <section aria-label="Print log">
          <div className="slot" aria-hidden="true" />
          <ol className="tape flex flex-col gap-3" data-done={done} aria-live="polite">
            <li className="flex justify-between border-b border-dashed border-line pb-2 text-[0.6875rem] uppercase tracking-[0.14em] text-muted">
              <span>Paperloop · print log</span>
              <span>{new Date(t0).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
            </li>
            {steps.map((s, i) => (
              <li key={i} className="tape-line grid grid-cols-[3.25rem_1.25rem_1fr] gap-1">
                <span className="tabular-nums text-muted">+{(((s.at ?? t0) - t0) / 1000).toFixed(1)}s</span>
                <span aria-hidden="true" className={s.state === "err" ? "text-clay" : s.state === "run" ? "animate-pulse" : ""}>
                  {{ run: "›", ok: "✓", skip: "–", err: "!" }[s.state]}
                </span>
                <span>
                  <span className={s.state === "err" ? "text-clay" : ""}>{s.label}</span>
                  {s.detail ? <span className="block text-muted">{s.detail}</span> : null}
                </span>
              </li>
            ))}
            {pauseMsg ? (
              <li className="tape-line flex flex-wrap items-center gap-2 border-t border-dashed border-line pt-2">
                <span className="flex-1">‖ {pauseMsg}</span>
                <button
                  type="button"
                  className="rounded-md border-2 border-ink bg-cobalt px-3 py-1 font-mono text-[0.75rem] uppercase"
                  onClick={() => {
                    pauseResolve.current?.(true);
                    setPauseMsg(null);
                  }}
                >
                  Continue
                </button>
                <button
                  type="button"
                  className="rounded-md border border-ink px-3 py-1 font-mono text-[0.75rem] uppercase"
                  onClick={() => {
                    pauseResolve.current?.(false);
                    setPauseMsg(null);
                  }}
                >
                  Stop
                </button>
              </li>
            ) : null}
            {done ? (
              <li className="tape-line border-t border-dashed border-line pt-2 text-center text-[0.6875rem] uppercase tracking-[0.2em] text-muted">
                {stoppedAt ? "Stopped by the flow" : steps.some((s) => s.state === "err") ? "Printed with notes" : "Job complete"} · {((Date.now() - t0) / 1000).toFixed(1)}s
              </li>
            ) : null}
          </ol>
        </section>
      ) : null}

      {result?.reports.map((r, i) => <ReportView key={i} report={r} />)}
      {result?.variations.map((v) => (
        <section key={v.n} className="flex flex-col gap-3" aria-label={`Version ${v.n}`}>
          {result.variations.length > 1 ? (
            <div className="reveal flex items-baseline justify-between gap-3 border-b-2 border-ink pb-2">
              <h2 className="font-display text-4xl italic leading-none">Version {v.n}</h2>
              <p className="label">{v.angle}</p>
            </div>
          ) : null}
          {v.seo.length ? <SeoCards reports={v.seo} /> : null}
          {v.posts ? <PostCards posts={v.posts} /> : null}
          <ImagesPanel briefs={result.briefs.filter((b) => b.variation === v.n)} />
          {v.deck && v.brief ? (
            <button
              type="button"
              className={`${quietBtn} reveal`}
              onClick={() => {
                desk.setBrief(v.brief!);
                desk.setCurrent({ id: null, brief: v.brief!, deck: v.deck!, source: "gemini" });
                desk.setTab("slides");
              }}
            >
              Open {result.variations.length > 1 ? `version ${v.n} ` : ""}carousel →
            </button>
          ) : null}
        </section>
      ))}
    </div>
  );
}

function Node({ title, n, hint, children }: { title: string; n: number; hint?: string; children: ReactNode }) {
  return (
    <section className="sheet regmark flex flex-col gap-4 rounded-lg border border-ink/80 bg-surface p-5" aria-label={`Step ${n}: ${title}`}>
      <div className="flex items-baseline gap-3 pr-8">
        <span className="font-mono text-[0.6875rem] tabular-nums text-muted">{String(n).padStart(2, "0")}</span>
        <h2 className="font-display text-3xl italic leading-none">{title}</h2>
      </div>
      {hint ? <p className="label -mt-2">{hint}</p> : null}
      {children}
    </section>
  );
}

function Arrow() {
  return (
    <span aria-hidden="true" className="-my-2 h-5 w-px justify-self-center bg-ink sm:hidden" />
  );
}

function Meter({ label, value, alert }: { label: string; value: string; alert?: boolean }) {
  return (
    <div className="px-4 py-3">
      <dt className="text-[0.625rem] uppercase tracking-[0.14em] text-muted">{label}</dt>
      <dd className={`mt-1 text-2xl capitalize tabular-nums ${alert ? "text-clay" : ""}`}>{value}</dd>
    </div>
  );
}

function Pick({ label, value, items, onChange }: { label: string; value: string; items: (readonly [string, string])[]; onChange: (v: string) => void }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className="label">{label}</span>
      <select className={select} value={value} onChange={(e) => onChange(e.target.value)}>
        {items.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}

function Segmented({ label, value, items, onChange }: { label: string; value: string; items: [string, string][]; onChange: (v: string) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-3 rounded-lg border border-ink bg-bg p-1">
      {items.map(([v, l]) => {
        const on = v === value;
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(v)}
            className={`min-h-10 rounded-md font-mono text-[0.75rem] uppercase tracking-[0.08em] transition-colors duration-150 ${on ? "bg-ink text-bg" : "text-ink hover:bg-surface"}`}
          >
            {l}
          </button>
        );
      })}
    </div>
  );
}

function Toggle({ label, note, checked, onChange }: { label: string; note: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex items-center justify-between gap-3 rounded-lg border border-line bg-bg px-3 py-2.5 text-left hover:border-ink"
    >
      <span>
        <span className="block text-sm">{label}</span>
        <span className="label normal-case tracking-normal">{note}</span>
      </span>
      <span aria-hidden="true" className={`relative h-6 w-11 shrink-0 rounded-full border border-ink transition-colors duration-200 ${checked ? "bg-cobalt" : "bg-surface"}`}>
        <span className={`absolute top-0.5 size-[18px] rounded-full bg-ink transition-[left] duration-200 ease-[var(--ease-press)] ${checked ? "left-[22px]" : "left-0.5"}`} />
      </span>
    </button>
  );
}

// --- Results -----------------------------------------------------------------

function CopyBox({ title, text, connections }: { title: string; text: string; connections: PublicConnection[] }) {
  const [done, setDone] = useState(false);
  return (
    <section className="reveal rounded-lg border border-ink/80 bg-surface p-5">
      <div className="flex items-center justify-between gap-2 border-b border-dashed border-line pb-3">
        <h2 className="font-display text-2xl italic leading-none">{title}</h2>
        <button type="button" className={`${quietBtn} min-h-9`} onClick={async () => setDone(await copyText(text))}>
          {done ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
          {done ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="mt-4 max-h-96 overflow-auto whitespace-pre-wrap font-sans text-[0.9375rem] leading-relaxed text-ink">{text}</pre>
      <SendTo text={text} connections={connections} />
    </section>
  );
}


function PostCards({ posts }: { posts: Posts }) {
  const items = postsToText(posts);
  const { list } = useConnections();
  return (
    <div className="flex flex-col gap-3">
      {posts.checkBefore ? (
        <p className="reveal rounded-lg border border-ink border-l-4 bg-mustard px-4 py-3 text-sm text-on-mustard">
          <span className="label mr-2 text-on-mustard">Check before posting</span>
          {posts.checkBefore}
        </p>
      ) : null}
      {items.map((item) => (
        <CopyBox key={item.id} title={label(item.id)} text={item.text} connections={item.postable ? list : []} />
      ))}
    </div>
  );
}

function ReportView({ report: r }: { report: VideoReport }) {
  const [done, setDone] = useState(false);
  return (
    <section className="reveal flex flex-col gap-5 rounded-lg border border-ink bg-surface p-5 md:p-7">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="label">Video breakdown</p>
          <h2 className="mt-1 font-display text-4xl italic leading-[0.95] tracking-tight">{r.title}</h2>
          <p className="mt-2 font-mono text-[0.75rem] text-muted">{[r.channel, r.format].filter(Boolean).join(" · ")}</p>
        </div>
        <button type="button" className={`${quietBtn} min-h-9 shrink-0`} onClick={async () => setDone(await copyText(reportToText(r)))}>
          {done ? "Copied" : "Copy report"}
        </button>
      </div>

      <div className="rounded-lg border-2 border-ink bg-bg p-4">
        <p className="label flex flex-wrap gap-x-3"><span className="text-ink">Hook</span><span className="tabular-nums">{r.hook.seconds}</span><span>{r.hook.type}</span></p>
        <p className="mt-2 font-display text-2xl italic leading-snug">“{r.hook.text}”</p>
        {r.hook.why ? <p className="mt-1 text-sm text-muted">Why it works: {r.hook.why}</p> : null}
      </div>

      {r.structure.length ? (
        <div>
          <p className="label">Structure</p>
          <ol className="mt-2 flex flex-col gap-1 text-sm">
            {r.structure.map((s, i) => (
              <li key={i} className="grid grid-cols-[6.5rem_1fr] gap-3 border-b border-dashed border-line py-2 last:border-0">
                <span className="font-mono text-[0.8125rem] tabular-nums text-muted">{s.time}</span>
                <span>
                  <span className="font-medium">{s.section}</span> — {s.purpose}
                </span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}

      <dl className="grid gap-2 text-sm sm:grid-cols-3">
        {[["Tone", r.tone], ["Style", r.style], ["Pacing", r.pacing]].map(([k, v]) => (
          <div key={k} className="rounded-lg border border-line bg-bg p-3">
            <dt className="label">{k}</dt>
            <dd className="mt-1 text-muted">{v || "—"}</dd>
          </div>
        ))}
      </dl>

      {r.keywords.length ? (
        <div>
          <p className="label">Keywords · approximate counts</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {r.keywords.map((k) => (
              <span key={k.word} className="rounded-md border border-ink/70 bg-bg px-2.5 py-1 font-mono text-[0.8125rem]">
                {k.word} <span className="tabular-nums text-muted">×{k.count}</span>
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {[
        ["Calls to action", r.ctas],
        ["Techniques", r.techniques],
        ["Worth reusing · in your own words", r.copyThis],
        ["Weak spots", r.avoid],
      ].map(([title, xs]) =>
        (xs as string[]).length ? (
          <div key={title as string}>
            <p className="label">{title as string}</p>
            <ul className="mt-2 list-disc pl-5 text-sm marker:text-cobalt">
              {(xs as string[]).map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
        ) : null,
      )}
    </section>
  );
}

function SeoCards({ reports }: { reports: SeoReport[] }) {
  return (
    <section className="reveal rounded-lg border border-ink/80 bg-surface p-5" aria-label="SEO check">
      <p className="label">SEO check</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {reports.map((r) => (
          <details key={r.platform} className="rounded-lg border border-line bg-bg p-3">
            <summary className="flex cursor-pointer items-baseline justify-between gap-2">
              <span className="text-sm">
                {label(r.platform)} <span className="font-mono text-[0.75rem] text-muted">“{r.keyword}”</span>
              </span>
              <span className={`font-mono text-xl tabular-nums ${r.score >= 70 ? "" : "text-clay"}`}>{r.score}</span>
            </summary>
            <ul className="mt-2 flex flex-col gap-1 font-mono text-[0.75rem]">
              {r.checks.map((c) => (
                <li key={c.label} className={c.ok ? "" : "text-clay"}>
                  {c.ok ? "✓" : "✗"} {c.label}
                  {c.detail ? <span className="text-muted"> · {c.detail}</span> : null}
                </li>
              ))}
            </ul>
          </details>
        ))}
      </div>
    </section>
  );
}
