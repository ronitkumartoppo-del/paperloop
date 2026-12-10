// One job, start to finish, following the owner's flowchart (workflow.ts).
// Shared by the Ask tab (one job) and the Batch tab (many jobs). Relative imports so it can be tested with fake AI.
import { withMusicCredit, type MusicTrack } from "./music.ts";
import { templateFor } from "./templates.ts";
import { MAX_SOURCES, wantsNews, type Article, type Brief, type Deck, type Plan, type Posts, type VideoReport } from "./types.ts";
import type { EngineId } from "./engines.ts";
import { expandKeywords, pickForPlatform, type PlatformKeywords } from "./keywords.ts";
import { buildBriefs, type PostBrief } from "./brief.ts";
import { seoReports, type SeoReport } from "./seo.ts";
import { DEFAULT_FLOW, rulesBefore, type Box, type Workflow } from "./workflow.ts";

export type StepState = "run" | "ok" | "skip" | "err";
export type Log = { push: (label: string, state: StepState) => void; finish: (state: StepState, detail?: string) => void };

type Fail = { ok: false; error: string };
type Used = { engine?: EngineId; note?: string };
type Call<I, O> = (args: { data: I }) => Promise<O>;

/** The server functions a job needs, passed in from the component (they come from useServerFn). */
export type Calls = {
  study: Call<Record<string, unknown>, ({ ok: true; report: VideoReport } & Used) | Fail>;
  video: Call<Record<string, unknown>, ({ ok: true; article: Article } & Used) | Fail>;
  read: Call<{ url: string }, { ok: true; article: Article } | Fail>;
  find: Call<{ topic: string; limit: number; days: number }, { ok: true; articles: Article[] } | Fail>;
  webNews?: Call<{ groqKey: string; topic: string }, { ok: true; article: Article } | Fail>;
  posts: Call<Record<string, unknown>, ({ ok: true; posts: Posts } & Used) | Fail>;
  carousel: Call<Record<string, unknown>, { ok: true; kind: "deck"; deck: Deck; engine: EngineId; note?: string } | { ok: true; kind: "pong" } | Fail>;
  transform?: Call<Record<string, unknown>, ({ ok: true; deck?: Deck; posts?: Posts } & Used) | Fail>;
};

export type VariationResult = {
  n: number;
  angle: string;
  keywords: Partial<Record<string, PlatformKeywords>>;
  posts: Posts | null;
  deck: Deck | null;
  brief: Brief | null;
  seo: SeoReport[];
};
export type JobResult = {
  plan: Plan;
  reports: VideoReport[];
  briefs: PostBrief[];
  variations: VariationResult[];
  /** First variation, kept for older callers. */
  posts: Posts | null;
  deck: Deck | null;
  brief: Brief | null;
  errors: number;
  /** Set when a Gate or a Pause stopped the job. */
  stoppedAt?: string;
};

/** Briefs for a plan: keywords come from the owner's keyword card if given, otherwise from the topic itself. */
export function briefsFor(plan: Plan, given?: PostBrief[]): PostBrief[] {
  if (given?.length) return given;
  const cands = expandKeywords(plan.topic, { affiliate: plan.affiliate });
  return buildBriefs(plan, (p, v) => pickForPlatform(cands, p, v), plan.variations ?? 1);
}

const who = (e?: EngineId) => (e === "groq" ? "Groq" : e === "nim" ? "NVIDIA" : "Gemini");

export function carouselBrief(base: Brief, plan: Plan, sources: Article[]): Brief {
  const t = templateFor("carousel", plan.templates?.carousel);
  const k = plan.keywords?.carousel;
  return {
    ...base,
    topic: plan.topic,
    voice: [
      `${plan.tone}, ${plan.style.toLowerCase()}, ${plan.length}. Write in ${plan.language}.`,
      `Template "${t.name}": ${t.guide}`,
      plan.angle ? `Angle: ${plan.angle}.` : "",
      k ? `SEO: put the keyword "${k.primary}" (or a close natural variant) on the cover slide and in the first line of the caption.` : "",
      plan.affiliate ? "Include an affiliate disclosure in the caption." : "",
      plan.rules?.length ? `Owner rules (must follow): ${plan.rules.join("; ")}.` : "",
    ]
      .filter(Boolean)
      .join(" "),
    format: t.format ?? "breakdown",
    sources,
    factCheck: plan.factCheck,
  };
}

export async function runJob(
  plan: Plan,
  ctx: {
    calls: Calls;
    auth: Record<string, unknown>;
    baseBrief: Brief;
    log: Log;
    track: (engine: EngineId | undefined, switched: boolean) => void;
    briefs?: PostBrief[];
    flow?: Workflow;
    /** Pause boxes call this; resolve true to continue, false to stop. Missing (e.g. Batch) = continue. */
    pause?: (message: string) => Promise<boolean>;
    /** Background music used in the video: its credit is added to every YouTube description. */
    music?: MusicTrack[];
  },
): Promise<JobResult> {
  const { calls, auth, log, track } = ctx;
  const flow = ctx.flow ?? DEFAULT_FLOW;
  let errors = 0;
  const fail = (msg: string) => {
    errors++;
    log.finish("err", msg);
  };
  const wantsWriting = plan.outputs.some((o) => o !== "breakdown");

  // Video breakdowns don't depend on the flow: they study a pasted video.
  const reports: VideoReport[] = [];
  if (plan.outputs.includes("breakdown")) {
    if (plan.youtubeUrls.length === 0) log.push("Breakdown report needs a YouTube link", "skip");
    for (const url of plan.youtubeUrls) {
      log.push("Breaking down the video", "run");
      const r = await calls.study({ data: { ...auth, url } });
      if (r.ok) {
        reports.push(r.report);
        track(r.engine, Boolean(r.note));
        log.finish("ok", r.report.title);
      } else fail(r.error);
    }
  }

  let sources: Article[] = [];
  let sourcesDone = false;
  let briefs: PostBrief[] | null = null;
  const variations: VariationResult[] = [];
  let stoppedAt: string | undefined;

  const ensureBriefs = () => (briefs ??= briefsFor(plan, ctx.briefs));

  async function doSources() {
    sourcesDone = true;
    const found: Article[] = [];
    if (!wantsWriting || plan.sources === "none") {
      log.push("Sources: off for this job", "skip");
      return;
    }
    for (const url of plan.youtubeUrls) {
      log.push("Watching the YouTube video", "run");
      const r = await calls.video({ data: { ...auth, url } });
      if (r.ok) {
        found.push(r.article);
        track(r.engine, Boolean(r.note));
        log.finish("ok", r.article.title);
      } else fail(r.error);
    }
    for (const url of plan.articleUrls) {
      log.push("Reading the article", "run");
      const r = await calls.read({ data: { url } });
      if (r.ok) {
        found.push(r.article);
        log.finish("ok", `${r.article.site}: ${r.article.title}`);
      } else fail(r.error);
    }
    if (wantsNews(plan)) {
      log.push(`Searching news from the last ${plan.daysBack} day(s)`, "run");
      const r = await calls.find({ data: { topic: plan.topic, limit: plan.articles, days: plan.daysBack } });
      if (r.ok && r.articles.length) {
        found.push(...r.articles);
        log.finish("ok", `${r.articles.length} articles: ${r.articles.map((a) => a.site).join(", ")}`);
      } else {
        const groqKey = typeof auth.groqKey === "string" ? auth.groqKey : "";
        if (calls.webNews && groqKey) {
          log.finish("skip", `${r.ok ? "No articles found." : r.error} Trying a live web search instead.`);
          log.push("Searching the live web (Groq)", "run");
          const w = await calls.webNews({ data: { groqKey, topic: plan.topic } });
          if (w.ok) {
            track("groq", false);
            found.push(w.article);
            log.finish("ok", w.article.site);
          } else log.finish("err", `${w.error} Carrying on without news.`);
        } else log.finish("err", `${r.ok ? "No articles found." : r.error} Carrying on without news.`);
      }
    }
    sources = found.slice(0, MAX_SOURCES);
    if (sources.length === 0) log.push("No sources: general guidance, no news claims", "skip");
  }

  async function doWrite(rules: string[]) {
    const all = ensureBriefs();
    const count = Math.max(1, ...all.map((b) => b.of));
    variations.length = 0;
    for (let n = 1; n <= count; n++) {
      const these = all.filter((b) => b.variation === n);
      const keywords: Partial<Record<string, PlatformKeywords>> = {};
      for (const b of these) keywords[b.platform] = b.keywords;
      const angle = these[0]?.angle ?? "";
      const vplan: Plan = {
        ...plan,
        keywords,
        rules: rules.length ? rules : undefined,
        angle: [plan.angle, count > 1 ? `variation ${n} of ${count}, focus on ${angle}` : ""].filter(Boolean).join("; ") || undefined,
      };
      const tag = count > 1 ? ` (variation ${n}/${count})` : "";

      let deck: Deck | null = null;
      let brief: Brief | null = null;
      if (plan.outputs.includes("carousel")) {
        log.push(`Writing the carousel${tag}`, "run");
        const b = carouselBrief(ctx.baseBrief, vplan, sources);
        const r = await calls.carousel({ data: { ...auth, mode: "compose", research: false, brief: b, memory: [] } });
        if (r.ok && r.kind === "deck") {
          track(r.engine, Boolean(r.note));
          const k = keywords.carousel;
          deck = k?.hashtags.length ? { ...r.deck, hashtags: k.hashtags } : r.deck;
          brief = b;
          log.finish(
            "ok",
            `${r.deck.slides.length} slides${r.deck.facts?.length ? `, ${r.deck.facts.length} facts checked` : ""}${k ? ` · keyword "${k.primary}"` : ""} · ${r.note ?? `written by ${who(r.engine)}.`}`,
          );
        } else fail(r.ok ? "No carousel came back." : r.error);
      }

      let written: Posts | null = null;
      if (plan.outputs.some((o) => o !== "carousel" && o !== "breakdown")) {
        log.push(`Writing posts and scripts${tag}`, "run");
        const r = await calls.posts({ data: { ...auth, plan: vplan, sources } });
        if (r.ok) {
          written = r.posts;
          track(r.engine, Boolean(r.note));
          log.finish("ok", r.note ?? (r.engine ? `Written by ${who(r.engine)}.` : undefined));
        } else fail(r.error);
      }
      variations.push({ n, angle, keywords, posts: written, deck, brief, seo: [] });
    }
  }

  function doSeo(label = "SEO check") {
    for (const v of variations) {
      v.seo = seoReports(v.posts, v.deck, v.keywords);
      if (v.seo.length) {
        const avg = Math.round(v.seo.reduce((a, b) => a + b.score, 0) / v.seo.length);
        const tag = variations.length > 1 ? ` (variation ${v.n})` : "";
        log.push(`${label}${tag}: average ${avg}/100`, avg >= 70 ? "ok" : "skip");
      }
    }
  }

  /** Custom AI step / Review / SEO fix: reshape what was written, keeping the same shape. */
  async function doTransform(mode: "custom" | "review" | "fix", label: string, instruction: string, rules: string[], only?: Set<number>) {
    if (!calls.transform) {
      log.push(`${label}: not available here`, "skip");
      return;
    }
    if (variations.every((v) => !v.posts && !v.deck)) {
      log.push(`${label}: nothing written yet`, "skip");
      return;
    }
    for (const v of variations) {
      if (only && !only.has(v.n)) continue;
      const tag = variations.length > 1 ? ` (variation ${v.n})` : "";
      const common = { ...auth, mode, rules, keywords: v.keywords, sources: mode === "review" ? sources : [] };
      if (v.posts) {
        log.push(`${label}${tag}: posts`, "run");
        const wanted = plan.outputs.filter((o) => o !== "carousel" && o !== "breakdown");
        const fixFor = mode === "fix" ? failedChecks(v.seo.filter((s) => s.platform !== "carousel")) : instruction;
        const r = await calls.transform({ data: { ...common, instruction: fixFor, kind: "posts", content: v.posts, wanted } });
        if (r.ok && r.posts) {
          v.posts = keepMissing(v.posts, r.posts);
          track(r.engine, Boolean(r.note));
          log.finish("ok", r.note ?? `Done by ${who(r.engine)}.`);
        } else fail(r.ok ? "No change came back." : r.error);
      }
      if (v.deck) {
        log.push(`${label}${tag}: carousel`, "run");
        const fixFor = mode === "fix" ? failedChecks(v.seo.filter((s) => s.platform === "carousel")) : instruction;
        if (mode === "fix" && !fixFor) {
          log.finish("skip", "Carousel already passes.");
          continue;
        }
        const r = await calls.transform({ data: { ...common, instruction: fixFor, kind: "deck", content: v.deck } });
        if (r.ok && r.deck) {
          const k = v.keywords.carousel;
          v.deck = { ...r.deck, facts: r.deck.facts?.length ? r.deck.facts : v.deck.facts, hashtags: k?.hashtags.length ? k.hashtags : r.deck.hashtags };
          track(r.engine, Boolean(r.note));
          log.finish("ok", r.note ?? `Done by ${who(r.engine)}.`);
        } else fail(r.ok ? "No change came back." : r.error);
      }
    }
  }

  // Walk the flowchart.
  for (let i = 0; i < flow.boxes.length && !stoppedAt; i++) {
    const box: Box = flow.boxes[i];
    if (!box.enabled) continue;
    const rules = rulesBefore(flow, i);
    switch (box.kind) {
      case "builtin":
        if (box.step === "keywords") {
          const all = ensureBriefs();
          log.push(`Keywords: picked for ${new Set(all.map((b) => b.platform)).size} platform(s)`, "ok");
        } else if (box.step === "sources") await doSources();
        else if (box.step === "write") {
          if (!sourcesDone) log.push("Writing without a Sources step (none in the flow above)", "skip");
          if (rules.length) log.push(`Rules in force: ${rules.length}`, "ok");
          await doWrite(rules);
        } else if (box.step === "seo") doSeo();
        break;
      case "rule":
        if (box.text.trim()) log.push(`Rule: ${box.text.trim()}`, "ok");
        break;
      case "ai":
        await doTransform("custom", `Custom step "${box.instruction.trim().slice(0, 40)}"`, box.instruction, rules);
        break;
      case "review":
        await doTransform("review", "Review & fix", "", rules);
        break;
      case "gate":
        if (box.check === "noSources") {
          if (sources.length === 0) {
            if (box.action === "stop") {
              stoppedAt = "No sources found, so the gate stopped the job.";
              log.push(stoppedAt, "err");
            } else log.push("Gate: no sources, carrying on with general guidance", "skip");
          } else log.push(`Gate: ${sources.length} source(s), carrying on`, "ok");
        } else {
          for (let t = 0; t <= box.maxTries; t++) {
            const low = new Set(variations.filter((v) => v.seo.some((s) => s.score < box.threshold)).map((v) => v.n));
            if (low.size === 0) {
              log.push(`Gate: every SEO score is ${box.threshold}+`, "ok");
              break;
            }
            if (box.action === "stop") {
              stoppedAt = `SEO below ${box.threshold}, so the gate stopped the job.`;
              log.push(stoppedAt, "err");
              break;
            }
            if (box.action === "continue" || t === box.maxTries) {
              log.push(`Gate: SEO still below ${box.threshold} after ${t} fix(es), carrying on`, "skip");
              break;
            }
            await doTransform("fix", `SEO fix ${t + 1}/${box.maxTries}`, "", rules, low);
            doSeo("SEO re-check");
          }
        }
        break;
      case "pause":
        if (ctx.pause) {
          log.push(`Paused: ${box.message}`, "run");
          const go = await ctx.pause(box.message);
          if (go) log.finish("ok", "You said continue.");
          else {
            stoppedAt = "You stopped the job at a pause.";
            log.finish("err", stoppedAt);
          }
        } else log.push(`Pause "${box.message}" skipped (no one to ask)`, "skip");
        break;
    }
  }

  if (ctx.music?.length) {
    for (const v of variations) {
      const yt = v.posts?.youtube;
      if (v.posts && yt) v.posts = { ...v.posts, youtube: { ...yt, description: withMusicCredit(yt.description, ctx.music) } };
    }
  }

  const first = variations[0];
  return {
    plan,
    reports,
    briefs: ensureBriefs(),
    variations,
    posts: first?.posts ?? null,
    deck: first?.deck ?? null,
    brief: first?.brief ?? null,
    errors,
    stoppedAt,
  };
}

/** Turn failed SEO checks into a plain fix list for the writer. */
export function failedChecks(reports: SeoReport[]): string {
  return reports
    .flatMap((r) => r.checks.filter((c) => !c.ok).map((c) => `${r.platform}: ${c.label}${c.detail ? ` (${c.detail})` : ""} — keyword "${r.keyword}"`))
    .join("; ");
}

/** A transform must not lose a post: anything it dropped is kept from before. */
export function keepMissing(before: Posts, after: Posts): Posts {
  const out: Posts = { ...after, checkBefore: after.checkBefore || before.checkBefore };
  for (const k of Object.keys(before) as (keyof Posts)[]) {
    if (k !== "checkBefore" && before[k] && !after[k]) (out as Record<string, unknown>)[k] = before[k];
  }
  return out;
}
