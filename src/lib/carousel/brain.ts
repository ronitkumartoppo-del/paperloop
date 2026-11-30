// Pure helpers for the brain (no network), so they can be tested.
import type { Plan, Platform, Posts } from "./types.ts";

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

const PLATFORM_WORDS: [Platform, RegExp][] = [
  ["carousel", /\b(carousel|instagram|insta|ig|slides?)\b/i],
  ["pinterest", /\b(pinterest|pins?)\b/i],
  ["thread", /\b(x|twitter|tweets?|thread)\b/i],
  ["reddit", /\breddit\b/i],
  ["blog", /\b(blog|article|seo post)\b/i],
  ["youtube", /\b(youtube description|yt description|video description|youtube)\b/i],
];

/** Guess a plan without AI. Used as a fallback and to double-check the AI's plan. */
export function planLocally(text: string): Plan {
  const { youtube, articles } = splitLinks(text);
  const words = text.replace(URL_RE, " ");
  let outputs = PLATFORM_WORDS.filter(([, re]) => re.test(words)).map(([p]) => p);
  // "youtube" only counts as an output when they ask for a description, not when they paste a video.
  if (youtube.length && !/description/i.test(words)) outputs = outputs.filter((p) => p !== "youtube");
  if (outputs.length === 0) outputs = ["carousel", "pinterest", "thread"];
  const tone = words.match(/\b([a-z]+) (?:tone|voice)\b/i)?.[1];
  let rest = words.replace(/\b[a-z]+ (?:tone|voice)\b/gi, " ");
  for (const [, re] of PLATFORM_WORDS) rest = rest.replace(new RegExp(re.source, "gi"), " ");
  const topic = rest
    .replace(/\b(description|thread|tweets?)\b/gi, " ")
    .replace(/[,;]+/g, " ")
    .replace(/\b(make|create|write|give me|turn|into|a|an|and|plus|for|post|posts|about|on|from|this|these|latest news)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
  return {
    topic: topic || "Untitled",
    niche: "",
    tone: tone ? `${tone}, specific, short sentences.` : "Calm, specific, short sentences.",
    outputs,
    findNews: youtube.length === 0 && articles.length === 0,
    youtubeUrls: youtube,
    articleUrls: articles,
    affiliate: /\b(affiliate|commission|amazon link|promo code)\b/i.test(words),
    understood: "",
  };
}

const ALL: Platform[] = ["carousel", "pinterest", "thread", "reddit", "blog", "youtube"];

/** Merge the AI's plan with what we can see for certain (links are never taken from the AI). */
export function mergePlan(local: Plan, raw: unknown): Plan {
  if (!raw || typeof raw !== "object") return local;
  const o = raw as Record<string, unknown>;
  const str = (v: unknown, max: number, fallback: string) =>
    typeof v === "string" && v.trim() ? v.trim().slice(0, max) : fallback;
  const outputs = Array.isArray(o.outputs)
    ? [...new Set(o.outputs.filter((x): x is Platform => ALL.includes(x as Platform)))]
    : [];
  return {
    ...local,
    topic: str(o.topic, 200, local.topic),
    niche: str(o.niche, 40, local.niche),
    tone: str(o.tone, 200, local.tone),
    outputs: outputs.length ? outputs : local.outputs,
    findNews: local.youtubeUrls.length + local.articleUrls.length > 0 ? false : o.findNews !== false,
    affiliate: local.affiliate || o.affiliate === true,
    understood: str(o.understood, 300, ""),
  };
}

function strs(v: unknown, max: number, count: number): string[] {
  return Array.isArray(v)
    ? v.filter((x): x is string => typeof x === "string" && x.trim() !== "").map((x) => x.trim().slice(0, max)).slice(0, count)
    : [];
}
function s(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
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
      slug: s(o.blog.slug, 80).toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, ""),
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
  return posts;
}
