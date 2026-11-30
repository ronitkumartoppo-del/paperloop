// Ready-made structures for every kind of output. The first template of each kind is the default.
// `guide` is what the writer is told; keep it short and concrete.
import type { FormatId, Platform } from "./types.ts";

export type Template = { id: string; name: string; guide: string; format?: FormatId };

export const TEMPLATES: Record<Platform, Template[]> = {
  carousel: [
    { id: "tips", name: "Numbered tips", format: "list", guide: "Cover hook, then one tip per slide (number them), then a save/comment close." },
    { id: "explainer", name: "Explainer", format: "breakdown", guide: "Hook, what it is, why it matters, how it works, what to do, close." },
    { id: "myth", name: "Myth vs fact", format: "myth", guide: "Each middle slide: the myth in the title, the fact in the body." },
    { id: "story", name: "Story arc", format: "story", guide: "Setup, the obvious take, the turn, the cost, the lesson." },
    { id: "news", name: "News brief", format: "news", guide: "What happened, what is confirmed, what is only reported, why it matters, what to watch." },
    { id: "compare", name: "This vs that", format: "breakdown", guide: "Two options side by side: price, best for, catch, verdict." },
  ],
  pinterest: [
    { id: "keyword", name: "Keyword-first", guide: "Title starts with the main search phrase. Description answers the search in 2-3 sentences." },
    { id: "howto", name: "How-to pin", guide: "Title promises a result ('How to …'). Description lists the steps briefly." },
    { id: "list", name: "List pin", guide: "Title with a number ('7 …'). Description teases the best items." },
    { id: "product", name: "Product pin", guide: "Title names the product type and who it is for. Description: benefit, use case, disclosure if affiliate." },
  ],
  thread: [
    { id: "tips", name: "Hook + numbered tips", guide: "Tweet 1 is a hook with a promise. Then one tip per tweet, numbered. Last tweet: recap + follow." },
    { id: "contrarian", name: "Contrarian take", guide: "Tweet 1 challenges a common belief. Then the reasons, then the better approach." },
    { id: "story", name: "Mini story", guide: "Tweet 1 sets the scene, then the problem, the turn, the lesson. No fake personal claims." },
    { id: "resources", name: "Resource list", guide: "Tweet 1 promises a list. Each tweet: one tool or resource and why it is useful." },
    { id: "single", name: "Single post", guide: "Only ONE tweet under 270 characters. Return tweets as a list with one item." },
  ],
  reddit: [
    { id: "guide", name: "Helpful guide", guide: "Plain title. Body is a genuinely useful write-up with headings or bullets. No links unless essential." },
    { id: "question", name: "Ask the community", guide: "Title is a real question. Body gives context and what you already know." },
    { id: "compare", name: "Comparison write-up", guide: "Title compares options. Body: criteria, pros/cons each, who should pick which." },
  ],
  blog: [
    { id: "howto", name: "How-to guide", guide: "Intro with the result, numbered steps with H2s, common mistakes, FAQ, conclusion." },
    { id: "listicle", name: "Listicle", guide: "Intro, one H2 per item with a short paragraph, quick comparison, conclusion." },
    { id: "roundup", name: "Product roundup (affiliate)", guide: "Intro, quick picks table in markdown, one H2 per product (best for, pros, cons), buying guide, FAQ, disclosure at top." },
    { id: "versus", name: "X vs Y comparison", guide: "Intro, comparison table, H2 per criterion, verdict by use case, FAQ." },
    { id: "ultimate", name: "Ultimate guide", guide: "Long-form: what it is, why, how, tools, mistakes, FAQ. Use H2/H3 headings." },
  ],
  youtube: [
    { id: "seo", name: "SEO standard", guide: "First 2 lines restate the title's promise with the main keyword. Then summary, links placeholder, hashtags." },
    { id: "chapters", name: "Chapters first", guide: "Short hook line, then timestamp chapters (0:00 Intro …) as placeholders, then summary." },
  ],
  ytScript: [
    { id: "tutorial", name: "Tutorial", guide: "Hook with the end result, quick credibility line (no fake claims), steps as sections, recap, CTA." },
    { id: "countdown", name: "Countdown list", guide: "Hook, items from least to best, keep the best for last (open loop), recap, CTA." },
    { id: "review", name: "Review", guide: "Hook verdict tease, what it is, test criteria, pros, cons, who it is for, verdict, CTA." },
    { id: "explainer", name: "Explainer / documentary", guide: "Cold open question, context, 3 acts building to an answer, takeaway, CTA." },
  ],
  shortScript: [
    { id: "hvc", name: "Hook → value → CTA", guide: "2-second hook, one clear value point in 3-4 beats, quick CTA. Under 35 seconds." },
    { id: "tips3", name: "3 quick tips", guide: "Hook, tip 1, tip 2, tip 3 (best last), CTA. Under 40 seconds." },
    { id: "myth", name: "Myth bust", guide: "Hook states the myth, 'actually…', the fact, one proof, CTA." },
    { id: "pov", name: "POV / relatable", guide: "On-screen 'POV:' setup, relatable moment, twist or tip, CTA." },
  ],
  adScript: [
    { id: "pas", name: "Problem → agitate → solve", guide: "Name the pain, make it felt, show the product as the fix, proof (only real), CTA." },
    { id: "demo", name: "Before / after demo", guide: "Show the before, the product in use, the after. Claims only if true and shown." },
    { id: "ugc", name: "UGC-style (no fake reviews)", guide: "Casual creator-style talk to camera. Never invent a testimonial or results." },
    { id: "list", name: "Reasons list", guide: "Hook, 3 reasons to try it, CTA." },
  ],
  breakdown: [{ id: "full", name: "Full breakdown", guide: "Hook, timed structure, tone, keywords, techniques." }],
};

export function templateFor(kind: Platform, id: string | undefined): Template {
  const list = TEMPLATES[kind];
  return list.find((t) => t.id === id) ?? list[0];
}

/** Keep only known template ids. */
export function cleanTemplates(raw: unknown): Partial<Record<Platform, string>> {
  if (!raw || typeof raw !== "object") return {};
  const out: Partial<Record<Platform, string>> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const list = TEMPLATES[k as Platform];
    if (list && typeof v === "string" && list.some((t) => t.id === v)) out[k as Platform] = v;
  }
  return out;
}
