import type { Brief, Deck, Fact, FormatId, Slide, SlideRole } from "./types.ts";

const HANDLE_RE = /^[A-Za-z0-9._]{0,30}$/;

export function cleanHandle(raw: string): string {
  const trimmed = raw.trim().replace(/^@/, "");
  return HANDLE_RE.test(trimmed) ? trimmed : "";
}

export function clampCount(n: number): number {
  if (!Number.isFinite(n)) return 7;
  return Math.min(8, Math.max(5, Math.round(n)));
}

function clip(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return clean.slice(0, max - 1).trimEnd() + "…";
}

function keywordFor(niche: string, topic: string): string {
  const n = niche.toLowerCase();
  if (n.includes("skin")) return "ROUTINE";
  if (n.includes("money") || n.includes("financ")) return "FINE";
  if (n.includes("news")) return "SOURCE";
  if (n.includes("habit")) return "HABIT";
  if (n.includes("tech")) return "PATCH";
  const word = topic
    .replace(/[^a-zA-Z\s]/g, " ")
    .split(/\s+/)
    .find((w) => w.length >= 5);
  return (word ?? "NOTES").toUpperCase().slice(0, 12);
}

function tagsFor(niche: string, format: FormatId): string[] {
  const base = ["#faceless", "#carousel"];
  const n = niche.toLowerCase();
  if (n.includes("skin")) return ["#skincaretips", "#sunscreen", "#skincareroutine", "#facelesscreator", ...base];
  if (n.includes("money") || n.includes("financ"))
    return ["#personalfinance", "#moneyexplained", "#learnfinance", ...base];
  if (n.includes("news")) return ["#newsexplained", "#media", "#readthesource", ...base];
  if (n.includes("habit")) return ["#habits", "#systems", "#selfimprovement", ...base];
  if (n.includes("tech")) return ["#techexplained", "#ai", "#buildinpublic", ...base];
  if (format === "list") return ["#savethis", "#checklist", ...base];
  return base;
}

function point(kicker: string, title: string, body: string): Slide {
  return { role: "point", kicker, title, body };
}

function slidesFor(brief: Brief, keyword: string): Slide[] {
  const topic = clip(brief.topic, 140);
  const count = clampCount(brief.slideCount);
  const pool: Slide[] = [];

  if (brief.format === "news") {
    pool.push(
      point("What happened", "Separate the headline from the briefing", `Start here, and only here: ${topic}`),
      point("The trap", "A loud headline is not a fact sheet", "If a detail is not in a source you can name, it does not belong on a slide."),
      point("Ask this", "Who reported it, and who just repeated it?", "Put the outlet in the caption. Screenshots of tweets are not a source."),
      point("Still fuzzy", "Label the unknown out loud", "Write “reported” when it is reported. Write “unclear” when it is unclear."),
      point("Before you post", "Would you still share it if the shocking line was false?", "If the post collapses without the unverified bit, cut the bit."),
    );
  } else if (brief.format === "myth") {
    pool.push(
      point("The myth", "The version that gets repeated", `People say this about ${topic}. Most of that sentence is a shortcut.`),
      point("Why it sticks", "It is simple, and simple travels", "A wrong rule of thumb beats a careful paragraph — unless you show the careful version just as plainly."),
      point("The fact", "Narrower, and more useful", "Keep the part you can explain in one breath. Drop the absolute."),
      point("Do this instead", "One change, not a new personality", "Swap the myth for a single habit you can do today. Name the exception."),
      point("Still not advice", "You know your case. A carousel does not.", "If this is health, money, or law, check a primary source before you act."),
    );
  } else if (brief.format === "list") {
    pool.push(
      point("01", "Name the actual problem", topic),
      point("02", "Cut one step people do out of habit", "If it does not change the result, it is decoration."),
      point("03", "Do the step that is boring and specific", "Write the amount, the order, or the time. Vague lists do not get saved."),
      point("04", "Notice the failure mode", "What does it look like when this goes wrong? Say that, so people recognize it."),
      point("05", "Stop while it still works", "More steps feel thorough. They also get skipped. End when the next step is optional."),
    );
  } else if (brief.format === "story") {
    pool.push(
      point("The setup", topic, "Hold the ending. The first slide only has to make the stakes obvious."),
      point("The obvious take", "The version everyone already believes", "Say it fairly. If you mock it, nobody trusts the turn."),
      point("The turn", "The detail that changes the meaning", "One concrete mechanism beats three adjectives."),
      point("The cost", "Who pays if the obvious take wins?", "Money, time, trust, or a bad habit. Pick one."),
      point("The closer", "What you want them to remember tomorrow", "One sentence. If it needs a footnote, it is not the closer."),
    );
  } else {
    pool.push(
      point("The short version", "Say it in one line before you explain it", topic),
      point("What people mix up", "Two things that look the same and are not", "Name both. Say which one this post is actually about."),
      point("Why it happens", "A cause, not a vibe", "Order, amount, timing, or incentive. Pick the real lever."),
      point("What to try", "A small test, not a new life", "One change you can check the next time, not a 12-step ritual."),
      point("What to ignore", "Advice that sounds smart and wastes a week", "If it needs a new product before it needs a new order, be suspicious."),
    );
  }

  const cover: Slide = {
    role: "cover",
    kicker: brief.niche.toUpperCase().slice(0, 18) || "NOTES",
    title: topic,
    body:
      brief.format === "news"
        ? "Swipe before you repost it. A headline is not a briefing."
        : "Swipe for the version worth saving.",
  };

  const close: Slide = {
    role: "close",
    kicker: "Save this",
    title: `Comment ${keyword}`,
    body: "Save the post. Comment the word if you want the notes. Reply by hand, or with a saved reply — nothing here DMs people for you.",
  };

  const middles = pool.slice(0, Math.max(3, count - 2));
  return [cover, ...middles, close].slice(0, count);
}

export function composeLocal(brief: Brief): Deck {
  const topic = brief.topic.trim();
  const keyword = keywordFor(brief.niche, topic);
  const slides = slidesFor({ ...brief, topic }, keyword);
  const handle = cleanHandle(brief.handle);
  const who = handle ? `@${handle}` : "this page";

  const caption = [
    topic,
    "",
    brief.format === "news"
      ? "This draft does not add facts that were not in the headline. If you publish news, put the source in the caption and mark anything unconfirmed."
      : `A plain breakdown from ${who}. Not a personal story, and not a substitute for a real source if the topic is health, money, or law.`,
    "",
    `Comment ${keyword} and the notes are yours — sent back by a person, or a saved reply you set up yourself.`,
    "",
    "Save it if you will actually use it.",
  ].join("\n");

  const competitor = brief.competitor.trim();
  const postingNote = competitor
    ? `On-device draft. Someone else's caption is in your notes — do not paraphrase it line for line. Narrow the angle or disagree. Add a Gemini key if you want the wording rewritten.`
    : "On-device draft from your headline. It does not search the web. Add a Gemini key when you want researched copy.";

  return {
    slides,
    caption,
    hashtags: tagsFor(brief.niche, brief.format),
    firstComment: brief.sources.length
      ? `Sources:\n${brief.sources.map((a) => `${a.site} — ${a.url}`).join("\n")}`
      : `Keyword ${keyword}. Put the source link here if this is news.`,
    dmKeyword: keyword,
    dmMessage: `Hey — here are the notes on “${clip(topic, 80)}”.\n\nI don't auto-send these. If you're setting this up in ManyChat's free plan, this is the message body.\n\n1. The point of the post\n2. The one thing to try\n3. What I would not bother with\n\nThat's the whole thing.`,
    postingNote,
  };
}

export function normalizeDeck(raw: unknown, fallbackCount: number): Deck {
  if (!raw || typeof raw !== "object") throw new Error("The model did not return a carousel.");
  const o = raw as Record<string, unknown>;
  const slidesIn = Array.isArray(o.slides) ? o.slides : [];
  const slides: Slide[] = [];
  for (const item of slidesIn) {
    if (!item || typeof item !== "object") continue;
    const s = item as Record<string, unknown>;
    const role: SlideRole = s.role === "cover" || s.role === "close" ? s.role : "point";
    const title = clip(typeof s.title === "string" ? s.title : "", 140);
    if (!title) continue;
    slides.push({
      role,
      kicker: clip(typeof s.kicker === "string" ? s.kicker : "", 28) || "Note",
      title,
      body: clip(typeof s.body === "string" ? s.body : "", 280),
    });
    if (slides.length >= 8) break;
  }
  if (slides.length < 4) throw new Error("The model returned too few slides. Try again.");
  slides[0] = { ...slides[0], role: "cover" };
  slides[slides.length - 1] = { ...slides[slides.length - 1], role: "close" };
  for (let i = 1; i < slides.length - 1; i++) slides[i] = { ...slides[i], role: "point" };

  const hashtags = Array.isArray(o.hashtags)
    ? o.hashtags
        .filter((t): t is string => typeof t === "string")
        .map((t) => (t.startsWith("#") ? t : `#${t}`).replace(/\s+/g, ""))
        .filter((t) => t.length > 1 && t.length < 40)
        .slice(0, 12)
    : [];

  const keyword = clip(typeof o.dmKeyword === "string" ? o.dmKeyword : "NOTES", 16)
    .replace(/[^a-zA-Z]/g, "")
    .toUpperCase()
    .slice(0, 12) || "NOTES";

  const caption = clip(typeof o.caption === "string" ? o.caption : "", 1800);
  if (!caption) throw new Error("The model returned an empty caption.");

  void fallbackCount;
  const facts: Fact[] = Array.isArray(o.facts)
    ? o.facts
        .map((f): Fact | null => {
          if (!f || typeof f !== "object") return null;
          const r = f as Record<string, unknown>;
          const claim = clip(typeof r.claim === "string" ? r.claim : "", 240);
          if (!claim) return null;
          const sources = Array.isArray(r.sources)
            ? r.sources.filter((x): x is string => typeof x === "string").map((x) => clip(x, 60)).slice(0, 6)
            : [];
          const status =
            r.status === "conflict" ? "conflict" : r.status === "agreed" && sources.length >= 2 ? "agreed" : "single";
          return { claim, sources, status };
        })
        .filter((f): f is Fact => f !== null)
        .slice(0, 20)
    : [];
  return {
    facts,
    slides,
    caption,
    hashtags,
    firstComment: clip(typeof o.firstComment === "string" ? o.firstComment : "", 500),
    dmKeyword: keyword,
    dmMessage: clip(typeof o.dmMessage === "string" ? o.dmMessage : "", 1200),
    postingNote: clip(
      typeof o.postingNote === "string" ? o.postingNote : "Written with Gemini. Read it before you post.",
      400,
    ),
  };
}

export function deckToPlain(deck: Deck): string {
  return deck.slides
    .map((s, i) => `${i + 1}. ${s.kicker}\n${s.title}\n${s.body}`.trim())
    .join("\n\n");
}
