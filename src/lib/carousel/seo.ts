// SEO check: does each post actually use its keywords the way its platform needs? Pure code, tested.
import type { PlatformKeywords } from "./keywords.ts";
import type { Deck, Platform, Posts } from "./types.ts";

export type Check = { ok: boolean; label: string; detail?: string };
export type SeoReport = { platform: Platform; keyword: string; score: number; checks: Check[] };

const STOP = new Set(["the", "a", "an", "and", "or", "for", "to", "of", "in", "on", "with", "is", "are", "vs", "best"]);

function stem(w: string): string {
  return w.replace(/(ies)$/, "y").replace(/(es|s)$/, "");
}
function sig(phrase: string): string[] {
  return phrase
    .toLowerCase()
    .split(/[^a-z0-9$]+/)
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map(stem);
}

/** True when every meaningful word of the keyword appears in the text (plural-tolerant). */
export function mentions(text: string, keyword: string): boolean {
  const have = new Set(sig(text));
  const need = sig(keyword);
  return need.length > 0 && need.every((w) => have.has(w));
}

export function countMentions(text: string, keyword: string): number {
  const need = sig(keyword);
  if (need.length === 0) return 0;
  // Count windows of the text that contain all keyword words within a short span.
  const words = sig(text);
  let n = 0;
  for (let i = 0; i < words.length; i++) {
    const span = new Set(words.slice(i, i + need.length + 3));
    if (need.every((w) => span.has(w)) && words[i] === need[0]) n++;
  }
  return n;
}

function firstWords(text: string, n: number): string {
  return text.split(/\s+/).slice(0, n).join(" ");
}

function score(checks: Check[]): number {
  return checks.length ? Math.round((checks.filter((c) => c.ok).length / checks.length) * 100) : 0;
}

export function checkBlog(b: NonNullable<Posts["blog"]>, kw: PlatformKeywords): Check[] {
  const body = b.markdown;
  const words = body.split(/\s+/).length;
  const h2 = (body.match(/^##\s/gm) ?? []).length;
  const faq = /^#{2,3}\s.*\?\s*$/m.test(body);
  const uses = countMentions(body, kw.primary);
  const perHundred = words ? (uses / words) * 100 : 0;
  const secondaryUsed = kw.secondary.filter((s) => mentions(body, s)).length;
  return [
    { ok: mentions(b.title, kw.primary), label: "Keyword in title" },
    { ok: b.title.length <= 60, label: "Title under 60 characters", detail: `${b.title.length}/60` },
    { ok: mentions(b.slug.replace(/-/g, " "), kw.primary), label: "Keyword in URL slug" },
    { ok: mentions(b.metaDescription, kw.primary), label: "Keyword in meta description" },
    { ok: b.metaDescription.length > 0 && b.metaDescription.length <= 155, label: "Meta description length", detail: `${b.metaDescription.length}/155` },
    { ok: mentions(firstWords(body.replace(/^#.*$/gm, ""), 100), kw.primary), label: "Keyword in first 100 words" },
    { ok: h2 >= 3, label: "At least 3 H2 sections", detail: `${h2} found` },
    { ok: faq, label: "FAQ question headings (AEO)" },
    { ok: kw.secondary.length === 0 || secondaryUsed >= Math.min(2, kw.secondary.length), label: "Secondary keywords used", detail: `${secondaryUsed}/${kw.secondary.length}` },
    { ok: perHundred <= 2.5, label: "Not keyword-stuffed", detail: `keyword ~${uses}× in ${words} words` },
  ];
}

export function checkPin(p: NonNullable<Posts["pinterest"]>, kw: PlatformKeywords): Check[] {
  const used = kw.secondary.filter((s) => mentions(p.description, s)).length;
  return [
    { ok: mentions(firstWords(p.title, 7), kw.primary), label: "Title starts with the keyword" },
    { ok: p.title.length <= 100, label: "Title under 100 characters", detail: `${p.title.length}/100` },
    { ok: used >= Math.min(2, kw.secondary.length), label: "Search phrases in description", detail: `${used}/${kw.secondary.length}` },
    { ok: mentions(p.altText, kw.primary), label: "Keyword in alt text" },
    { ok: !/#\w/.test(p.title), label: "No hashtags in title" },
  ];
}

export function checkThread(t: NonNullable<Posts["thread"]>, kw: PlatformKeywords): Check[] {
  const all = t.tweets.join(" ");
  const tags = (all.match(/#\w+/g) ?? []).length;
  return [
    { ok: mentions(t.tweets[0] ?? "", kw.primary), label: "Keyword in the first tweet" },
    { ok: tags <= 2, label: "At most 2 hashtags", detail: `${tags} found` },
    { ok: t.tweets.every((x) => x.length <= 280), label: "Every tweet fits 280 characters" },
  ];
}

export function checkReddit(r: NonNullable<Posts["reddit"]>, kw: PlatformKeywords): Check[] {
  return [
    { ok: mentions(r.title, kw.primary), label: "Keyword in title" },
    { ok: !/#\w/.test(`${r.title} ${r.body}`), label: "No hashtags (Reddit)" },
    { ok: countMentions(r.body, kw.primary) <= 4, label: "Not keyword-stuffed" },
  ];
}

export function checkYoutube(y: NonNullable<Posts["youtube"]>, kw: PlatformKeywords): Check[] {
  const firstTwo = y.description.split(/\n/).slice(0, 2).join(" ");
  return [
    { ok: mentions(y.title, kw.primary), label: "Keyword in title" },
    { ok: y.title.length <= 70, label: "Title under 70 characters", detail: `${y.title.length}/70` },
    { ok: mentions(firstTwo, kw.primary), label: "Keyword in first 2 lines of description" },
    { ok: y.tags.some((t) => mentions(t, kw.primary)), label: "Keyword in tags" },
  ];
}

export function checkScriptHook(text: string, kw: PlatformKeywords, label: string): Check[] {
  return [{ ok: mentions(text, kw.primary), label }];
}

export function checkCarousel(d: Deck, kw: PlatformKeywords): Check[] {
  const cover = `${d.slides[0]?.title ?? ""} ${d.slides[0]?.body ?? ""}`;
  const firstLine = d.caption.split(/\n/)[0] ?? "";
  return [
    { ok: mentions(cover, kw.primary), label: "Keyword on the cover slide" },
    { ok: mentions(firstLine, kw.primary), label: "Keyword in caption's first line" },
    { ok: d.hashtags.length >= 3 && d.hashtags.length <= 5, label: "3-5 relevant hashtags", detail: `${d.hashtags.length} used` },
  ];
}

/** Score every post that came back. */
export function seoReports(posts: Posts | null, deck: Deck | null, kw: Partial<Record<Platform, PlatformKeywords>>): SeoReport[] {
  const out: SeoReport[] = [];
  const add = (platform: Platform, checks: Check[]) => {
    const k = kw[platform];
    if (k) out.push({ platform, keyword: k.primary, checks, score: score(checks) });
  };
  if (deck && kw.carousel) add("carousel", checkCarousel(deck, kw.carousel));
  if (posts?.pinterest && kw.pinterest) add("pinterest", checkPin(posts.pinterest, kw.pinterest));
  if (posts?.thread && kw.thread) add("thread", checkThread(posts.thread, kw.thread));
  if (posts?.reddit && kw.reddit) add("reddit", checkReddit(posts.reddit, kw.reddit));
  if (posts?.blog && kw.blog) add("blog", checkBlog(posts.blog, kw.blog));
  if (posts?.youtube && kw.youtube) add("youtube", checkYoutube(posts.youtube, kw.youtube));
  if (posts?.ytScript && kw.ytScript) add("ytScript", checkScriptHook(`${posts.ytScript.title} ${posts.ytScript.hook}`, kw.ytScript, "Keyword said in the first 15 seconds"));
  if (posts?.shortScript && kw.shortScript)
    add("shortScript", [
      ...checkScriptHook(`${posts.shortScript.hook} ${posts.shortScript.beats[0]?.line ?? ""}`, kw.shortScript, "Keyword in the first 3 seconds"),
      { ok: mentions(posts.shortScript.caption.split(/\n/)[0] ?? "", kw.shortScript.primary), label: "Caption starts with the keyword" },
    ]);
  if (posts?.adScript && kw.adScript) add("adScript", checkScriptHook(posts.adScript.hookVariants.join(" "), kw.adScript, "Keyword or product type in the hooks"));
  return out;
}
