// Live research sources: free suggestion endpoints + Reddit. Pure parsing + query planning (tested);
// the fetching happens in research.functions.ts. Unofficial endpoints: used slowly, for personal research.

export type SourceId = "google" | "youtube" | "amazon" | "reddit";

export const RESEARCH_SOURCES: { id: SourceId; name: string; what: string; cost: string }[] = [
  { id: "google", name: "Google suggestions", what: "What people type into Google", cost: "Free, no key" },
  { id: "youtube", name: "YouTube suggestions", what: "What people type into YouTube search", cost: "Free, no key" },
  { id: "amazon", name: "Amazon suggestions", what: "What shoppers type on Amazon (KDP, Associates)", cost: "Free, no key" },
  { id: "reddit", name: "Reddit questions", what: "Real questions and complaints in your niche", cost: "Free, no key" },
];

/** Paid tools with data access: slots for later, if the owner subscribes. */
export const PAID_SOURCES = [
  { name: "Exploding Topics", what: "Topics starting to grow" },
  { name: "Glimpse", what: "Google Trends with real volumes" },
  { name: "Semrush / Ahrefs", what: "Volume, difficulty, competitors" },
  { name: "AnswerThePublic", what: "Every question around a keyword" },
];

const ALPHA = "abcdefghijklmnopqrstuvwxyz".split("");

/** Which searches to send. Quick = modifiers; deep = modifiers + alphabet soup (research §1). */
export function planQueries(seedRaw: string, depth: "quick" | "deep"): string[] {
  const seed = seedRaw.trim().toLowerCase().replace(/\s+/g, " ").slice(0, 60);
  if (!seed) return [];
  const base = seed.replace(/\b20\d\d\b/, "").trim() || seed;
  const quick = [seed, `${base} for`, `${base} vs`, `best ${base}`, `how to ${base}`, `${base} without`, `why is my ${base}`, `${base} ideas`];
  const deep = [...quick, ...ALPHA.map((l) => `${base} ${l}`)];
  return [...new Set(depth === "deep" ? deep : quick)];
}

/** Google / YouTube (client=firefox): ["query", ["s1", "s2", ...]] */
export function parseSuggest(raw: unknown): string[] {
  if (!Array.isArray(raw) || !Array.isArray(raw[1])) return [];
  return (raw[1] as unknown[]).filter((x): x is string => typeof x === "string").map((x) => x.trim().toLowerCase()).filter(Boolean).slice(0, 20);
}

/** Amazon completion: { suggestions: [{ value }] } */
export function parseAmazon(raw: unknown): string[] {
  const s = (raw as { suggestions?: unknown })?.suggestions;
  if (!Array.isArray(s)) return [];
  return s.map((x) => (x && typeof x === "object" ? (x as { value?: unknown }).value : null)).filter((x): x is string => typeof x === "string").map((x) => x.trim().toLowerCase()).slice(0, 20);
}

export type RedditQuestion = { title: string; sub: string; comments: number; url: string };

const PAIN = /\?|\b(how|why|what|which|help|problem|issue|advice|recommend|worth it|anyone|struggl|hate|broken|stuck)\b/i;

/** Reddit search.json → threads that ask something or complain, most discussed first. */
export function parseReddit(raw: unknown): RedditQuestion[] {
  const children = (raw as { data?: { children?: unknown[] } })?.data?.children;
  if (!Array.isArray(children)) return [];
  return children
    .map((c) => (c && typeof c === "object" ? (c as { data?: Record<string, unknown> }).data : null))
    .filter((d): d is Record<string, unknown> => !!d && typeof d.title === "string" && d.over_18 !== true)
    .map((d) => ({
      title: String(d.title).slice(0, 200),
      sub: String(d.subreddit ?? ""),
      comments: Number(d.num_comments) || 0,
      url: typeof d.permalink === "string" ? `https://www.reddit.com${d.permalink}` : "",
    }))
    .filter((q) => PAIN.test(q.title))
    .sort((a, b) => b.comments - a.comments)
    .slice(0, 15);
}

/** Merge suggestions from many queries/sources: dedupe, drop the bare seed, keep where each came from. */
export function mergeSuggestions(lists: { source: SourceId; phrases: string[] }[], seed: string): { phrase: string; sources: SourceId[] }[] {
  const s = seed.trim().toLowerCase();
  const map = new Map<string, Set<SourceId>>();
  for (const l of lists)
    for (const p of l.phrases) {
      const k = p.replace(/\s+/g, " ").trim();
      if (!k || k === s || k.length > 90) continue;
      if (!map.has(k)) map.set(k, new Set());
      map.get(k)!.add(l.source);
    }
  // Phrases suggested by several sources first: stronger signal.
  return [...map.entries()].map(([phrase, src]) => ({ phrase, sources: [...src] })).sort((a, b) => b.sources.length - a.sources.length);
}
