import { useState, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy } from "lucide-react";
import { copyText, field, primaryBtn, quietBtn } from "@/components/paperloop/ui";
import { SendTo, useConnections } from "@/components/paperloop/connections";
import type { PublicConnection } from "@/lib/connect/vault.server";
import { fetchArticle } from "@/lib/carousel/article.functions";
import { BUILT_IN_RECIPES, costHint, guessOptions, planFromOptions } from "@/lib/carousel/brain";
import { analyzeVideo, planRequest, summarizeVideo, writePosts } from "@/lib/carousel/brain.functions";
import { runGemini } from "@/lib/carousel/gemini.functions";
import { fetchCoverage } from "@/lib/carousel/news.functions";
import { useDesk } from "@/lib/carousel/store";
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

type Step = { label: string; state: "run" | "ok" | "skip" | "err"; detail?: string };
type Result = { plan: Plan; posts: Posts | null; reports: VideoReport[] };

const select = `${field} py-2`;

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
  const apiKey = desk.apiKey.trim();
  const options = desk.options;
  const preview = planFromOptions(text, options);
  const cost = costHint(preview);
  const auth = { apiKey, model: activeModel };

  function setOptions(patch: Partial<Options>) {
    desk.patch({ options: { ...options, ...patch } });
    setActiveRecipe("");
  }
  function applyRecipe(r: Recipe) {
    desk.patch({ options: r.options });
    setActiveRecipe(r.id);
  }
  function push(step: Step) {
    setSteps((s) => [...s, step]);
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
          desk.setBrief(brief);
          desk.setCurrent({ id: null, brief, deck: r.deck, source: "gemini" });
          finish("ok", `${r.deck.slides.length} slides${r.deck.facts?.length ? `, ${r.deck.facts.length} facts checked` : ""}. Open the Slides tab.`);
        } else finish("err", r.ok ? "No carousel came back." : r.error);
      }

      // 4. Posts and scripts
      let written: Posts | null = null;
      if (thePlan.outputs.some((o) => o !== "carousel" && o !== "breakdown")) {
        push({ label: "Writing posts and scripts", state: "run" });
        const r = await posts({ data: { ...auth, plan: thePlan, sources: used } });
        if (r.ok) {
          written = r.posts;
          finish("ok");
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

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display text-4xl italic leading-tight">What do you want to make?</h1>
        <p className="mt-2 max-w-xl text-muted">
          Pick a recipe or set the cards yourself. Type the topic and paste any links. You choose the steps, so the AI
          only spends tokens on writing.
        </p>
      </div>

      {!apiKey ? (
        <p className="rounded-2xl border border-line bg-mustard px-4 py-3 text-on-mustard">
          This needs a Gemini key. Paste it on the Brief tab (free from Google AI Studio), then come back.
        </p>
      ) : null}

      <section>
        <p className="text-sm font-medium">Recipes</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {recipes.map((r) => (
            <span key={r.id} className="inline-flex">
              <button
                type="button"
                title={r.note}
                aria-pressed={activeRecipe === r.id}
                onClick={() => applyRecipe(r)}
                className={`min-h-10 rounded-full px-4 text-sm font-medium ${activeRecipe === r.id ? "bg-ink text-bg" : "border border-line bg-surface text-ink"}`}
              >
                {r.name}
              </button>
              {!r.builtIn ? (
                <button
                  type="button"
                  aria-label={`Delete recipe ${r.name}`}
                  className="px-2 text-sm text-muted"
                  onClick={() => desk.deleteRecipe(r.id)}
                >
                  ✕
                </button>
              ) : null}
            </span>
          ))}
        </div>
      </section>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value.slice(0, 2000))}
        rows={3}
        aria-label="Topic and links"
        placeholder="Topic, plus any YouTube or article links. e.g. best budget air fryers 2026"
        className={field}
      />
      <button type="button" className={`${quietBtn} self-start text-sm`} disabled={filling || text.trim().length < 4} onClick={fillFromSentence}>
        {filling ? "Reading your sentence…" : "✨ Set the cards from my sentence"}
      </button>

      <div className="grid gap-3 sm:grid-cols-2">
        <Node title="🔎 Sources" n={1}>
          <Pick label="Find sources" value={options.sources} onChange={(v) => setOptions({ sources: v as Options["sources"] })}
            items={[["auto", "Auto (links, or news if none)"], ["news", "Always search news"], ["none", "None (cheapest)"]]} />
          <Pick label="Articles to read" value={String(options.articles)} onChange={(v) => setOptions({ articles: Number(v) })}
            items={[0, 1, 2, 3, 4, 5, 6].map((n) => [String(n), n === 0 ? "0 (skip news)" : String(n)])} />
          <Pick label="News from the last" value={String(options.daysBack)} onChange={(v) => setOptions({ daysBack: Number(v) })}
            items={[["1", "1 day"], ["3", "3 days"], ["7", "7 days"], ["30", "30 days"]]} />
        </Node>
        <Arrow />
        <Node title="✅ Fact check" n={2}>
          <Pick label="Mode" value={options.factCheck} onChange={(v) => setOptions({ factCheck: v as Options["factCheck"] })}
            items={[["strict", "Strict: only agreed facts"], ["normal", "Normal: label one-source facts"], ["off", "Off (cheaper)"]]} />
        </Node>
        <Arrow />
        <Node title="✍️ Write" n={3}>
          <Pick label="Tone" value={options.tone} onChange={(v) => setOptions({ tone: v })} items={TONES.map((t) => [t, t])} />
          <Pick label="Style" value={options.style} onChange={(v) => setOptions({ style: v })} items={STYLES.map((t) => [t, t])} />
          <Pick label="Length" value={options.length} onChange={(v) => setOptions({ length: v as Options["length"] })}
            items={[["short", "Short"], ["medium", "Medium"], ["long", "Long"]]} />
          <Pick label="Language" value={options.language} onChange={(v) => setOptions({ language: v })} items={LANGUAGES.map((t) => [t, t])} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 accent-cobalt" checked={options.affiliate} onChange={(e) => setOptions({ affiliate: e.target.checked })} />
            Affiliate (adds a disclosure)
          </label>
        </Node>
        <Arrow />
        <Node title="📤 Outputs" n={4}>
          {(["post", "video"] as const).map((group) => (
            <fieldset key={group} className="flex flex-col gap-1">
              <legend className="mb-1 text-xs font-medium uppercase tracking-wide text-muted">{group === "post" ? "Posts" : "Video"}</legend>
              {PLATFORMS.filter((p) => p.group === group).map((p) => (
                <label key={p.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="size-4 accent-cobalt"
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

      <p className="text-sm text-muted">
        This run: about {cost.calls} AI call{cost.calls === 1 ? "" : "s"} · cost{" "}
        <span className={cost.level === "high" ? "text-red-700" : ""}>{cost.level}</span>
        {preview.youtubeUrls.length ? ` · ${preview.youtubeUrls.length} video link(s)` : ""}
        {preview.articleUrls.length ? ` · ${preview.articleUrls.length} article link(s)` : ""}
        {options.outputs.includes("breakdown") && preview.youtubeUrls.length === 0 ? " · breakdown needs a YouTube link" : ""}
      </p>

      <div className="flex flex-wrap gap-2">
        <input className={`${field} min-w-0 flex-1 py-2`} placeholder="Name these settings…" value={recipeName} maxLength={40} onChange={(e) => setRecipeName(e.target.value)} />
        <button
          type="button"
          className={quietBtn}
          disabled={!recipeName.trim()}
          onClick={() => {
            desk.saveRecipe(recipeName);
            setRecipeName("");
          }}
        >
          Save as recipe
        </button>
      </div>

      <button type="button" className={primaryBtn} disabled={busy || !apiKey || text.trim().length < 4 || options.outputs.length === 0} onClick={run}>
        {busy ? "Working…" : "Make it"}
      </button>

      {steps.length ? (
        <ol className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4" aria-live="polite">
          {steps.map((s, i) => (
            <li key={i} className="flex gap-3 text-sm">
              <span aria-hidden="true">{{ run: "⏳", ok: "✅", skip: "➖", err: "⚠️" }[s.state]}</span>
              <span>
                <span className="font-medium">{s.label}</span>
                {s.detail ? <span className="block text-muted">{s.detail}</span> : null}
              </span>
            </li>
          ))}
        </ol>
      ) : null}

      {result?.reports.map((r, i) => <ReportView key={i} report={r} />)}
      {result?.posts ? <PostCards posts={result.posts} /> : null}
      {result && result.plan.outputs.includes("carousel") ? (
        <button type="button" className={quietBtn} onClick={() => desk.setTab("slides")}>
          Open the carousel
        </button>
      ) : null}
    </div>
  );
}

function Node({ title, n, children }: { title: string; n: number; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 shadow-sm" aria-label={`Step ${n}: ${title}`}>
      <p className="font-medium">
        <span className="mr-2 inline-flex size-6 items-center justify-center rounded-full bg-ink text-xs text-bg">{n}</span>
        {title}
      </p>
      {children}
    </section>
  );
}

function Arrow() {
  return (
    <span aria-hidden="true" className="-my-1 justify-self-center text-xl text-muted sm:hidden">
      ↓
    </span>
  );
}

function Pick({ label, value, items, onChange }: { label: string; value: string; items: (readonly [string, string])[]; onChange: (v: string) => void }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-muted">{label}</span>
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

// --- Results -----------------------------------------------------------------

function CopyBox({ title, text, connections }: { title: string; text: string; connections: PublicConnection[] }) {
  const [done, setDone] = useState(false);
  return (
    <section className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-medium">{title}</h2>
        <button type="button" className={`${quietBtn} min-h-9 text-sm`} onClick={async () => setDone(await copyText(text))}>
          {done ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
          {done ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap font-sans text-sm text-ink">{text}</pre>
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
        <p className="rounded-2xl border border-line bg-mustard px-4 py-3 text-sm text-on-mustard">
          <span className="font-medium">Check before posting: </span>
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
    <section className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted">Video breakdown</p>
          <h2 className="font-display text-2xl italic">{r.title}</h2>
          <p className="text-sm text-muted">{[r.channel, r.format].filter(Boolean).join(" · ")}</p>
        </div>
        <button type="button" className={`${quietBtn} min-h-9 text-sm`} onClick={async () => setDone(await copyText(reportToText(r)))}>
          {done ? "Copied" : "Copy report"}
        </button>
      </div>

      <div className="rounded-xl border border-line bg-bg p-3">
        <p className="text-sm font-medium">🪝 Hook {r.hook.seconds ? `(${r.hook.seconds})` : ""} · {r.hook.type}</p>
        <p className="mt-1 text-sm">“{r.hook.text}”</p>
        {r.hook.why ? <p className="mt-1 text-sm text-muted">Why it works: {r.hook.why}</p> : null}
      </div>

      {r.structure.length ? (
        <div>
          <p className="text-sm font-medium">🧱 Structure</p>
          <ol className="mt-2 flex flex-col gap-1 text-sm">
            {r.structure.map((s, i) => (
              <li key={i} className="grid grid-cols-[5.5rem_1fr] gap-2">
                <span className="tabular-nums text-muted">{s.time}</span>
                <span>
                  <span className="font-medium">{s.section}</span> — {s.purpose}
                </span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}

      <dl className="grid gap-2 text-sm sm:grid-cols-3">
        {[["🎭 Tone", r.tone], ["🎨 Style", r.style], ["⏱️ Pacing", r.pacing]].map(([k, v]) => (
          <div key={k} className="rounded-xl border border-line bg-bg p-3">
            <dt className="font-medium">{k}</dt>
            <dd className="mt-1 text-muted">{v || "—"}</dd>
          </div>
        ))}
      </dl>

      {r.keywords.length ? (
        <div>
          <p className="text-sm font-medium">🔑 Keywords (approximate counts)</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {r.keywords.map((k) => (
              <span key={k.word} className="rounded-full border border-line bg-bg px-3 py-1 text-sm">
                {k.word} <span className="text-muted">× {k.count}</span>
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {[
        ["📣 Calls to action", r.ctas],
        ["🧠 Techniques", r.techniques],
        ["✅ Worth reusing (in your own words)", r.copyThis],
        ["⚠️ Weak spots", r.avoid],
      ].map(([title, xs]) =>
        (xs as string[]).length ? (
          <div key={title as string}>
            <p className="text-sm font-medium">{title as string}</p>
            <ul className="mt-1 list-disc pl-5 text-sm">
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
