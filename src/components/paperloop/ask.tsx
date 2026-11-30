import { useState, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy } from "lucide-react";
import { copyText, field, quietBtn } from "@/components/paperloop/ui";
import { SendTo, useConnections } from "@/components/paperloop/connections";
import type { PublicConnection } from "@/lib/connect/vault.server";
import { fetchArticle } from "@/lib/carousel/article.functions";
import { BUILT_IN_RECIPES, costHint, guessOptions, planFromOptions } from "@/lib/carousel/brain";
import { analyzeVideo, planRequest, summarizeVideo, writePosts } from "@/lib/carousel/brain.functions";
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
type Result = { plan: Plan; posts: Posts | null; reports: VideoReport[] };

const select = `${field} py-2 font-mono text-sm`;

export function AskTab({ activeModel }: { activeModel: string }) {
  const desk = useDesk();
  const plan = useServerFn(planRequest);
  const video = useServerFn(summarizeVideo);
  const study = useServerFn(analyzeVideo);
  const read = useServerFn(fetchArticle);
  const find = useServerFn(fetchCoverage);
  const posts = useServerFn(writePosts);
  const carousel = useServerFn(runGemini);

  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [filling, setFilling] = useState(false);
  const [steps, setSteps] = useState<Step[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [recipeName, setRecipeName] = useState("");
  const [activeRecipe, setActiveRecipe] = useState("");
  const apiKey = hasAnyKey(desk) ? "set" : "";
  const options = desk.options;
  const preview = planFromOptions(text, options);
  const cost = costHint(preview);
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
    const thePlan = planFromOptions(text, options);
    const wantsBreakdown = thePlan.outputs.includes("breakdown");
    const wantsWriting = thePlan.outputs.some((o) => o !== "breakdown");
    try {
      // 1. Video breakdowns
      const reports: VideoReport[] = [];
      if (wantsBreakdown) {
        if (thePlan.youtubeUrls.length === 0) push({ label: "Breakdown report needs a YouTube link in the box", state: "skip" });
        for (const url of thePlan.youtubeUrls) {
          push({ label: "Breaking down the video", state: "run" });
          const r = await study({ data: { ...auth, url } });
          if (r.ok) {
            reports.push(r.report);
            desk.track(r.engine, Boolean(r.note));
            finish("ok", r.report.title);
          } else finish("err", r.error);
        }
      }

      // 2. Sources (only when something will be written)
      const sources: Article[] = [];
      if (wantsWriting && thePlan.sources !== "none") {
        for (const url of thePlan.youtubeUrls) {
          push({ label: "Watching the YouTube video", state: "run" });
          const r = await video({ data: { ...auth, url } });
          if (r.ok) {
            sources.push(r.article);
            desk.track(r.engine, Boolean(r.note));
            finish("ok", r.article.title);
          } else finish("err", r.error);
        }
        for (const url of thePlan.articleUrls) {
          push({ label: "Reading the article", state: "run" });
          const r = await read({ data: { url } });
          if (r.ok) {
            sources.push(r.article);
            finish("ok", `${r.article.site}: ${r.article.title}`);
          } else finish("err", r.error);
        }
        if (wantsNews(thePlan)) {
          push({ label: `Searching news from the last ${thePlan.daysBack} day(s)`, state: "run" });
          const r = await find({ data: { topic: thePlan.topic, limit: thePlan.articles, days: thePlan.daysBack } });
          if (r.ok) {
            sources.push(...r.articles);
            finish("ok", `${r.articles.length} articles: ${r.articles.map((a) => a.site).join(", ")}`);
          } else finish("err", `${r.error} Carrying on without news.`);
        }
      }
      const used = sources.slice(0, MAX_SOURCES);
      if (wantsWriting && used.length === 0) push({ label: "No sources: general guidance, no news claims", state: "skip" });

      // 3. Carousel
      if (thePlan.outputs.includes("carousel")) {
        push({ label: "Writing the carousel", state: "run" });
        const brief = {
          ...desk.brief,
          topic: thePlan.topic,
          voice: `${thePlan.tone}, ${thePlan.style.toLowerCase()}, ${thePlan.length}. Write in ${thePlan.language}.${thePlan.affiliate ? " Include an affiliate disclosure in the caption." : ""}`,
          format: thePlan.style === "News" ? ("news" as const) : thePlan.style === "Listicle" ? ("list" as const) : thePlan.style === "Myth vs fact" ? ("myth" as const) : thePlan.style === "Story" ? ("story" as const) : ("breakdown" as const),
          sources: used,
          factCheck: thePlan.factCheck,
        };
        const r = await carousel({ data: { ...auth, mode: "compose", research: false, brief, memory: [] } });
        if (r.ok && r.kind === "deck") {
          desk.track(r.engine, Boolean(r.note));
          desk.setBrief(brief);
          desk.setCurrent({ id: null, brief, deck: r.deck, source: "gemini" });
          finish("ok", `${r.deck.slides.length} slides${r.deck.facts?.length ? `, ${r.deck.facts.length} facts checked` : ""} · ${r.note ?? `written by ${r.engine === "groq" ? "Groq" : "Gemini"}.`}`);
        } else finish("err", r.ok ? "No carousel came back." : r.error);
      }

      // 4. Posts and scripts
      let written: Posts | null = null;
      if (thePlan.outputs.some((o) => o !== "carousel" && o !== "breakdown")) {
        push({ label: "Writing posts and scripts", state: "run" });
        const r = await posts({ data: { ...auth, plan: thePlan, sources: used } });
        if (r.ok) {
          written = r.posts;
          desk.track(r.engine, Boolean(r.note));
          finish("ok", r.note ?? (r.engine ? `Written by ${r.engine === "groq" ? "Groq" : "Gemini"}.` : undefined));
        } else finish("err", r.error);
      }
      setResult({ plan: thePlan, posts: written, reports });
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
          No ink yet: paste a Gemini or Groq key on the Brief tab (both have free keys), then come back.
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
            <Pick label="Style" value={options.style} onChange={(v) => setOptions({ style: v })} items={STYLES.map((t) => [t, t])} />
            <Pick label="Language" value={options.language} onChange={(v) => setOptions({ language: v })} items={LANGUAGES.map((t) => [t, t])} />
            <Pick label="Length" value={options.length} onChange={(v) => setOptions({ length: v as Options["length"] })}
              items={[["short", "Short"], ["medium", "Medium"], ["long", "Long"]]} />
          </div>
          <Toggle label="Affiliate post" note="adds a disclosure everywhere" checked={options.affiliate} onChange={(v) => setOptions({ affiliate: v })} />
        </Node>
        <Arrow />
        <Node title="Outputs" n={4} hint={`${options.outputs.length} selected`}>
          {(["post", "video"] as const).map((group) => (
            <fieldset key={group} className="flex flex-col gap-1.5">
              <legend className="label mb-1.5">{group === "post" ? "Posts" : "Video"}</legend>
              {PLATFORMS.filter((p) => p.group === group).map((p) => (
                <label key={p.id} className="flex cursor-pointer items-center gap-2.5 text-sm">
                  <input
                    type="checkbox"
                    className="size-4"
                    checked={options.outputs.includes(p.id)}
                    onChange={(e) =>
                      setOptions({
                        outputs: e.target.checked ? [...options.outputs, p.id] : options.outputs.filter((x: Platform) => x !== p.id),
                      })
                    }
                  />
                  {p.label}
                </label>
              ))}
            </fieldset>
          ))}
        </Node>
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
          <input className={`${field} min-w-0 flex-1 py-2 font-mono text-sm`} placeholder="Name these plates…" value={recipeName} maxLength={40} onChange={(e) => setRecipeName(e.target.value)} />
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
            {done ? (
              <li className="tape-line border-t border-dashed border-line pt-2 text-center text-[0.6875rem] uppercase tracking-[0.2em] text-muted">
                {steps.some((s) => s.state === "err") ? "Printed with notes" : "Job complete"} · {((Date.now() - t0) / 1000).toFixed(1)}s
              </li>
            ) : null}
          </ol>
        </section>
      ) : null}

      {result?.reports.map((r, i) => <ReportView key={i} report={r} />)}
      {result?.posts ? <PostCards posts={result.posts} /> : null}
      {result && result.plan.outputs.includes("carousel") ? (
        <button type="button" className={`${quietBtn} reveal`} onClick={() => desk.setTab("slides")}>
          Open the carousel →
        </button>
      ) : null}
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

const label = (id: string) => PLATFORMS.find((p) => p.id === id)?.label ?? id;

function postsToText(posts: Posts): { id: string; text: string; postable: boolean }[] {
  const out: { id: string; text: string; postable: boolean }[] = [];
  if (posts.pinterest) {
    const p = posts.pinterest;
    out.push({ id: "pinterest", postable: true, text: `${p.title}\n\n${p.description}\n\nAlt text: ${p.altText}\nKeywords: ${p.keywords.join(", ")}` });
  }
  if (posts.thread) out.push({ id: "thread", postable: true, text: posts.thread.tweets.map((t, i) => `${i + 1}/ ${t}`).join("\n\n") });
  if (posts.reddit) {
    const r = posts.reddit;
    out.push({ id: "reddit", postable: true, text: `${r.title}\n\n${r.body}\n\nSubreddits to consider: ${r.subreddits.map((x) => `r/${x}`).join(", ")}` });
  }
  if (posts.blog) {
    const b = posts.blog;
    out.push({ id: "blog", postable: true, text: `# ${b.title}\nSlug: ${b.slug}\nMeta: ${b.metaDescription}\n\n${b.markdown}` });
  }
  if (posts.youtube) {
    const y = posts.youtube;
    out.push({ id: "youtube", postable: false, text: `${y.title}\n\n${y.description}\n\nTags: ${y.tags.join(", ")}` });
  }
  if (posts.ytScript) {
    const y = posts.ytScript;
    out.push({
      id: "ytScript",
      postable: false,
      text: [
        `TITLE: ${y.title}`,
        `THUMBNAIL TEXT: ${y.thumbnailText}`,
        "",
        `HOOK (0:00–0:15)\n${y.hook}`,
        ...y.sections.map((s, i) => `\n${i + 1}. ${s.heading.toUpperCase()}\n${s.script}${s.visuals ? `\n[Visuals: ${s.visuals}]` : ""}`),
        `\nCALL TO ACTION\n${y.cta}`,
      ].join("\n"),
    });
  }
  if (posts.shortScript) {
    const s = posts.shortScript;
    out.push({
      id: "shortScript",
      postable: false,
      text: [`HOOK: ${s.hook}`, "", ...s.beats.map((b) => `[${b.time}] ${b.line}${b.onScreen ? `\n   On screen: ${b.onScreen}` : ""}`), "", `CTA: ${s.cta}`, "", `CAPTION:\n${s.caption}`].join("\n"),
    });
  }
  if (posts.adScript) {
    const a = posts.adScript;
    out.push({
      id: "adScript",
      postable: false,
      text: [
        "HOOKS TO TEST:",
        ...a.hookVariants.map((h, i) => `${i + 1}. ${h}`),
        "",
        ...a.beats.map((b) => `[${b.time}] ${b.line}${b.visual ? `\n   Visual: ${b.visual}` : ""}`),
        "",
        `CTA: ${a.cta}`,
        a.disclosure ? `DISCLOSURE: ${a.disclosure}` : "",
      ].join("\n"),
    });
  }
  return out;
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

function reportToText(r: VideoReport): string {
  const list = (title: string, xs: string[]) => (xs.length ? `\n${title}\n${xs.map((x) => `- ${x}`).join("\n")}` : "");
  return [
    `VIDEO BREAKDOWN: ${r.title}${r.channel ? ` (${r.channel})` : ""}`,
    r.format ? `Format: ${r.format}` : "",
    `\nHOOK ${r.hook.seconds}\n"${r.hook.text}"\nType: ${r.hook.type}\nWhy it works: ${r.hook.why}`,
    r.structure.length ? `\nSTRUCTURE\n${r.structure.map((s) => `[${s.time}] ${s.section}: ${s.purpose}`).join("\n")}` : "",
    `\nTone: ${r.tone}\nStyle: ${r.style}\nPacing: ${r.pacing}`,
    r.keywords.length ? `\nKEYWORDS\n${r.keywords.map((k) => `${k.word} × ${k.count}`).join("\n")}` : "",
    list("CALLS TO ACTION", r.ctas),
    list("TECHNIQUES", r.techniques),
    list("WORTH REUSING (in your own words)", r.copyThis),
    list("WEAK SPOTS", r.avoid),
  ]
    .filter(Boolean)
    .join("\n");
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
