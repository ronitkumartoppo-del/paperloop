import { rulebookLines } from "@/lib/carousel/rulebook";
import { createServerFn } from "@tanstack/react-start";
import { cleanKeywordMap, cleanOptions, isYouTube, mergePlan, normalizePosts, normalizeReport, planFromOptions } from "./brain.ts";
import { extractJson } from "./gemini.functions.ts";
import { normalizeDeck } from "./compose.ts";
import { generate, parseAuth, scrubKeys, type Auth, type EngineId } from "./engines.ts";
import { articleLines } from "./prompt.ts";
import { templateFor } from "./templates.ts";
import { PLATFORM_SEO_RULES } from "./keywords.ts";
import {
  LANGUAGES,
  MAX_SOURCES,
  STYLES,
  TONES,
  type Article,
  type Deck,
  type Plan,
  type Platform,
  type Posts,
  type VideoReport,
} from "./types.ts";

type Fail = { ok: false; error: string };
type Used = { engine: EngineId; note?: string };
const fail = (e: unknown, auth: Auth): Fail => ({
  ok: false,
  error: scrubKeys(e instanceof Error ? e.message : "The AI request failed.", auth),
});

function base(input: unknown): { auth: Auth; o: Record<string, unknown> } {
  if (!input || typeof input !== "object") throw new Error("Bad request");
  const o = input as Record<string, unknown>;
  return { auth: parseAuth(o), o };
}

const RULES = [
  "No emoji spam. No fake personal stories. No invented numbers, dates, quotes or prices.",
  "No medical diagnosis or cure claims, no legal or financial advice.",
  "Use only facts from the sources given. If there are no sources, write general guidance and do not state news as fact.",
].join(" ");

const LENGTH_HINT = {
  short: "Keep everything short and punchy.",
  medium: "Normal length.",
  long: "Go deeper: more detail and more sections.",
};

export function voiceLines(plan: Plan): string[] {
  return [
    `Tone: ${plan.tone}. Style: ${plan.style}. ${LENGTH_HINT[plan.length]}`,
    `Write everything in ${plan.language}.`,
    plan.angle ? `Angle: ${plan.angle}` : "",
    ...rulebookLines(plan.channel, plan.outputs),
    ...(plan.rules?.length ? ["Owner rules (must follow, they override style choices but never the safety rules):", ...plan.rules.map((r) => `- ${r}`)] : []),
    plan.affiliate
      ? "This promotes affiliate links: every post and script must include a clear disclosure (e.g. 'affiliate link, I may earn a commission'). Reddit: say it openly in the body."
      : "",
  ].filter(Boolean);
}

// 1. Optional: fill the dropdowns from a sentence -----------------------------

export const planRequest = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const { auth, o } = base(input);
    const text = typeof o.text === "string" ? o.text.trim().slice(0, 2000) : "";
    if (text.length < 4) throw new Error("Type what you want first.");
    return { auth, text, options: cleanOptions(o.options) };
  })
  .handler(async ({ data }): Promise<{ ok: true; plan: Plan; usedAi: boolean; engine?: EngineId } | Fail> => {
    const local = planFromOptions(data.text, data.options);
    try {
      const out = await generate(data.auth, {
        role: "understand",
        system: [
          "You turn a content creator's plain request into settings. Return only JSON.",
          'outputs: any of "carousel","pinterest","thread","reddit","blog","youtube","ytScript","shortScript","adScript","breakdown".',
          '"youtube" = YouTube title/description/tags. "ytScript" = long YouTube video script. "shortScript" = Shorts/Reels/TikTok script. "adScript" = video ad script. "breakdown" = analyse a pasted video\'s structure.',
          `tone: one of ${TONES.join(", ")}. style: one of ${STYLES.join(", ")}. language: one of ${LANGUAGES.join(", ")}.`,
          "findNews: true only when the topic is current events and they gave no links.",
          "Only include outputs they asked for. \"All\" / \"all platforms\" / \"all of it\" means every POST type (carousel, pinterest, thread, reddit, blog), NOT video scripts unless they mention video, script, YouTube, Shorts, Reels or ads.",
          "understood: one plain sentence saying what you will make.",
        ].join(" "),
        user: `Request:\n${data.text}\n\nJSON shape: ${JSON.stringify({ topic: "", niche: "", tone: "", style: "", language: "", outputs: ["carousel"], findNews: false, affiliate: false, understood: "" })}`,
        json: true,
      });
      return { ok: true, plan: mergePlan(local, extractJson(out.text)), usedAi: true, engine: out.engine };
    } catch {
      return { ok: true, plan: local, usedAi: false };
    }
  });

// 2. Watch a YouTube video (as a source) -------------------------------------

function videoInput(input: unknown) {
  const { auth, o } = base(input);
  const url = typeof o.url === "string" ? o.url.trim() : "";
  if (!isYouTube(url)) throw new Error("That isn't a YouTube link.");
  return { auth, url };
}

export const summarizeVideo = createServerFn({ method: "POST" })
  .validator(videoInput)
  .handler(async ({ data }): Promise<({ ok: true; article: Article } & Used) | Fail> => {
    try {
      const out = await generate(data.auth, {
        system: "You watch a YouTube video and report only what is actually said or shown. Never guess. Return only JSON.",
        user: `Summarize this video for a content creator who will make posts from it.\nJSON shape: ${JSON.stringify({
          title: "video title",
          channel: "channel name if shown",
          summary: "5-8 sentences",
          keyPoints: ["specific point, with numbers only if stated in the video"],
        })}`,
        json: true, videoUrl: data.url,
      });
      const o = extractJson(out.text) as Record<string, unknown>;
      const used: Used = { engine: out.engine, note: out.note };
      const points = Array.isArray(o.keyPoints) ? o.keyPoints.filter((p): p is string => typeof p === "string") : [];
      const summary = typeof o.summary === "string" ? o.summary : "";
      const text = [summary, ...points.map((p) => `- ${p}`)].join("\n").trim().slice(0, 8000);
      if (text.length < 40) throw new Error("Gemini couldn't watch that video. It may be private or too long.");
      return {
        ok: true,
        ...used,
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
      return fail(e, data.auth);
    }
  });

// 3. Break a video down into its structure -----------------------------------

export const analyzeVideo = createServerFn({ method: "POST" })
  .validator(videoInput)
  .handler(async ({ data }): Promise<({ ok: true; report: VideoReport } & Used) | Fail> => {
    try {
      const out = await generate(data.auth, {
        system: "You are a video strategist. Watch the video and break down how it is built, so a creator can learn from its structure without copying it. Report only what is in the video. Timestamps as m:ss. Return only JSON.",
        user: `Break this video down.\nJSON shape: ${JSON.stringify({
          title: "",
          channel: "",
          format: "e.g. talking head, faceless voiceover, listicle, tutorial, vlog, ad",
          hook: { seconds: "how long the hook lasts, e.g. 0:00-0:07", text: "what is said/shown", type: "e.g. question, bold claim, curiosity gap, pain point, result first", why: "why it works" },
          structure: [{ time: "0:07-1:30", section: "name", purpose: "what this part does for the viewer" }],
          tone: "",
          style: "",
          pacing: "cuts, speed, on-screen text, music",
          keywords: [{ word: "spoken or on-screen keyword", count: "how many times, approx" }],
          ctas: ["each call to action and when it happens"],
          techniques: ["retention tricks: open loops, pattern interrupts, b-roll, captions…"],
          copyThis: ["structure ideas worth reusing, in your own words"],
          avoid: ["weak spots"],
        })}`,
        json: true, videoUrl: data.url,
      });
      return { ok: true, engine: out.engine, note: out.note, report: normalizeReport(extractJson(out.text)) };
    } catch (e) {
      return fail(e, data.auth);
    }
  });

// 4. Write the posts and scripts ---------------------------------------------

type Writable = Exclude<Platform, "carousel" | "breakdown">;

const SHAPES: Record<Writable, unknown> = {
  pinterest: { title: "max 100 chars, keyword first", description: "max 500 chars, natural keywords", altText: "describes the pin image", keywords: ["search phrase"] },
  thread: { tweets: ["each under 270 chars; first one is the hook"] },
  reddit: { title: "plain, not clickbait", body: "useful on its own, no self-promotion", subreddits: ["fitting subreddit names"] },
  blog: { title: "SEO title under 60 chars", slug: "url-slug", metaDescription: "under 155 chars", markdown: "## headings, 600-1000 words" },
  youtube: { title: "under 70 chars", description: "first 2 lines hook + summary, then details", tags: ["tag"] },
  ytScript: {
    title: "video title",
    hook: "first 15 seconds, word for word",
    sections: [{ heading: "section name", script: "what to say, word for word", visuals: "b-roll / on-screen text ideas" }],
    cta: "end call to action",
    thumbnailText: "2-4 words",
  },
  shortScript: {
    hook: "first 2 seconds, word for word",
    beats: [{ time: "0-3s", line: "voiceover line", onScreen: "text or visual" }],
    cta: "last line",
    caption: "post caption",
  },
  adScript: {
    hookVariants: ["3 different opening lines to test"],
    beats: [{ time: "0-3s", line: "voiceover line", visual: "what is shown" }],
    cta: "clear action",
    disclosure: "ad / affiliate disclosure line",
  },
};

export const writePosts = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const { auth, o } = base(input);
    const raw = o.plan as Plan | undefined;
    if (!raw || typeof raw.topic !== "string") throw new Error("Missing plan.");
    const plan: Plan = {
      ...raw,
      ...cleanOptions(raw),
      angle: typeof raw.angle === "string" ? raw.angle.slice(0, 200) : undefined,
      keywords: cleanKeywordMap(raw.keywords),
      rules: cleanRules(raw.rules),
    };
    const sources = Array.isArray(o.sources) ? (o.sources as Article[]).slice(0, MAX_SOURCES) : [];
    return { auth, plan, sources };
  })
  .handler(async ({ data }): Promise<({ ok: true; posts: Posts } & Partial<Used>) | Fail> => {
    const wanted = data.plan.outputs.filter((p): p is Writable => p in SHAPES);
    if (wanted.length === 0) return { ok: true, posts: { checkBefore: "" } };
    try {
      const shape: Record<string, unknown> = {};
      for (const p of wanted) shape[p] = SHAPES[p];
      const templateLines = wanted.map((p) => {
        const t = templateFor(p, data.plan.templates?.[p]);
        return `${p} template "${t.name}": ${t.guide}`;
      });
      const keywordLines = wanted.flatMap((p) => {
        const k = data.plan.keywords?.[p];
        if (!k) return [];
        return [
          `${p} keywords → primary: "${k.primary}"${k.secondary.length ? `; secondary: ${k.secondary.map((x) => `"${x}"`).join(", ")}` : ""}${k.hashtags.length ? `; hashtags (use exactly these): ${k.hashtags.join(" ")}` : ""}${k.questions.length ? `; questions to answer: ${k.questions.map((x) => `"${x}"`).join(", ")}` : ""}.`,
          `${p} SEO rules: ${PLATFORM_SEO_RULES[p] ?? "Use the primary keyword naturally."}`,
        ];
      });
      shape.checkBefore = "what to double-check before posting, naming sources";
      const out = await generate(data.auth, {
        role: data.plan.outputs.some((o) => o === "blog" || o === "ytScript") ? "longWrite" : "write",
        system: `You write social posts and video scripts for a faceless creator. Each platform gets copy written for how people use it there, not the same text pasted. Scripts are written to be spoken aloud. ${RULES} Return only JSON.`,
        user: [
          `Topic: ${data.plan.topic}`,
          `Niche: ${data.plan.niche || "general"}`,
          ...voiceLines(data.plan),
          "Templates to follow:",
          ...templateLines,
          ...(keywordLines.length ? ["Keyword targeting (write for search; natural language, never stuffed):", ...keywordLines] : []),
          ...articleLines({ sources: data.sources }, data.plan.factCheck),
          `JSON shape: ${JSON.stringify(shape)}`,
        ].join("\n"),
        json: true,
      });
      return { ok: true, engine: out.engine, note: out.note, posts: normalizePosts(extractJson(out.text), wanted) };
    } catch (e) {
      return fail(e, data.auth);
    }
  });

// 5. Optional: sharpen the keyword list (drop unnatural phrases, add real-sounding searches) --------------

export const sharpenKeywords = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const { auth, o } = base(input);
    const seed = typeof o.seed === "string" ? o.seed.trim().slice(0, 120) : "";
    if (seed.length < 2) throw new Error("Type a topic first.");
    const phrases = Array.isArray(o.phrases)
      ? o.phrases.filter((x): x is string => typeof x === "string").map((x) => x.slice(0, 90)).slice(0, 80)
      : [];
    return { auth, seed, phrases };
  })
  .handler(async ({ data }): Promise<({ ok: true; keep: string[]; add: string[] } & Used) | Fail> => {
    try {
      const out = await generate(data.auth, {
        role: "keywords",
        system:
          "You are an SEO keyword researcher. Judge which phrases real people actually type into Google, YouTube or Pinterest. Never invent search volumes. Return only JSON.",
        user: [
          `Seed topic: ${data.seed}`,
          "Candidate phrases (generated by modifier rules):",
          ...data.phrases.map((p) => `- ${p}`),
          "1) keep: the candidates that read like real searches (drop awkward or duplicate ones).",
          "2) add: up to 15 NEW realistic long-tail searches for this topic that are missing: pain points, comparisons, audiences, formats, seasonal. Lowercase, no quotes.",
          `JSON shape: ${JSON.stringify({ keep: ["phrase"], add: ["phrase"] })}`,
        ].join("\n"),
        json: true,
      });
      const o = extractJson(out.text) as Record<string, unknown>;
      const list = (v: unknown, n: number) =>
        Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string").map((x) => x.toLowerCase().trim().slice(0, 90)).filter(Boolean))].slice(0, n) : [];
      const known = new Set(data.phrases);
      return { ok: true, engine: out.engine, note: out.note, keep: list(o.keep, 80).filter((p) => known.has(p)), add: list(o.add, 15) };
    } catch (e) {
      return fail(e, data.auth);
    }
  });


/** Owner rule text: short, plain, at most 10. */
export function cleanRules(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out = raw.filter((x): x is string => typeof x === "string" && x.trim() !== "").map((x) => x.trim().slice(0, 300)).slice(0, 10);
  return out.length ? out : undefined;
}

// 6. Reshape what was written: Custom AI step, Review & fix, and the SEO gate's fix ----------------------------

const SAFETY = [
  "Safety rules that always win: keep every affiliate / ad disclosure; never add facts, numbers, prices, quotes or claims that are not in the sources or the original; keep 'reported by' labels; no fake personal stories or fake reviews.",
  "Return the SAME JSON shape you were given, with every field present. Change only what the instruction asks for.",
].join(" ");

export const transformContent = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const { auth, o } = base(input);
    const mode = o.mode === "review" ? "review" : o.mode === "fix" ? "fix" : "custom";
    const instruction = typeof o.instruction === "string" ? o.instruction.trim().slice(0, 1500) : "";
    if (mode === "custom" && instruction.length < 3) throw new Error("This custom step has no instruction.");
    const kind = o.kind === "deck" ? "deck" : "posts";
    const content = o.content && typeof o.content === "object" ? o.content : null;
    if (!content) throw new Error("Nothing to change yet.");
    const json = JSON.stringify(content);
    if (json.length > 60_000) throw new Error("Too much content to change in one go.");
    const sources = Array.isArray(o.sources) ? (o.sources as Article[]).slice(0, MAX_SOURCES) : [];
    const wanted = Array.isArray(o.wanted) ? (o.wanted as Platform[]) : [];
    return { auth, mode, instruction, kind, json, sources, wanted, rules: cleanRules(o.rules) ?? [], keywords: cleanKeywordMap(o.keywords) };
  })
  .handler(async ({ data }): Promise<({ ok: true; deck?: Deck; posts?: Posts } & Partial<Used>) | Fail> => {
    try {
      const task =
        data.mode === "review"
          ? "You are an independent reviewer. Check the content against the sources, the keyword SEO rules, the platform limits and the owner rules. Fix every problem you find directly in the content (do not just list them). If it is already right, return it unchanged."
          : data.mode === "fix"
            ? `Fix these SEO problems in the content, naturally, without stuffing: ${data.instruction}`
            : `Apply this instruction from the owner to the content: ${data.instruction}`;
      const kwLines = data.keywords
        ? Object.entries(data.keywords).map(([p, k]) => `${p}: primary "${k!.primary}"; rule: ${PLATFORM_SEO_RULES[p as Platform] ?? ""}`)
        : [];
      const out = await generate(data.auth, {
        role: data.mode === "review" ? "understand" : "write",
        system: `You edit social posts and scripts for a faceless creator. ${SAFETY} Return only JSON.`,
        user: [
          task,
          ...(data.rules.length ? ["Owner rules:", ...data.rules.map((r) => `- ${r}`)] : []),
          ...(kwLines.length ? ["Keywords:", ...kwLines] : []),
          ...(data.mode === "review" && data.sources.length ? articleLines({ sources: data.sources }, "normal") : []),
          "CONTENT (JSON):",
          data.json,
        ].join("\n"),
        json: true,
      });
      const raw = extractJson(out.text);
      const used = { engine: out.engine, note: out.note };
      return data.kind === "deck" ? { ok: true, deck: normalizeDeck(raw, 7), ...used } : { ok: true, posts: normalizePosts(raw, data.wanted), ...used };
    } catch (e) {
      return fail(e, data.auth);
    }
  });
