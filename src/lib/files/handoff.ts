// "Make it in your own app" hand-off: Paperloop writes the prompt, you make the picture in ChatGPT / Grok / Gemini
// with your subscription, Paperloop picks the download up. Pure + tested.

export type SiteId = "chatgpt" | "grok" | "gemini";
export const HANDOFF_SITES: { id: SiteId; name: string; url: string; tip: string }[] = [
  { id: "chatgpt", name: "ChatGPT", url: "https://chatgpt.com/", tip: "Paste, send, then click the picture → download" },
  { id: "grok", name: "Grok", url: "https://grok.com/", tip: "Paste, send, then hover the picture → download" },
  { id: "gemini", name: "Gemini", url: "https://gemini.google.com/app", tip: "Paste, send, then click the picture → download (full size)" },
];

export const IMAGE_EXT = /\.(png|jpe?g|webp)$/i;
const PARTIAL = /\.(crdownload|part|tmp|download)$/i;

/** Prompt for a chat app: picture only, no words (Paperloop adds the headline), right shape. */
export function handoffPrompt(base: string, width: number, height: number): string {
  const g = (a: number, b: number): number => (b ? g(b, a % b) : a);
  const d = g(width, height) || 1;
  const shape = width === height ? "square" : width > height ? "landscape (wide)" : "portrait (tall)";
  return [
    `Create an image. ${base.trim()}`,
    `Aspect ratio ${width / d}:${height / d}, ${shape}.`,
    "IMPORTANT: no text, no letters, no words, no logos, no watermark anywhere in the image. Leave clean space for a headline.",
  ].join("\n");
}

export type FileInfo = { name: string; mtimeMs: number; size: number };

/** Newest finished image saved after `since` (ms). Ignores half-downloaded files and huge files. */
export function pickNewest(files: FileInfo[], since: number, maxBytes = 25 * 1024 * 1024): FileInfo | null {
  const ok = files.filter((f) => IMAGE_EXT.test(f.name) && !PARTIAL.test(f.name) && f.mtimeMs >= since && f.size > 0 && f.size <= maxBytes);
  ok.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return ok[0] ?? null;
}

export function mimeOf(name: string): string {
  const e = name.toLowerCase().split(".").pop();
  return e === "png" ? "image/png" : e === "webp" ? "image/webp" : "image/jpeg";
}

// --- Daily counter per app (default 25 each) -----------------------------------------

export type HandoffUse = { day: string; chatgpt: number; grok: number; gemini: number };
export const DEFAULT_DAILY_LIMIT = 25;

export function todayKey(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Counts reset on a new local day. */
export function todayUse(u: HandoffUse | undefined, d = new Date()): HandoffUse {
  const day = todayKey(d);
  return u && u.day === day ? u : { day, chatgpt: 0, grok: 0, gemini: 0 };
}

export function bump(u: HandoffUse | undefined, site: SiteId, d = new Date()): HandoffUse {
  const t = todayUse(u, d);
  return { ...t, [site]: t[site] + 1 };
}

/** The app with the most room left today (spreads work across your three subscriptions). */
export function roomiest(u: HandoffUse | undefined, limit = DEFAULT_DAILY_LIMIT, d = new Date()): SiteId | null {
  const t = todayUse(u, d);
  const left = HANDOFF_SITES.map((s) => ({ id: s.id, left: limit - t[s.id] })).filter((x) => x.left > 0);
  left.sort((a, b) => b.left - a.left);
  return left[0]?.id ?? null;
}

// --- Research hand-off: question out, answer back in ----------------------------------

export function researchPrompt(seed: string, platforms: string[]): string {
  return [
    `I'm planning content about "${seed.trim()}" for ${platforms.length ? platforms.join(", ") : "Pinterest, Instagram, YouTube and a blog"}.`,
    "Search the web now (use live results, not memory) and answer in EXACTLY this format, plain text, no extra commentary:",
    "",
    "KEYWORDS:",
    "- (25 search phrases real people type, mixing buyer, how-to, comparison and long-tail; one per line)",
    "QUESTIONS:",
    "- (10 real questions or complaints people post on Reddit / forums; one per line)",
    "TRENDS:",
    "- (5 things changing right now, each with the source site in brackets)",
    "",
    "Do not invent numbers. If unsure, leave it out.",
  ].join("\n");
}

const clean = (s: string) =>
  s
    .replace(/^\s*(?:[-*•–]|\d+[.)])\s*/, "")
    .replace(/\*\*/g, "")
    .replace(/^["“']|["”']$/g, "")
    .trim();

/** Reads a pasted AI answer (our format, or any bullet list) into keywords / questions / trends. */
export function parseResearchAnswer(text: string): { keywords: string[]; questions: string[]; trends: string[] } {
  const out = { keywords: [] as string[], questions: [] as string[], trends: [] as string[] };
  let bucket: keyof typeof out = "keywords";
  for (const raw of String(text ?? "").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const head = line.replace(/[*#:]/g, "").trim().toLowerCase();
    if (/^(keywords?|search phrases?)$/.test(head)) (bucket = "keywords");
    else if (/^(questions?|complaints?|pain points?)$/.test(head)) (bucket = "questions");
    else if (/^(trends?|what'?s changing)$/.test(head)) (bucket = "trends");
    else {
      const v = clean(line);
      if (v.length < 3 || v.length > (bucket === "trends" ? 240 : 120)) continue;
      const to: keyof typeof out = bucket === "keywords" && /\?$/.test(v) ? "questions" : bucket;
      if (!out[to].some((x) => x.toLowerCase() === v.toLowerCase())) out[to].push(v);
    }
  }
  out.keywords = out.keywords.slice(0, 60);
  out.questions = out.questions.slice(0, 30);
  out.trends = out.trends.slice(0, 15);
  return out;
}
