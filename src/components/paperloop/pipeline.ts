// One job, start to finish: video breakdowns → sources → carousel → posts and scripts.
// Shared by the Ask tab (one job) and the Batch tab (many jobs).
import { templateFor } from "@/lib/carousel/templates";
import { MAX_SOURCES, wantsNews, type Article, type Brief, type Deck, type Plan, type Posts, type VideoReport } from "@/lib/carousel/types";
import type { EngineId } from "@/lib/carousel/engines";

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
  posts: Call<Record<string, unknown>, ({ ok: true; posts: Posts } & Used) | Fail>;
  carousel: Call<Record<string, unknown>, { ok: true; kind: "deck"; deck: Deck; engine: EngineId; note?: string } | { ok: true; kind: "pong" } | Fail>;
};

export type JobResult = { plan: Plan; posts: Posts | null; reports: VideoReport[]; deck: Deck | null; brief: Brief | null; errors: number };

const who = (e?: EngineId) => (e === "groq" ? "Groq" : "Gemini");

export function carouselBrief(base: Brief, plan: Plan, sources: Article[]): Brief {
  const t = templateFor("carousel", plan.templates?.carousel);
  return {
    ...base,
    topic: plan.topic,
    voice: [
      `${plan.tone}, ${plan.style.toLowerCase()}, ${plan.length}. Write in ${plan.language}.`,
      `Template "${t.name}": ${t.guide}`,
      plan.angle ? `Angle: ${plan.angle}.` : "",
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
      if (r.ok) {
        sources.push(...r.articles);
        log.finish("ok", `${r.articles.length} articles: ${r.articles.map((a) => a.site).join(", ")}`);
      } else log.finish("err", `${r.error} Carrying on without news.`);
    }
  }
  const used = sources.slice(0, MAX_SOURCES);
  if (wantsWriting && used.length === 0) log.push("No sources: general guidance, no news claims", "skip");

  // 3. Carousel
  let deck: Deck | null = null;
  let brief: Brief | null = null;
  if (plan.outputs.includes("carousel")) {
    log.push("Writing the carousel", "run");
    const b = carouselBrief(ctx.baseBrief, plan, used);
    const r = await calls.carousel({ data: { ...auth, mode: "compose", research: false, brief: b, memory: [] } });
    if (r.ok && r.kind === "deck") {
      track(r.engine, Boolean(r.note));
      deck = r.deck;
      brief = b;
      log.finish(
        "ok",
        `${r.deck.slides.length} slides${r.deck.facts?.length ? `, ${r.deck.facts.length} facts checked` : ""} · ${r.note ?? `written by ${who(r.engine)}.`}`,
      );
    } else fail(r.ok ? "No carousel came back." : r.error);
  }

  // 4. Posts and scripts
  let written: Posts | null = null;
  if (plan.outputs.some((o) => o !== "carousel" && o !== "breakdown")) {
    log.push("Writing posts and scripts", "run");
    const r = await calls.posts({ data: { ...auth, plan, sources: used } });
    if (r.ok) {
      written = r.posts;
      track(r.engine, Boolean(r.note));
      log.finish("ok", r.note ?? (r.engine ? `Written by ${who(r.engine)}.` : undefined));
    } else fail(r.error);
  }
  return { plan, posts: written, reports, deck, brief, errors };
}
