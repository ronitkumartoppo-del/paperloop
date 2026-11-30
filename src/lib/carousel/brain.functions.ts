import { createServerFn } from "@tanstack/react-start";
import { isYouTube, mergePlan, normalizePosts, planLocally } from "./brain.ts";
import { extractJson, generateContent, pickKey, pickModel, scrub } from "./gemini.functions.ts";
import { articleLines } from "./prompt.ts";
import { MAX_SOURCES, type Article, type Plan, type Platform, type Posts } from "./types.ts";

type Fail = { ok: false; error: string };
const fail = (e: unknown, key: string): Fail => ({
  ok: false,
  error: scrub(e instanceof Error ? e.message : "Gemini request failed.", key),
});

function base(input: unknown): { apiKey: string; model: string; o: Record<string, unknown> } {
  if (!input || typeof input !== "object") throw new Error("Bad request");
  const o = input as Record<string, unknown>;
  return { apiKey: pickKey(o.apiKey), model: pickModel(o.model), o };
}

const RULES = [
  "No emoji spam. No fake personal stories. No invented numbers, dates, quotes or prices.",
  "No medical diagnosis or cure claims, no legal or financial advice.",
  "Use only facts from the sources given. If there are no sources, write general guidance and do not state news as fact.",
].join(" ");

// 1. Understand the request ------------------------------------------------

export const planRequest = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const { apiKey, model, o } = base(input);
    const text = typeof o.text === "string" ? o.text.trim().slice(0, 2000) : "";
    if (text.length < 4) throw new Error("Type what you want first.");
    return { apiKey, model, text };
  })
  .handler(async ({ data }): Promise<{ ok: true; plan: Plan; usedAi: boolean } | Fail> => {
    const local = planLocally(data.text);
    try {
      const reply = await generateContent(
        data.apiKey,
        data.model,
        [
          "You turn a content creator's plain request into a plan. Return only JSON.",
          'outputs: any of "carousel","pinterest","thread","reddit","blog","youtube" ("youtube" means writing a YouTube title/description/tags).',
          "If they name no platform, choose carousel, pinterest and thread.",
          "findNews: true when the topic is current events or needs fresh facts and they gave no links.",
          "understood: one plain sentence saying what you will make.",
        ].join(" "),
        `Request:\n${data.text}\n\nJSON shape: ${JSON.stringify({ topic: "", niche: "", tone: "", outputs: ["carousel"], findNews: true, affiliate: false, understood: "" })}`,
        true,
        false,
      );
      return { ok: true, plan: mergePlan(local, extractJson(reply)), usedAi: true };
    } catch {
      // The plan is cheap to guess; keep going without AI rather than failing.
      return { ok: true, plan: local, usedAi: false };
    }
  });

// 2. Watch a YouTube video -------------------------------------------------

export const summarizeVideo = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const { apiKey, model, o } = base(input);
    const url = typeof o.url === "string" ? o.url.trim() : "";
    if (!isYouTube(url)) throw new Error("That isn't a YouTube link.");
    return { apiKey, model, url };
  })
  .handler(async ({ data }): Promise<{ ok: true; article: Article } | Fail> => {
    try {
      const reply = await generateContent(
        data.apiKey,
        data.model,
        "You watch a YouTube video and report only what is actually said or shown. Never guess. Return only JSON.",
        `Summarize this video for a content creator who will make posts from it.\nJSON shape: ${JSON.stringify({
          title: "video title",
          channel: "channel name if shown",
          summary: "5-8 sentences",
          keyPoints: ["specific point, with numbers only if stated in the video"],
        })}`,
        true,
        false,
        data.url,
      );
      const o = extractJson(reply) as Record<string, unknown>;
      const points = Array.isArray(o.keyPoints) ? o.keyPoints.filter((p): p is string => typeof p === "string") : [];
      const summary = typeof o.summary === "string" ? o.summary : "";
      const text = [summary, ...points.map((p) => `- ${p}`)].join("\n").trim().slice(0, 8000);
      if (text.length < 40) throw new Error("Gemini couldn't watch that video. It may be private or too long.");
      return {
        ok: true,
        article: {
          url: data.url,
          title: (typeof o.title === "string" ? o.title : "YouTube video").slice(0, 300),
          site: "YouTube",
          byline: (typeof o.channel === "string" ? o.channel : "").slice(0, 120),
          published: "",
          text,
          truncated: false,
          words: text.split(/\s+/).length,
        },
      };
    } catch (e) {
      return fail(e, data.apiKey);
    }
  });

// 3. Write the posts -------------------------------------------------------

const SHAPES: Record<Exclude<Platform, "carousel">, unknown> = {
  pinterest: { title: "max 100 chars, keyword first", description: "max 500 chars, natural keywords", altText: "describes the pin image", keywords: ["search phrase"] },
  thread: { tweets: ["each under 270 chars; first one is the hook"] },
  reddit: { title: "plain, not clickbait", body: "useful on its own, no self-promotion", subreddits: ["fitting subreddit names"] },
  blog: { title: "SEO title under 60 chars", slug: "url-slug", metaDescription: "under 155 chars", markdown: "## headings, 600-1000 words" },
  youtube: { title: "under 70 chars", description: "first 2 lines hook + summary, then details", tags: ["tag"] },
};

export const writePosts = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const { apiKey, model, o } = base(input);
    const plan = o.plan as Plan | undefined;
    if (!plan || typeof plan.topic !== "string") throw new Error("Missing plan.");
    const sources = Array.isArray(o.sources) ? (o.sources as Article[]).slice(0, MAX_SOURCES) : [];
    return { apiKey, model, plan, sources };
  })
  .handler(async ({ data }): Promise<{ ok: true; posts: Posts } | Fail> => {
    const wanted = data.plan.outputs.filter((p): p is Exclude<Platform, "carousel"> => p !== "carousel");
    if (wanted.length === 0) return { ok: true, posts: { checkBefore: "" } };
    try {
      const shape: Record<string, unknown> = {};
      for (const p of wanted) shape[p] = SHAPES[p];
      shape.checkBefore = "what to double-check before posting, naming sources";
      const reply = await generateContent(
        data.apiKey,
        data.model,
        `You write social posts for a faceless creator. Each platform gets copy written for how people use it there, not the same text pasted. ${RULES} Return only JSON.`,
        [
          `Topic: ${data.plan.topic}`,
          `Niche: ${data.plan.niche || "general"}`,
          `Tone: ${data.plan.tone}`,
          data.plan.affiliate
            ? "This promotes affiliate links: every post must include a clear disclosure (e.g. 'affiliate link, I may earn a commission'). Reddit: say it openly in the body."
            : "",
          ...articleLines({ sources: data.sources }),
          `JSON shape: ${JSON.stringify(shape)}`,
        ]
          .filter(Boolean)
          .join("\n"),
        true,
        false,
      );
      return { ok: true, posts: normalizePosts(extractJson(reply), wanted) };
    } catch (e) {
      return fail(e, data.apiKey);
    }
  });
