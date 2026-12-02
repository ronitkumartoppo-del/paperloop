// Keyword engine: expand a seed with every modifier angle (docs/keyword-research.md), tag intent and type,
// score, cluster, and pick the best keywords for each platform. Pure code: free, offline, tested.
// Live autocomplete / Reddit mining (laptop) can add more candidates through `mergeCandidates`.
import type { Platform } from "./types.ts";

export type Intent = "informational" | "commercial" | "transactional" | "navigational";
export type KwType = "head" | "long-tail" | "pain-point" | "format" | "seasonal" | "question";
export type Angle =
  | "seed"
  | "numbers"
  | "question"
  | "preposition"
  | "adjective"
  | "audience"
  | "negative"
  | "comparison"
  | "format"
  | "freshness"
  | "pain"
  | "live"
  | "ai";

export type Candidate = {
  phrase: string;
  angle: Angle;
  intent: Intent;
  type: KwType;
  score: number;
  /** Rough topical group, used to keep one page per cluster and to give variations different keywords. */
  cluster: string;
  /** Optional numbers the owner typed in (no free source for these). */
  volume?: number;
  allintitle?: number;
};

export type PlatformKeywords = {
  primary: string;
  secondary: string[];
  hashtags: string[];
  questions: string[];
};

export type KeywordPlan = { seed: string; candidates: number; byPlatform: Partial<Record<Platform, PlatformKeywords>> };

const MOD = {
  numbers: ["3", "5", "7", "10"],
  // Only complete questions. Half-questions ("is a …", "can a …") need live autocomplete to finish them.
  questionPre: ["how to choose", "how to clean", "how to use", "why is my", "what is the best", "when to replace", "is it worth buying"],
  preposition: ["for", "with", "without", "vs", "like", "to"],
  adjectivePre: ["best", "cheap", "affordable", "budget", "top rated", "quiet", "energy efficient", "compact", "small", "large", "smart"],
  audience: ["for beginners", "for small kitchens", "for small spaces", "for families", "for students", "for seniors", "for busy moms", "for one person", "for apartments"],
  negative: ["mistakes", "mistakes to avoid", "problems", "not working", "to avoid", "without"],
  comparison: ["vs", "alternative", "alternatives", "or", "compared to"],
  format: ["checklist", "buying guide", "guide", "review", "reviews", "ideas", "examples", "template", "pdf", "comparison chart", "calculator", "spreadsheet", "notion template", "prompts"],
  pain: ["not heating", "smells", "too loud", "uneven", "problems", "issues"],
} as const;

const YEAR_RE = /\b20\d\d\b/;
const SEASONS = ["black friday", "christmas", "winter", "summer", "back to school", "new year", "wedding", "moving", "new home", "holiday", "gift"];
/** Seasons and life events worth a phrase each (research §4: freshness). */
const MOMENTS = ["for christmas", "for winter", "for a new home", "for moving", "wedding gift", "back to school", "black friday deals"];

function words(s: string): string[] {
  return s.toLowerCase().replace(/[^a-z0-9$\s'-]/g, " ").split(/\s+/).filter(Boolean);
}

export function normalizePhrase(s: string): string {
  return words(s).join(" ").slice(0, 90);
}

export function classifyIntent(p: string): Intent {
  if (/\b(buy|discount|coupon|deal|deals|price|prices|cheapest|download|template|pdf|sale|near me)\b/.test(p)) return "transactional";
  if (/\b(best|top|review|reviews|vs|versus|alternative|alternatives|compared|comparison|cheap|affordable|budget|worth it)\b/.test(p)) return "commercial";
  if (/\b(login|sign in|official site|customer service)\b/.test(p)) return "navigational";
  return "informational";
}

export function classifyType(p: string): KwType {
  const n = words(p).length;
  if (/\b(not working|not heating|problem|problems|issues|why is my|mistakes|avoid|smells|too loud|uneven)\b/.test(p)) return "pain-point";
  if (/^(how|why|what|which|is|can|does|when|should)\b/.test(p)) return "question";
  if (/\b(checklist|template|pdf|calculator|spreadsheet|examples|chart|notion)\b/.test(p)) return "format";
  if (YEAR_RE.test(p) || SEASONS.some((s) => p.includes(s))) return "seasonal";
  if (n <= 2) return "head";
  return "long-tail";
}

/** Higher = better bet for a new site: specific, clear intent, fresh, not a head term. */
export function scoreKeyword(p: string, opts: { affiliate?: boolean; year?: string } = {}): number {
  const n = words(p).length;
  const type = classifyType(p);
  const intent = classifyIntent(p);
  let s = 40;
  if (n >= 3) s += 10;
  if (n >= 4) s += 10;
  if (n >= 7) s -= 15;
  if (type === "head") s -= 30;
  if (type === "pain-point") s += 12;
  if (type === "question") s += 4;
  if (type === "format") s += 8;
  if (YEAR_RE.test(p)) s += 8;
  // The owner asked for this year ("oven 2026"): phrases that keep the year win.
  if (opts.year && p.includes(opts.year)) s += 14;
  if (/^\d+ best\b/.test(p)) s -= 4; // list-number variants are fine titles but weaker targets than "best X 2026"
  if (intent === "commercial") s += opts.affiliate ? 14 : 6;
  if (intent === "transactional") s += opts.affiliate ? 8 : 2;
  if (intent === "navigational") s -= 25;
  return Math.max(0, Math.min(100, s));
}

/** Keyword Golden Ratio: allintitle results ÷ monthly volume (volume must be ≤ 250). Under 0.25 = golden. */
export function kgr(allintitle: number, volume: number): { ratio: number | null; verdict: string } {
  if (!(volume > 0) || !(allintitle >= 0)) return { ratio: null, verdict: "Enter both numbers." };
  if (volume > 250) return { ratio: allintitle / volume, verdict: "Volume over 250: KGR doesn't apply. Treat as competitive." };
  const r = allintitle / volume;
  return { ratio: r, verdict: r < 0.25 ? "Golden: write it now." : r <= 1 ? "Possible: rank in time." : "Crowded: pick another." };
}

/** Research §4 forum mining: Reddit/Quora threads ranking for a query = an easy win. One-click checks. */
export function forumLinks(phrase: string): { label: string; url: string }[] {
  const q = (s: string) => `https://www.google.com/search?q=${encodeURIComponent(s)}`;
  return [
    { label: "Reddit threads", url: q(`site:reddit.com ${phrase}`) },
    { label: "Quora questions", url: q(`site:quora.com ${phrase}`) },
    { label: "What ranks now", url: q(phrase) },
  ];
}

export function allintitleLink(phrase: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(`allintitle:"${phrase}"`)}`;
}

function clusterOf(p: string, seedWords: Set<string>): string {
  const extra = words(p).filter((w) => !seedWords.has(w) && !/^\d+$/.test(w) && w.length > 2);
  const type = classifyType(p);
  if (type === "pain-point") return "problems";
  if (/\b(vs|versus|alternative|alternatives|compared|or)\b/.test(p)) return "comparisons";
  if (/\b(for)\b/.test(p)) return "audiences";
  if (type === "question") return "questions";
  if (type === "format") return "formats";
  if (/\b(best|top|cheap|affordable|budget|review|reviews)\b/.test(p)) return "buying";
  return extra[0] ?? "core";
}

function make(phrase: string, angle: Angle, seedWords: Set<string>, affiliate: boolean, year?: string): Candidate {
  const p = normalizePhrase(phrase);
  return { phrase: p, angle, intent: classifyIntent(p), type: classifyType(p), score: scoreKeyword(p, { affiliate, year }), cluster: clusterOf(p, seedWords) };
}

/** "an oven", "a blender". */
function article(noun: string): string {
  return /^[aeiou]/i.test(noun) ? `an ${noun}` : `a ${noun}`;
}
function plural(noun: string): string {
  const parts = noun.split(" ");
  const last = parts.pop()!;
  const pl = /(s|x|ch|sh)$/.test(last) ? `${last}es` : /[^aeiou]y$/.test(last) ? `${last.slice(0, -1)}ies` : `${last}s`;
  return [...parts, pl].join(" ");
}

/** Every modifier angle from the research, applied to the seed. */
export function expandKeywords(seedRaw: string, opts: { year?: number; affiliate?: boolean } = {}): Candidate[] {
  const seed = normalizePhrase(seedRaw);
  if (!seed) return [];
  const seedYear = seed.match(YEAR_RE)?.[0];
  const year = seedYear ?? String(opts.year ?? new Date().getFullYear());
  const base = seed.replace(YEAR_RE, "").replace(/\s+/g, " ").trim() || seed; // "oven 2026" → "oven"
  const sw = new Set(words(base));
  const aff = Boolean(opts.affiliate);
  const out: Candidate[] = [make(seed, "seed", sw, aff, seedYear)];
  const add = (p: string, a: Angle) => out.push(make(p, a, sw, aff, seedYear));
  const many = plural(base);

  for (const n of MOD.numbers) add(`${n} best ${many} ${year}`, "numbers");
  add(`best ${base} ${year}`, "seed");
  for (const q of MOD.questionPre) {
    if (q === "why is my") add(`why is my ${base} not heating`, "question");
    else if (q === "what is the best") add(`what is the best ${base} to buy in ${year}`, "question");
    else if (q === "is it worth buying") add(`is it worth buying ${article(base)}`, "question");
    else add(`${q} ${article(base)}`, "question");
  }
  for (const a of MOD.adjectivePre) add(`${a} ${base}`, "adjective");
  add(`best ${base} ${year}`, "freshness");
  for (const a of MOD.adjectivePre.slice(1, 7)) add(`${a} ${base} ${year}`, "freshness");
  for (const a of MOD.audience) {
    add(`best ${base} ${a}`, "audience");
    add(`best ${base} ${a} ${year}`, "audience");
  }
  for (const n of MOD.negative) if (n !== "without") add(`${base} ${n}`, "negative");
  add(`${base} buying mistakes to avoid`, "negative");
  for (const c of ["vs air fryer", "vs microwave", "alternatives"]) add(`${base} ${c}`, "comparison");
  for (const f of MOD.format) add(`${base} ${f}`, "format");
  add(`${base} buying guide ${year}`, "format");
  add(`${base} reviews ${year}`, "freshness");
  for (const p of MOD.pain) add(`${base} ${p}`, "pain");
  add(`${base} trends ${year}`, "freshness");
  add(`best ${base} deals black friday ${year}`, "freshness");
  for (const m of MOMENTS) add(m.startsWith("for") ? `best ${base} ${m} ${year}` : `${base} ${m} ${year}`, "freshness");
  return mergeCandidates(out, []);
}

/** Merge and dedupe; drop dangling fragments ("oven vs", "oven for") that need live autocomplete to finish. */
export function mergeCandidates(a: Candidate[], b: Candidate[]): Candidate[] {
  const seen = new Map<string, Candidate>();
  for (const c of [...a, ...b]) {
    if (/\b(vs|for|with|without|like|to|or|compared to)$/.test(c.phrase)) continue;
    const prev = seen.get(c.phrase);
    if (!prev || c.score > prev.score) seen.set(c.phrase, c);
  }
  return [...seen.values()].sort((x, y) => y.score - x.score);
}

export function toHashtag(phrase: string): string {
  const w = words(phrase).filter((x) => !/^\$/.test(x));
  return `#${w.join("").replace(/[^a-z0-9]/g, "")}`.slice(0, 30);
}

const LIMITS: Record<string, { secondary: number; hashtags: number; questions: number }> = {
  blog: { secondary: 6, hashtags: 0, questions: 5 },
  pinterest: { secondary: 7, hashtags: 0, questions: 0 },
  carousel: { secondary: 3, hashtags: 5, questions: 0 },
  thread: { secondary: 2, hashtags: 2, questions: 0 },
  reddit: { secondary: 3, hashtags: 0, questions: 2 },
  youtube: { secondary: 12, hashtags: 3, questions: 0 },
  ytScript: { secondary: 5, hashtags: 0, questions: 3 },
  shortScript: { secondary: 2, hashtags: 3, questions: 0 },
  adScript: { secondary: 2, hashtags: 0, questions: 0 },
};

/** The best keywords for one platform. `variation` shifts the primary so variations don't compete. */
export function pickForPlatform(cands: Candidate[], platform: Platform, variation = 0): PlatformKeywords {
  const lim = LIMITS[platform] ?? { secondary: 3, hashtags: 0, questions: 0 };
  const usable = cands.filter((c) => c.intent !== "navigational" && c.type !== "head");
  const visual = platform === "pinterest" || platform === "carousel" || platform === "thread" || platform === "shortScript" || platform === "adScript" || platform === "youtube";
  const prefer = (c: Candidate) => {
    let s = c.score;
    // Social and video platforms are browsed for buying ideas and lists, not "how to use" manuals.
    if (visual && (c.type === "question" || c.type === "pain-point") && platform !== "youtube") s -= 18;
    if (visual && c.intent === "commercial") s += 6;
    const n = words(c.phrase).length;
    if (platform === "pinterest" && /\b(ideas|best|for|guide)\b/.test(c.phrase)) s += 8;
    if (platform === "pinterest" && n >= 3 && n <= 6) s += 5;
    if ((platform === "carousel" || platform === "thread" || platform === "shortScript") && n <= 4) s += 8;
    if ((platform === "youtube" || platform === "ytScript") && (c.type === "question" || /\b(review|vs|best)\b/.test(c.phrase))) s += 6;
    if (platform === "blog" && c.type === "long-tail") s += 4;
    return s;
  };
  // Near-duplicates ("3 best ovens 2026" / "10 best ovens 2026") count once: keep the best-scoring one.
  const sigOf = (phrase: string) => words(phrase).filter((w) => !/^\d{1,2}$/.test(w)).map((w) => w.replace(/s$/, "")).sort().join(" ");
  const bySig = new Map<string, Candidate>();
  for (const c of [...usable].sort((a, b) => prefer(b) - prefer(a))) if (!bySig.has(sigOf(c.phrase))) bySig.set(sigOf(c.phrase), c);
  const ranked = [...bySig.values()];
  if (ranked.length === 0) return { primary: cands[0]?.phrase ?? "", secondary: [], hashtags: [], questions: [] };
  // Each variation leads with a different cluster's best keyword.
  const clusters = [...new Set(ranked.map((c) => c.cluster))];
  const lead = clusters[variation % clusters.length];
  const primary = ranked.find((c) => c.cluster === lead)!;
  const sameCluster = ranked.filter((c) => c.cluster === primary.cluster && c !== primary && (!visual || c.type !== "question"));
  const others = ranked.filter((c) => c.cluster !== primary.cluster && c.type !== "question" && c.type !== "pain-point");
  // Mix: up to half from the primary's own group, the rest from other groups, for wider reach.
  const half = Math.ceil(lim.secondary / 2);
  const secondary = [...sameCluster.slice(0, half), ...others, ...sameCluster.slice(half)].map((c) => c.phrase).slice(0, lim.secondary);
  const questions = ranked.filter((c) => c.type === "question" || c.type === "pain-point").map((c) => c.phrase).slice(0, lim.questions);
  // Hashtags come from short, real tag-like phrases, never from whole questions.
  const seedC = cands.filter((c) => c.angle === "seed").sort((a, b) => a.phrase.length - b.phrase.length)[0]?.phrase ?? primary.phrase;
  const baseWord = seedC.replace(YEAR_RE, "").trim();
  const yearTag = seedC.match(YEAR_RE)?.[0];
  const tagSource = [
    baseWord,
    yearTag ? `${baseWord} ${yearTag}` : "",
    `${baseWord} review`,
    `best ${baseWord}`,
    `${baseWord} tips`,
    ...ranked.filter((c) => words(c.phrase).length <= 3 && c.type !== "question").map((c) => c.phrase),
  ].filter(Boolean);
  const hashtags = [...new Set(tagSource.map(toHashtag).filter((t) => t.length > 2 && t.length <= 24))].slice(0, lim.hashtags);
  return { primary: primary.phrase, secondary, hashtags, questions };
}

export function planKeywords(seed: string, platforms: Platform[], cands: Candidate[], variation = 0): KeywordPlan {
  const byPlatform: KeywordPlan["byPlatform"] = {};
  for (const p of platforms) if (p !== "breakdown") byPlatform[p] = pickForPlatform(cands, p, variation);
  return { seed: normalizePhrase(seed), candidates: cands.length, byPlatform };
}

/** How each platform must use its keywords. Sent to the writer. */
export const PLATFORM_SEO_RULES: Partial<Record<Platform, string>> = {
  blog: "Primary keyword in the title, URL slug, meta description and first 100 words. Secondary keywords as H2s where natural. FAQ: each question as an H2/H3 with a crisp 2-sentence answer right under it (AEO). Never stuff: primary about 1 time per 150 words.",
  pinterest: "Pin title starts with the primary keyword. Description uses 3-5 of the secondary phrases naturally in full sentences. Alt text describes the image and includes the primary keyword. No hashtags in the title.",
  carousel: "Cover slide uses the primary keyword or a close variant. Caption opens with the primary keyword in the first line. End with the given hashtags only (3-5).",
  thread: "Tweet 1 includes the primary keyword naturally. Use at most the 2 given hashtags, in the last tweet only.",
  reddit: "Title includes the primary keyword as a real person would write it. No hashtags. No keyword stuffing; Reddit punishes it.",
  youtube: "Title starts with or contains the primary keyword. First 2 lines of the description repeat it naturally. Tags = the given keywords. Chapter names use secondary keywords.",
  ytScript: "Say the primary keyword out loud in the first 15 seconds. Use secondary keywords as section headings. Answer the given questions as sections.",
  shortScript: "Say the primary keyword in the first 3 seconds and show it as on-screen text. Caption starts with it; end the caption with the given hashtags.",
  adScript: "Name the primary keyword or product type in the hook.",
};

/** Apply an AI "sharpen" result: keep what it kept (if anything), add its new phrases, re-score everything locally. */
export function applySharpen(cands: Candidate[], keep: string[], add: string[], seed: string, affiliate = false): Candidate[] {
  const keepSet = new Set(keep);
  const kept = keep.length ? cands.filter((c) => keepSet.has(c.phrase) || c.angle === "seed") : cands;
  const sw = new Set(words(normalizePhrase(seed).replace(YEAR_RE, "")));
  const year = normalizePhrase(seed).match(YEAR_RE)?.[0];
  const added = add.map((p) => make(p, "ai", sw, affiliate, year));
  return mergeCandidates(kept, added);
}

/** Turn live suggestions (Google / YouTube / Amazon / Reddit) into scored candidates and merge them in. */
export function addLive(cands: Candidate[], phrases: string[], seed: string, affiliate = false): Candidate[] {
  const sw = new Set(words(normalizePhrase(seed).replace(YEAR_RE, "")));
  const year = normalizePhrase(seed).match(YEAR_RE)?.[0];
  // Real searches get a small bonus over generated guesses.
  const live = phrases.map((p) => {
    const c = make(p, "live", sw, affiliate, year);
    return { ...c, score: Math.min(100, c.score + 6) };
  });
  return mergeCandidates(cands, live);
}
