// One job, start to finish: video breakdowns → sources → carousel → posts and scripts.
// Shared by the Ask tab (one job) and the Batch tab (many jobs).
import { templateFor } from "@/lib/carousel/templates";
import { MAX_SOURCES, wantsNews, type Article, type Brief, type Deck, type Plan, type Posts, type VideoReport } from "@/lib/carousel/types";
import type { EngineId } from "@/lib/carousel/engines";
import { expandKeywords, pickForPlatform, type PlatformKeywords } from "@/lib/carousel/keywords";
import { buildBriefs, type PostBrief } from "@/lib/carousel/brief";
import { seoReports, type SeoReport } from "@/lib/carousel/seo";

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
};

export type VariationResult = { n: number; angle: string; keywords: Partial<Record<string, PlatformKeywords>>; posts: Posts | null; deck: Deck | null; brief: Brief | null; seo: SeoReport[] };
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
  },
): Promise<JobResult> {
  const { calls, auth, log, track } = ctx;
  let errors = 0;
  const fail = (msg: string) => {
    errors++;
    log.finish("err", msg);
  };
  const wantsBreakdown = plan.outputs.includes("breakdown");
  const wantsWriting = plan.outputs.some((o) => o !== "breakdown");

  // 1. Video breakdowns
  const reports: VideoReport[] = [];
  if (wantsBreakdown) {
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

  // 2. Sources (only when something will be written)
  const sources: Article[] = [];
  if (wantsWriting && plan.sources !== "none") {
    for (const url of plan.youtubeUrls) {
      log.push("Watching the YouTube video", "run");
      const r = await calls.video({ data: { ...auth, url } });
      if (r.ok) {
        sources.push(r.article);
        track(r.engine, Boolean(r.note));
        log.finish("ok", r.article.title);
      } else fail(r.error);
    }
    for (const url of plan.articleUrls) {
      log.push("Reading the article", "run");
      const r = await calls.read({ data: { url } });
      if (r.ok) {
        sources.push(r.article);
        log.finish("ok", `${r.article.site}: ${r.article.title}`);
      } else fail(r.error);
    }
    if (wantsNews(plan)) {
      log.push(`Searching news from the last ${plan.daysBack} day(s)`, "run");
      const r = await calls.find({ data: { topic: plan.topic, limit: plan.articles, days: plan.daysBack } });
      if (r.ok && r.articles.length) {
        sources.push(...r.articles);
        log.finish("ok", `${r.articles.length} articles: ${r.articles.map((a) => a.site).join(", ")}`);
      } else {
        const groqKey = typeof auth.groqKey === "string" ? auth.groqKey : "";
        if (calls.webNews && groqKey) {
          log.finish("skip", `${r.ok ? "No articles found." : r.error} Trying a live web search instead.`);
          log.push("Searching the live web (Groq)", "run");
          const w = await calls.webNews({ data: { groqKey, topic: plan.topic } });
          if (w.ok) {
            track("groq", false);
            sources.push(w.article);
            log.finish("ok", w.article.site);
          } else log.finish("err", `${w.error} Carrying on without news.`);
        } else log.finish("err", `${r.ok ? "No articles found." : r.error} Carrying on without news.`);
      }
    }
  }
  const used = sources.slice(0, MAX_SOURCES);
  if (wantsWriting && used.length === 0) log.push("No sources: general guidance, no news claims", "skip");

  // 3 + 4. Each variation: its own keyword lead, carousel, then posts and scripts.
  const briefs = briefsFor(plan, ctx.briefs);
  const count = Math.max(1, ...briefs.map((b) => b.of));
  const variations: VariationResult[] = [];
  for (let n = 1; n <= count; n++) {
    const these = briefs.filter((b) => b.variation === n);
    const keywords: Partial<Record<string, PlatformKeywords>> = {};
    for (const b of these) keywords[b.platform] = b.keywords;
    const angle = these[0]?.angle ?? "";
    const vplan: Plan = { ...plan, keywords, angle: [plan.angle, count > 1 ? `variation ${n} of ${count}, focus on ${angle}` : ""].filter(Boolean).join("; ") || undefined };
    const tag = count > 1 ? ` (variation ${n}/${count})` : "";

    let deck: Deck | null = null;
    let brief: Brief | null = null;
    if (plan.outputs.includes("carousel")) {
      log.push(`Writing the carousel${tag}`, "run");
      const b = carouselBrief(ctx.baseBrief, vplan, used);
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
      const r = await calls.posts({ data: { ...auth, plan: vplan, sources: used } });
      if (r.ok) {
        written = r.posts;
        track(r.engine, Boolean(r.note));
        log.finish("ok", r.note ?? (r.engine ? `Written by ${who(r.engine)}.` : undefined));
      } else fail(r.error);
    }
    const seo = seoReports(written, deck, keywords);
    if (seo.length) {
      const avg = Math.round(seo.reduce((a, b) => a + b.score, 0) / seo.length);
      log.push(`SEO check${tag}: average ${avg}/100`, avg >= 70 ? "ok" : "skip");
    }
    variations.push({ n, angle, keywords, posts: written, deck, brief, seo });
  }
  const first = variations[0];
  return { plan, reports, briefs, variations, posts: first?.posts ?? null, deck: first?.deck ?? null, brief: first?.brief ?? null, errors };
}
