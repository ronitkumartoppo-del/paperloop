import { clampCount, cleanHandle } from "@/lib/carousel/compose";
import type { Brief, MemoryRow } from "@/lib/carousel/types";

export function buildSystemPrompt(): string {
  return [
    "You write faceless Instagram carousels.",
    "Voice: specific, calm, short sentences. No emoji. No hashtags inside the caption.",
    "No fake personal stories. No faces. No medical diagnosis, no cure claims, no legal advice.",
    "Do not invent statistics, dates, quotes, dollar figures, or named incidents.",
    "If a number was not supplied, leave it out.",
    "If the topic is news, mark claims as reported and do not add unverified detail.",
    "Do not say a bot will DM anyone. The account replies by hand or with a saved reply.",
    "The first slide is the hook and names the topic. The last slide asks people to save the post and comment one keyword.",
    "Return only JSON, no markdown.",
  ].join(" ");
}

export function buildUserPrompt(brief: Brief, memory: MemoryRow[], research: boolean): string {
  const count = clampCount(brief.slideCount);
  const handle = cleanHandle(brief.handle);
  const history =
    memory.length === 0
      ? "No past posts yet."
      : memory
          .slice(0, 8)
          .map((m) => {
            const saveRate = m.reach > 0 ? Math.round((m.saves / m.reach) * 100) : 0;
            return `- ${m.format}: “${m.topic.slice(0, 80)}” reach ${m.reach}, saves ${m.saves} (${saveRate}%), shares ${m.shares}, comments ${m.comments}`;
          })
          .join("\n");

  return [
    `Niche: ${brief.niche || "general"}`,
    `Format: ${brief.format}`,
    `Handle: ${handle ? "@" + handle : "(none)"}`,
    `Voice notes: ${brief.voice.slice(0, 300) || "none"}`,
    `Slide count: ${count}`,
    `Topic: ${brief.topic.trim()}`,
    research
      ? "Research is on. Use web search if it is available. Only include a fact you can attach to a source name in postingNote. If search is unavailable, do not invent the gap."
      : "Research is off. Structure the idea. Do not pretend you looked it up.",
    brief.competitor.trim()
      ? `A competitor caption the user pasted, for angle only — do not copy phrasing:\n${brief.competitor.trim().slice(0, 700)}`
      : "No competitor caption.",
    "Past performance on this account:",
    history,
    "Prefer formats that earned saves. Do not repeat a topic already listed.",
    "",
    "JSON schema:",
    JSON.stringify({
      slides: [
        { role: "cover", kicker: "short label", title: "hook", body: "one or two lines" },
        { role: "point", kicker: "short label", title: "slide title", body: "two short sentences" },
        { role: "close", kicker: "Save this", title: "Comment KEYWORD", body: "save plus comment, no bot claim" },
      ],
      caption: "caption without hashtags",
      hashtags: ["#example"],
      firstComment: "optional source line or extra note",
      dmKeyword: "ONEWORD",
      dmMessage: "message a human can paste into replies or ManyChat",
      postingNote: "what to double-check before posting, including source names if any",
    }),
  ].join("\n");
}
