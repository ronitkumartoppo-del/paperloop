import { isChannel } from "./rulebook.ts";
// Pure helpers for the brain (no network), so they can be tested.
import {
  DEFAULT_OPTIONS,
  LANGUAGES,
  STYLES,
  TONES,
  type Options,
  type Plan,
  type Platform,
  type Posts,
  type Recipe,
  type VideoReport,
} from "./types.ts";
import { cleanTemplates } from "./templates.ts";

const URL_RE = /https?:\/\/[^\s<>"')\]]+/gi;
const YT_RE = /^https?:\/\/(www\.|m\.)?(youtube\.com\/(watch\?|shorts\/|live\/)|youtu\.be\/)/i;

export function isYouTube(url: string): boolean {
  return YT_RE.test(url);
}

export function splitLinks(text: string): { youtube: string[]; articles: string[] } {
  const all = [...new Set((text.match(URL_RE) ?? []).map((u) => u.replace(/[.,;:!?]+$/, "")))];
  return {
    youtube: all.filter(isYouTube).slice(0, 3),
    articles: all.filter((u) => !isYouTube(u)).slice(0, 6),
  };
}

export const ALL_PLATFORMS: Platform[] = [
  "carousel",
  "pinterest",
  "thread",
  "reddit",
  "blog",
  "youtube",
  "ytScript",
  "shortScript",
  "adScript",
  "breakdown",
];

const PLATFORM_WORDS: [Platform, RegExp][] = [
  ["carousel", /\b(carousel|slides?)\b|\b(instagram|insta|ig)\b(?!\s*(reels?|stor(y|ies)|ads?)\b)/i],
  ["pinterest", /\b(pinterest|pins?)\b/i],
  ["thread", /\b(x|twitter|tweets?|thread)\b/i],
  ["reddit", /\breddit\b/i],
  ["blog", /\b(blog|article|seo post)\b/i],
  ["youtube", /\b(youtube description|yt description|video description)\b/i],
  ["ytScript", /\b(youtube script|yt script|video script|long[- ]form script)\b/i],
  ["shortScript", /\b(shorts?|reels?|tiktok) (script|video)\b|\b(short|reel) script\b/i],
  ["adScript", /\b(ad|advert|advertisement|ugc ad) script\b|\bvideo ad\b/i],
  ["breakdown", /\b(break ?down|analy[sz]e|analysis|dissect|study) (this |the )?(video|it)\b|\bbreakdown report\b/i],
];

/** Topic text with links, platform names and filler words removed. */
export function topicFrom(text: string): string {
  let rest = text.replace(URL_RE, " ").replace(/\b[a-z]+ (?:tone|voice)\b/gi, " ");
  for (const [, re] of PLATFORM_WORDS) rest = rest.replace(new RegExp(re.source, "gi"), " ");
  return rest
    .replace(/\b(description|thread|tweets?|script|report)\b/gi, " ")
    .replace(/[,;]+/g, " ")
    .replace(
      /\b(make|create|write|give me|turn|into|a|an|and|plus|for|post|posts|about|on|from|this|these|latest news|affiliate)\b/gi,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
}

/** Build a plan from the text box plus the dropdowns. No AI involved. */
export function planFromOptions(text: string, options: Options): Plan {
  const { youtube, articles } = splitLinks(text);
  return {
    ...options,
    outputs: options.outputs.length ? options.outputs : DEFAULT_OPTIONS.outputs,
    topic: topicFrom(text) || "Untitled",
    niche: "",
    youtubeUrls: youtube,
    articleUrls: articles,
    understood: "",
  };
}

/** Guess options from plain words. Used by "Fill from my sentence" when no AI is available. */
export function guessOptions(text: string, base: Options = DEFAULT_OPTIONS): Options {
  const words = text.replace(URL_RE, " ");
  let outputs = PLATFORM_WORDS.filter(([, re]) => re.test(words)).map(([p]) => p);
  // "all of it", "all platforms", "every social" = every POST type. Video scripts only when named.
  if (/\b(all|every)\b[^.]*\b(platforms?|socials?|social media|posts?|of it|of them)\b/i.test(words)) {
    outputs = [...new Set([...ALL_POSTS, ...outputs])];
  }
  if (outputs.length === 0) outputs = base.outputs;
  const tone = words.match(/\b([a-z]+) (?:tone|voice)\b/i)?.[1];
  const knownTone = TONES.find((t) => t.toLowerCase() === tone?.toLowerCase());
  const language = LANGUAGES.find((l) => new RegExp(`\\bin ${l}\\b`, "i").test(words));
  return {
    ...base,
    outputs,
    tone: knownTone ?? base.tone,
    language: language ?? base.language,
    affiliate: base.affiliate || /\b(affiliate|commission|amazon link|promo code)\b/i.test(words),
    sources: /\b(news|latest|today|this week)\b/i.test(words) ? "news" : base.sources,
  };
}

/** Kept for the free-text path: options guessed from words, then a plan. */
export function planLocally(text: string): Plan {
  return planFromOptions(text, guessOptions(text));
}

function pick<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  if (typeof v !== "string") return fallback;
  return allowed.find((a) => a.toLowerCase() === v.toLowerCase()) ?? fallback;
}

/** Merge the AI's reading of a sentence into the options. Links never come from the AI. */
export function mergePlan(local: Plan, raw: unknown): Plan {
  if (!raw || typeof raw !== "object") return local;
  const o = raw as Record<string, unknown>;
  const str = (v: unknown, max: number, fallback: string) =>
    typeof v === "string" && v.trim() ? v.trim().slice(0, max) : fallback;
  const outputs = Array.isArray(o.outputs)
    ? [...new Set(o.outputs.filter((x): x is Platform => ALL_PLATFORMS.includes(x as Platform)))]
    : [];
  const hasLinks = local.youtubeUrls.length + local.articleUrls.length > 0;
  return {
    ...local,
    topic: str(o.topic, 200, local.topic),
    niche: str(o.niche, 40, local.niche),
    tone: pick(o.tone, TONES, local.tone as (typeof TONES)[number]),
    style: pick(o.style, STYLES, local.style as (typeof STYLES)[number]),
    language: pick(o.language, LANGUAGES, local.language as (typeof LANGUAGES)[number]),
    outputs: outputs.length ? outputs : local.outputs,
    sources: hasLinks ? local.sources : o.findNews === true ? "news" : local.sources,
    affiliate: local.affiliate || o.affiliate === true,
    understood: str(o.understood, 300, ""),
  };
}

/** Clamp saved or edited options to allowed values. */
export function cleanOptions(raw: unknown): Options {
  const o = (raw && typeof raw === "object" ? raw : {}) as Partial<Options>;
  const d = DEFAULT_OPTIONS;
  const outputs = Array.isArray(o.outputs) ? o.outputs.filter((x) => ALL_PLATFORMS.includes(x)) : [];
  return {
    outputs: outputs.length ? [...new Set(outputs)] : d.outputs,
    sources: o.sources === "news" || o.sources === "none" ? o.sources : "auto",
    articles: typeof o.articles === "number" ? Math.min(6, Math.max(0, Math.round(o.articles))) : d.articles,
    daysBack: [1, 3, 7, 30].includes(o.daysBack as number) ? (o.daysBack as number) : d.daysBack,
    factCheck: o.factCheck === "strict" || o.factCheck === "off" ? o.factCheck : "normal",
    tone: typeof o.tone === "string" && o.tone.trim() ? o.tone.slice(0, 40) : d.tone,
    style: typeof o.style === "string" && o.style.trim() ? o.style.slice(0, 40) : d.style,
    length: o.length === "short" || o.length === "long" ? o.length : "medium",
    language: typeof o.language === "string" && o.language.trim() ? o.language.slice(0, 40) : d.language,
    affiliate: o.affiliate === true,
    templates: cleanTemplates(o.templates),
    variations: typeof o.variations === "number" ? Math.min(3, Math.max(1, Math.round(o.variations))) : 1,
    channel: isChannel(o.channel) ? o.channel : "none",
  };
}

const base = (o: Partial<Options>): Options => ({ ...DEFAULT_OPTIONS, ...o });

export const ALL_POSTS: Platform[] = ["carousel", "pinterest", "thread", "reddit", "blog"];
export const ALL_VIDEO: Platform[] = ["youtube", "ytScript", "shortScript", "adScript"];

export const BUILT_IN_RECIPES: Recipe[] = [
  {
    id: "news-explainer",
    name: "News explainer",
    note: "Latest news, 3 articles, strict fact check",
    builtIn: true,
    options: base({ outputs: ["carousel", "thread"], sources: "news", articles: 3, daysBack: 3, factCheck: "strict", style: "News" }),
  },
  {
    id: "affiliate-roundup",
    name: "Affiliate roundup",
    note: "No news search (cheap), friendly listicle with disclosure",
    builtIn: true,
    options: base({ outputs: ["pinterest", "blog", "carousel"], sources: "none", articles: 0, factCheck: "off", tone: "Friendly", style: "Listicle", affiliate: true }),
  },
  {
    id: "video-to-posts",
    name: "Video → posts",
    note: "Paste a YouTube link; turn it into posts",
    builtIn: true,
    options: base({ outputs: ["carousel", "pinterest", "thread", "blog"], sources: "auto", articles: 0, factCheck: "off" }),
  },
  {
    id: "study-video",
    name: "Study a video",
    note: "Paste a link; get the structure, hook and keywords",
    builtIn: true,
    options: base({ outputs: ["breakdown"], sources: "none", articles: 0, factCheck: "off" }),
  },
  {
    id: "short-script",
    name: "Shorts / Reels script",
    note: "Quick vertical video script, no research",
    builtIn: true,
    options: base({ outputs: ["shortScript"], sources: "none", articles: 0, factCheck: "off", tone: "Bold", length: "short" }),
  },
  {
    id: "ad-script",
    name: "Video ad",
    note: "Ad script with 3 hook options and disclosure",
    builtIn: true,
    options: base({ outputs: ["adScript"], sources: "none", articles: 0, factCheck: "off", tone: "Hype", style: "Review", affiliate: true, length: "short" }),
  },
  {
    id: "evergreen",
    name: "Evergreen tips (cheapest)",
    note: "No sources at all, carousel + pin",
    builtIn: true,
    options: base({ outputs: ["carousel", "pinterest"], sources: "none", articles: 0, factCheck: "off", style: "How-to" }),
  },
];

/** Rough cost so the owner can see what a run will spend. */
export function costHint(plan: Plan): { calls: number; level: "low" | "medium" | "high" } {
  const writes = (plan.outputs.includes("carousel") ? 1 : 0) + (plan.outputs.some((o) => !["carousel", "breakdown"].includes(o)) ? 1 : 0);
  const summaries = writes > 0 && plan.sources !== "none" ? 1 : 0;
  const videos = plan.youtubeUrls.length * ((plan.outputs.includes("breakdown") ? 1 : 0) + summaries);
  const calls = writes * Math.max(1, plan.variations || 1) + videos;
  const reading = writes > 0 ? (wantsNewsLike(plan) ? plan.articles : 0) + (plan.sources === "none" ? 0 : plan.articleUrls.length) : 0;
  const level = reading >= 5 || calls >= 7 ? "high" : reading >= 2 || calls >= 4 ? "medium" : "low";
  return { calls, level };
}

function wantsNewsLike(plan: Plan): boolean {
  if (plan.sources === "none" || plan.articles === 0) return false;
  return plan.sources === "news" || plan.youtubeUrls.length + plan.articleUrls.length === 0;
}

// --- Cleaning AI output ------------------------------------------------------

function strs(v: unknown, max: number, count: number): string[] {
  return Array.isArray(v)
    ? v
        .filter((x): x is string => typeof x === "string" && x.trim() !== "")
        .map((x) => x.trim().slice(0, max))
        .slice(0, count)
    : [];
}
function s(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}
function rows<K extends string>(v: unknown, keys: K[], max: number, count: number): Record<K, string>[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((x): x is Record<string, unknown> => !!x && typeof x === "object")
    .map((x) => Object.fromEntries(keys.map((k) => [k, s(x[k], max)])) as Record<K, string>)
    .filter((r) => keys.some((k) => r[k]))
    .slice(0, count);
}

/** Keep only the posts that were asked for, and only well-formed ones. */
export function normalizePosts(raw: unknown, wanted: Platform[]): Posts {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, Record<string, unknown> | undefined>;
  const posts: Posts = { checkBefore: s(o.checkBefore, 600) || "Read every post before you publish it." };
  if (wanted.includes("pinterest") && o.pinterest && s(o.pinterest.title, 100)) {
    posts.pinterest = {
      title: s(o.pinterest.title, 100),
      description: s(o.pinterest.description, 500),
      altText: s(o.pinterest.altText, 500),
      keywords: strs(o.pinterest.keywords, 40, 10),
    };
  }
  if (wanted.includes("thread") && o.thread) {
    const tweets = strs(o.thread.tweets, 280, 12);
    if (tweets.length) posts.thread = { tweets };
  }
  if (wanted.includes("reddit") && o.reddit && s(o.reddit.title, 300)) {
    posts.reddit = {
      title: s(o.reddit.title, 300),
      body: s(o.reddit.body, 6000),
      subreddits: strs(o.reddit.subreddits, 40, 5).map((r) => r.replace(/^\/?r\//, "")),
    };
  }
  if (wanted.includes("blog") && o.blog && s(o.blog.title, 120)) {
    posts.blog = {
      title: s(o.blog.title, 120),
      slug: s(o.blog.slug, 80)
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-+|-+$/g, ""),
      metaDescription: s(o.blog.metaDescription, 160),
      markdown: s(o.blog.markdown, 12000),
    };
  }
  if (wanted.includes("youtube") && o.youtube && s(o.youtube.title, 100)) {
    posts.youtube = {
      title: s(o.youtube.title, 100),
      description: s(o.youtube.description, 5000),
      tags: strs(o.youtube.tags, 40, 15),
    };
  }
  if (wanted.includes("ytScript") && o.ytScript) {
    const sections = rows(o.ytScript.sections, ["heading", "script", "visuals"], 3000, 15);
    if (sections.length) {
      posts.ytScript = {
        title: s(o.ytScript.title, 100),
        hook: s(o.ytScript.hook, 1000),
        sections,
        cta: s(o.ytScript.cta, 500),
        thumbnailText: s(o.ytScript.thumbnailText, 40),
      };
    }
  }
  if (wanted.includes("shortScript") && o.shortScript) {
    const beats = rows(o.shortScript.beats, ["time", "line", "onScreen"], 400, 20);
    if (beats.length) {
      posts.shortScript = {
        hook: s(o.shortScript.hook, 300),
        beats,
        cta: s(o.shortScript.cta, 300),
        caption: s(o.shortScript.caption, 2200),
      };
    }
  }
  if (wanted.includes("adScript") && o.adScript) {
    const beats = rows(o.adScript.beats, ["time", "line", "visual"], 400, 20);
    if (beats.length) {
      posts.adScript = {
        hookVariants: strs(o.adScript.hookVariants, 200, 5),
        beats,
        cta: s(o.adScript.cta, 300),
        disclosure: s(o.adScript.disclosure, 200),
      };
    }
  }
  return posts;
}

export function normalizeReport(raw: unknown): VideoReport {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const hook = (o.hook && typeof o.hook === "object" ? o.hook : {}) as Record<string, unknown>;
  const report: VideoReport = {
    title: s(o.title, 200) || "Untitled video",
    channel: s(o.channel, 100),
    format: s(o.format, 100),
    hook: { seconds: s(hook.seconds, 20), text: s(hook.text, 500), type: s(hook.type, 80), why: s(hook.why, 400) },
    structure: rows(o.structure, ["time", "section", "purpose"], 300, 20),
    tone: s(o.tone, 200),
    style: s(o.style, 200),
    pacing: s(o.pacing, 300),
    keywords: rows(o.keywords, ["word", "count"], 60, 20),
    ctas: strs(o.ctas, 300, 8),
    techniques: strs(o.techniques, 300, 12),
    copyThis: strs(o.copyThis, 300, 10),
    avoid: strs(o.avoid, 300, 8),
  };
  if (!report.hook.text && report.structure.length === 0) {
    throw new Error("Gemini couldn't break down that video. It may be private, too long, or not a video.");
  }
  return report;
}

/** Clean keyword sets coming from the browser before they reach a prompt. */
export function cleanKeywordMap(raw: unknown): Plan["keywords"] {
  if (!raw || typeof raw !== "object") return undefined;
  const out: NonNullable<Plan["keywords"]> = {};
  const list = (v: unknown, n: number) =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim() !== "").map((x) => x.trim().slice(0, 90)).slice(0, n) : [];
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!ALL_PLATFORMS.includes(k as Platform) || !v || typeof v !== "object") continue;
    const o = v as Record<string, unknown>;
    const primary = typeof o.primary === "string" ? o.primary.trim().slice(0, 90) : "";
    if (!primary) continue;
    out[k as Platform] = { primary, secondary: list(o.secondary, 15), hashtags: list(o.hashtags, 10), questions: list(o.questions, 8) };
  }
  return Object.keys(out).length ? out : undefined;
}
