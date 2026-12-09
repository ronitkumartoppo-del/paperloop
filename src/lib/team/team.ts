// The team: specialists shared across every table, one chat per table, saved as documents on the laptop.
// Pure logic only (tested). No fs, no network.

import type { AppId } from "../ai-apps/apps.ts";

export const TEAM_APPS: AppId[] = ["grok", "codex", "gemini"];
export const APP_LABEL: Record<AppId, string> = { grok: "Grok", codex: "ChatGPT (Codex)", gemini: "Gemini Pro" };

export type MemberId = "researcher" | "writer" | "seo" | "designer" | "analyst" | "factchecker" | "producer" | "critic";
export type Role = "write" | "longWrite" | "keywords" | "understand";

export type Member = {
  id: MemberId;
  name: string;
  craft: string;
  /** What makes a master of this craft (used in its own prompt and in the try-out judging). */
  mastery: string[];
  /** Engine role when it falls back to API keys. */
  role: Role;
  /** App to use until a try-out is approved. */
  start: AppId;
  /** Words in the owner's message that call this member in. */
  hints: RegExp;
};

export const MEMBERS: Member[] = [
  {
    id: "researcher",
    name: "Researcher",
    craft: "finds facts, trends, questions people ask, competitors and sources",
    mastery: ["names real sources with links", "separates fact from rumour", "finds what people are asking this week", "spots gaps competitors miss"],
    role: "understand",
    start: "gemini",
    hints: /\b(research|trend|trending|find|search|competitor|rival|source|data|what are people|look up)\w*/i,
  },
  {
    id: "writer",
    name: "Writer",
    craft: "hooks, scripts, captions, titles and posts that people finish and share",
    mastery: ["first line stops the scroll", "one idea per post", "plain spoken words", "every line earns the next", "clear call to action"],
    role: "write",
    start: "codex",
    hints: /\b(write|script|hook|caption|title|post|thread|draft|words|story|copy)\w*/i,
  },
  {
    id: "seo",
    name: "SEO",
    craft: "keywords, titles, tags and each platform's search rules",
    mastery: ["matches search intent", "keyword in the first words", "low-competition long-tail picks", "knows each platform's current ranking signals"],
    role: "keywords",
    start: "grok",
    hints: /\b(seo|keyword|tag|hashtag|rank|search volume|kgr|discover)\w*/i,
  },
  {
    id: "designer",
    name: "Designer",
    craft: "thumbnails, pins, carousels, layouts, colours and image prompts",
    mastery: ["readable at phone size", "one focal point", "high contrast", "exact platform sizes", "image prompts with no text in the picture"],
    role: "write",
    start: "codex",
    hints: /\b(design|thumbnail|pin|image|picture|colour|color|layout|font|cover|carousel|visual)\w*/i,
  },
  {
    id: "analyst",
    name: "Analyst",
    craft: "reads numbers and says what worked, what didn't and what to make next",
    mastery: ["compares like with like", "outliers over averages", "says what to do next, not just what happened", "never invents numbers"],
    role: "understand",
    start: "gemini",
    hints: /\b(analy|number|views|stats|performance|worked|outlier|engagement|ctr|retention)\w*/i,
  },
  {
    id: "factchecker",
    name: "Fact-checker",
    craft: "checks every claim against real sources before anything goes out",
    mastery: ["checks claims one by one", "primary sources first", "flags old or unclear numbers", "suggests safer wording"],
    role: "understand",
    start: "gemini",
    hints: /\b(fact|true|verify|check the|is it real|claim|accurate|correct\?)\w*/i,
  },
  {
    id: "producer",
    name: "Producer",
    craft: "turns a script into a finished video: voice, images, edit, captions, sound, files",
    mastery: ["shot list per line", "pacing under 60 seconds", "free tools that run on the laptop", "files named and filed right"],
    role: "longWrite",
    start: "codex",
    hints: /\b(video|voice|edit|render|scene|shot|b-roll|sound|music|meme|subtitle|caption file)\w*/i,
  },
  {
    id: "critic",
    name: "Critic",
    craft: "blunt quality check against the platform's rules and the owner's taste",
    mastery: ["specific, not vague", "points at the exact line", "checks platform rules", "says fix or ship"],
    role: "understand",
    start: "grok",
    hints: /\b(review|critic|honest|feedback|good enough|ready\?|is this ok|roast)\w*/i,
  },
];

export const MEMBER_IDS = MEMBERS.map((m) => m.id);
export const isMember = (x: unknown): x is MemberId => MEMBER_IDS.includes(x as MemberId);
export const member = (id: MemberId): Member => MEMBERS.find((m) => m.id === id)!;

export type TableId =
  | "youtube"
  | "pinterest"
  | "instagram"
  | "x"
  | "facebook"
  | "reddit"
  | "blog"
  | "amazon"
  | "products"
  | "bluesky"
  | "snapchat"
  | "tumblr"
  | "ideas"
  | "planning"
  | "competitors"
  | "factory"
  | "general";

export type Table = { id: TableId; name: string; about: string; leads: MemberId[] };

export const TABLES: Table[] = [
  { id: "general", name: "General", about: "anything; the whole business", leads: ["researcher", "writer"] },
  { id: "youtube", name: "YouTube", about: "YouTube videos and Shorts: titles, thumbnails, scripts, descriptions", leads: ["writer", "seo"] },
  { id: "pinterest", name: "Pinterest", about: "pins, boards, seasonal keywords, affiliate links", leads: ["designer", "seo"] },
  { id: "instagram", name: "Instagram", about: "carousels, Reels, grid, hashtags", leads: ["writer", "designer"] },
  { id: "x", name: "X", about: "threads and single posts", leads: ["writer", "critic"] },
  { id: "facebook", name: "Facebook", about: "page posts and group posts", leads: ["writer", "critic"] },
  { id: "reddit", name: "Reddit", about: "helpful posts that follow each subreddit's rules", leads: ["writer", "critic"] },
  { id: "blog", name: "Blog", about: "SEO articles", leads: ["writer", "seo"] },
  { id: "amazon", name: "Amazon", about: "KDP books, Associates links, Merch", leads: ["researcher", "seo"] },
  { id: "products", name: "Products", about: "digital products from idea to launch", leads: ["researcher", "designer"] },
  { id: "bluesky", name: "Bluesky", about: "short posts (300 characters) for an international audience; affiliate links allowed, always disclosed", leads: ["writer", "researcher"] },
  { id: "tumblr", name: "Tumblr", about: "aesthetic image posts, quotes, art, digital products for a young US/EU audience; useful first, links only about 1 in 5 posts and disclosed (Tumblr bans affiliate-first blogs and mass automated posting)", leads: ["designer", "writer"] },
  { id: "snapchat", name: "Snapchat", about: "Spotlight videos and Stories for a young Indian audience; India deals; paid partnerships labelled", leads: ["producer", "writer"] },
  { id: "ideas", name: "On the table", about: "ideas being discussed right now", leads: ["researcher", "writer"] },
  { id: "planning", name: "Planning board", about: "future ideas and when to make them", leads: ["analyst", "researcher"] },
  { id: "competitors", name: "Competitors", about: "competitor accounts, their numbers and comments", leads: ["analyst", "researcher"] },
  { id: "factory", name: "Factory", about: "video production packages", leads: ["producer", "writer"] },
];

export const isTable = (x: unknown): x is TableId => TABLES.some((t) => t.id === x);
export const table = (id: TableId): Table => TABLES.find((t) => t.id === id) ?? TABLES[0];

/** Finds a table from loose words or a number ("yt", "3", "on the table"). */
export function findTable(raw: string): TableId | null {
  const s = String(raw ?? "").trim().toLowerCase();
  if (!s) return null;
  const n = Number(s);
  if (Number.isInteger(n) && n >= 1 && n <= TABLES.length) return TABLES[n - 1].id;
  const alias: Record<string, TableId> = { yt: "youtube", insta: "instagram", ig: "instagram", twitter: "x", fb: "facebook", bsky: "bluesky", sky: "bluesky", snap: "snapchat", tb: "tumblr", sc: "snapchat", kdp: "amazon", table: "ideas", plan: "planning", rivals: "competitors" };
  if (alias[s]) return alias[s];
  const t = TABLES.find((t) => t.id === s || t.name.toLowerCase() === s) ?? TABLES.find((t) => t.name.toLowerCase().startsWith(s) || t.id.startsWith(s));
  return t?.id ?? null;
}

// --- Chat --------------------------------------------------------------------------------

export type ChatMsg = {
  id: string;
  at: number;
  who: "owner" | "system" | MemberId;
  text: string;
  /** Which AI app (or engine) wrote it. */
  app?: string;
  /** Where the owner typed it. */
  via?: "app" | "phone";
};

export const MAX_MSG = 8000;

export function whoName(who: ChatMsg["who"]): string {
  if (who === "owner") return "You";
  if (who === "system") return "Paperloop";
  return isMember(who) ? member(who).name : String(who);
}

/** Members named in the text: "@writer", "Writer," at the start, "ask the critic". */
export function mentioned(text: string): MemberId[] {
  const out: MemberId[] = [];
  const s = String(text ?? "");
  for (const m of MEMBERS) {
    const names = [m.id, m.name.toLowerCase(), m.name.toLowerCase().replace(/-/g, " "), m.name.toLowerCase().replace(/-/g, "")];
    const esc = names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const re = new RegExp(`(@(${esc.join("|")})\\b)|(^\\s*(${esc.join("|")})\\s*[,:])|(\\b(ask|tell|hey|dear|over to)\\s+(the\\s+)?(${esc.join("|")})\\b)`, "i");
    if (re.test(s)) out.push(m.id);
  }
  return out;
}

const MAKE = /\b(write|make|draft|create|give me|generate|build|design|plan)\b/i;

/** Who answers this message: named members first, else members whose craft the message is about, else the table's leads. Max 3. */
export function pickSpeakers(text: string, tableId: TableId): MemberId[] {
  const named = mentioned(text);
  if (named.length) return named.slice(0, 3);
  const hinted = MEMBERS.filter((m) => m.id !== "critic" && m.hints.test(text)).map((m) => m.id);
  const picks = (hinted.length ? hinted : table(tableId).leads).slice(0, 2);
  if (MAKE.test(text) && !picks.includes("critic")) picks.push("critic");
  else if (MEMBERS[7].hints.test(text) && !picks.includes("critic")) picks.push("critic");
  return [...new Set(picks)].slice(0, 3);
}

/** Owner feedback worth remembering ("always…", "I don't like…"). Returns the lesson, or null. */
export function ownerLesson(text: string): string | null {
  const s = String(text ?? "").replace(/\s+/g, " ").trim();
  if (s.length < 6 || s.length > 600) return null;
  const re = /\b(always|never|don'?t|do not|stop|remember|from now on|i (?:like|love|hate|prefer|want|don'?t like)|too (?:long|short|formal|boring|salesy|generic)|keep it|no more)\b/i;
  return re.test(s) ? s : null;
}

export function transcript(chat: ChatMsg[], last = 30): string {
  return chat
    .slice(-last)
    .map((m) => `${m.who === "owner" ? "OWNER" : whoName(m.who).toUpperCase()}: ${m.text.slice(0, 1500)}`)
    .join("\n");
}

/** The prompt one member gets for one turn. */
export function memberPrompt(o: { id: MemberId; tableId: TableId; chat: ChatMsg[]; notebook: string; others: MemberId[]; skill?: string }): string {
  const m = member(o.id);
  const t = table(o.tableId);
  const others = o.others.filter((x) => x !== o.id).map((x) => member(x).name);
  return [
    `You are ${m.name}, the specialist for ${m.craft}, in a small team's group chat with the OWNER (a solo creator in India) at the "${t.name}" table (${t.about}).`,
    `What a master of your craft does: ${m.mastery.join("; ")}. Hold yourself to that.`,
    "Talk like a real colleague in a group chat: plain words, short, specific, no filler, no praise, no headings. Usually under 90 words.",
    "If the OWNER asks you to write or make something, give the real thing (the actual hooks, script, tags…), not a description of it.",
    "React to what others just said: agree, disagree with a reason, or build on it. Use @Name to address someone.",
    "Never invent numbers, quotes or sources; say what to check instead. If you can't do something yet, say which tool or skill you'd need (you may suggest open-source tools; never claim you installed anything).",
    "Only legal, public sources. No pirated material, no getting past logins.",
    others.length ? `Others answering this round: ${others.join(", ")}.` : "",
    o.skill?.trim() ? `YOUR SKILL (your approved principles; follow them):\n${o.skill.slice(0, 6000)}` : "",
    o.notebook.trim() ? `YOUR NOTEBOOK (running notes, newest last; lessons marked "to check" are not proven yet; the OWNER's words win):\n${o.notebook.slice(-4000)}` : "",
    `CHAT SO FAR:\n${transcript(o.chat)}`,
    `Now write ${m.name}'s next message only. No name prefix.`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** Cleans a member's reply: no "Writer:" prefix, no wrapping quotes, capped. */
export function cleanReply(raw: string, id: MemberId): string {
  let s = String(raw ?? "").trim();
  const name = member(id).name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  s = s.replace(new RegExp(`^\\**\\s*(${name}|${id})\\s*\\**\\s*[:：-]\\s*`, "i"), "");
  if (/^".*"$/s.test(s) && !s.slice(1, -1).includes('"')) s = s.slice(1, -1);
  return s.trim().slice(0, MAX_MSG);
}

// --- Documents ---------------------------------------------------------------------------

const pad = (n: number) => String(n).padStart(2, "0");
export const dayOf = (at: number) => {
  const d = new Date(at);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const timeOf = (at: number) => {
  const d = new Date(at);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const chatDocName = (day: string) => `chat ${day}.md`;
export const chatDataName = (day: string) => `chat ${day}.jsonl`;
export const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

/** Folder parts inside the Paperloop folder. */
export const tableDir = (id: TableId) => ["Tables", table(id).name];
export const tableDataDir = (id: TableId) => ["Tables", table(id).name, "data"];
export const TEAM_DIR = ["Tables", "Team"];
export const TRYOUT_DIR = ["Tables", "Team", "Try-outs"];
export const notebookName = (id: MemberId) => `${member(id).name} notebook.md`;
export const TOOLS_DOC = "New tools found.md";

export function docHeader(id: TableId, day: string): string {
  return `# ${table(id).name} table · ${day}\n\nTeam chat saved by Paperloop. New messages are only ever added below.\n\n`;
}

/** One message as readable Markdown. Lines starting with # are indented so they can't fake a heading. */
export function msgMarkdown(m: ChatMsg): string {
  const by = `${whoName(m.who)}${m.app ? ` (${m.app})` : ""}${m.via === "phone" ? " · from phone" : ""}`;
  const body = m.text.replace(/\r/g, "").replace(/^(#+ )/gm, "\\$1");
  return `**${timeOf(m.at)} · ${by}**\n\n${body}\n\n`;
}

/** Reads the machine copy (one JSON per line). Broken lines are skipped, never fatal. */
export function parseJsonl(text: string): ChatMsg[] {
  const out: ChatMsg[] = [];
  for (const line of String(text ?? "").split("\n")) {
    if (!line.trim()) continue;
    try {
      const o = JSON.parse(line) as Record<string, unknown>;
      const who = o.who === "owner" || o.who === "system" || isMember(o.who) ? (o.who as ChatMsg["who"]) : null;
      if (!who || typeof o.text !== "string") continue;
      out.push({
        id: String(o.id ?? `${o.at}`),
        at: Number(o.at) || 0,
        who,
        text: o.text.slice(0, MAX_MSG),
        ...(typeof o.app === "string" ? { app: o.app.slice(0, 40) } : {}),
        ...(o.via === "phone" || o.via === "app" ? { via: o.via } : {}),
      });
    } catch {
      /* skip a broken line */
    }
  }
  return out;
}

/** Days with chats, newest first, from file names. */
export function daysFrom(names: string[]): string[] {
  return [...new Set(names.map((n) => /^chat (\d{4}-\d{2}-\d{2})\.jsonl$/.exec(n)?.[1]).filter((d): d is string => Boolean(d)))].sort().reverse();
}

export function notebookHeader(id: MemberId): string {
  const m = member(id);
  return `# ${m.name} notebook\n\nCraft: ${m.craft}.\nWhat a master does: ${m.mastery.join("; ")}.\n\nLessons are only ever added below, newest last. The owner's own words win over anything found online.\n\n`;
}

export function lessonLine(kind: "owner" | "study" | "tryout", text: string, at: number, source?: string): string {
  const tag = kind === "owner" ? "Owner said" : kind === "study" ? "Learned (to check)" : "Try-out";
  return `- ${dayOf(at)} · ${tag}: ${text.replace(/\s+/g, " ").trim().slice(0, 600)}${source ? ` (source: ${source})` : ""}\n`;
}

// --- Try-outs: every app does the same job, a judge scores them blind, the owner decides -----

export function tryoutTask(id: MemberId, topic: string): string {
  const t = topic.trim() || "money mistakes people make in their 20s";
  const jobs: Record<MemberId, string> = {
    researcher: `Find the 5 most useful, current facts or trends about "${t}" for an Indian audience. Each with a source link and date.`,
    writer: `Write 5 different scroll-stopping hooks (max 12 words each) for a 40-second Short about "${t}", then a 6-line script for the best one.`,
    seo: `Give 10 YouTube search keywords for "${t}" (long-tail, Indian audience), mark the 3 easiest to rank, and write one title using the best one.`,
    designer: `Describe a YouTube thumbnail and a Pinterest pin for "${t}": layout, colours, the 3-5 words on it, and one image prompt (no text in the picture) with exact size.`,
    analyst: `A channel about "${t}" got these last 5 Shorts views: 1200, 950, 14000, 1100, 800. Say what likely happened, what to check, and what to make next.`,
    factchecker: `Check this claim and give a verdict with sources: "Most Indians in their 20s save less than 10% of their salary." Suggest safer wording if needed. Topic: ${t}.`,
    producer: `Turn this into a shot list for a 40-second faceless Short about "${t}": 6 scenes with visual, voice line, on-screen text, sound, and free laptop tools to make it.`,
    critic: `Review this hook and caption for "${t}" and say fix or ship: "You're wasting money and you don't even know it 😱 #money #finance #tips #viral". Be specific.`,
  };
  return jobs[id];
}

export const LABELS = ["A", "B", "C", "D"];

export function judgePrompt(id: MemberId, task: string, answers: { label: string; text: string }[]): string {
  const m = member(id);
  return [
    `You judge a blind try-out for the team's ${m.name} (${m.craft}). Same task, different AI assistants, labelled ${answers.map((a) => a.label).join(", ")}.`,
    `Score each 1-10 against what a master does: ${m.mastery.join("; ")}. Also: did it follow the task exactly, is it accurate, is it usable as-is?`,
    "Be strict and specific. Don't favour length. Don't guess which assistant wrote what.",
    `TASK:\n${task}`,
    ...answers.map((a) => `ANSWER ${a.label}:\n${a.text.slice(0, 6000)}`),
    'Reply JSON only: {"scores":[{"label":"A","score":7,"why":"one sentence"}],"pick":"A","why":"two plain sentences for the owner"}',
  ].join("\n\n");
}

export type Score = { app: AppId; score: number; why: string };
export type Tryout = { member: MemberId; topic: string; at: number; pick: AppId; why: string; scores: Score[]; doc?: string; judge?: AppId };

/** Maps the judge's labels back to apps. Falls back to the highest score if the pick is unclear. */
export function parseJudge(raw: unknown, labelToApp: Record<string, AppId>): { pick: AppId; why: string; scores: Score[] } | null {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const scores: Score[] = (Array.isArray(o.scores) ? o.scores : [])
    .map((s) => (s && typeof s === "object" ? (s as Record<string, unknown>) : {}))
    .map((s) => ({ app: labelToApp[String(s.label ?? "").trim().toUpperCase()], score: Math.max(0, Math.min(10, Math.round(Number(s.score) || 0))), why: String(s.why ?? "").slice(0, 300) }))
    .filter((s): s is Score => Boolean(s.app));
  const seen = new Set<AppId>();
  const uniq = scores.filter((s) => (seen.has(s.app) ? false : (seen.add(s.app), true)));
  if (!uniq.length) return null;
  const best = [...uniq].sort((a, b) => b.score - a.score)[0].app;
  const named = labelToApp[String(o.pick ?? "").trim().toUpperCase()];
  return { pick: named ?? best, why: String(o.why ?? "").slice(0, 600) || `Highest score: ${APP_LABEL[best]}.`, scores: uniq };
}

export function tryoutMarkdown(t: { member: MemberId; topic: string; task: string; at: number; answers: { app: AppId; label: string; text: string }[]; failed: { app: AppId; error: string }[]; result: { pick: AppId; why: string; scores: Score[] } | null; judge?: AppId }): string {
  const m = member(t.member);
  const lines = [`# Try-out: ${m.name} · ${dayOf(t.at)}`, "", `Topic: ${t.topic || "(default)"}`, "", "## Task", "", t.task, ""];
  if (t.result) {
    lines.push("## Result", "", `Recommended: **${APP_LABEL[t.result.pick]}**${t.judge ? ` (judged blind by ${APP_LABEL[t.judge]})` : ""}`, "", t.result.why, "");
    for (const s of t.result.scores) lines.push(`- ${APP_LABEL[s.app]}: ${s.score}/10. ${s.why}`);
    lines.push("", "Waiting for the owner's OK in Paperloop.", "");
  } else lines.push("## Result", "", "No judge result. Read the answers and pick one yourself.", "");
  for (const a of t.answers) lines.push(`## Answer ${a.label}: ${APP_LABEL[a.app]}`, "", a.text, "");
  for (const f of t.failed) lines.push(`## ${APP_LABEL[f.app]} didn't answer`, "", f.error, "");
  return lines.join("\n");
}

// --- Study: each member keeps learning its craft from the open web --------------------------

export function studyPrompt(id: MemberId, notebook: string, day: string): string {
  const m = member(id);
  return [
    `You are ${m.name}, specialist in ${m.craft}, for a solo creator in India (YouTube, Shorts, Pinterest, Instagram, affiliate, blogs, KDP, digital products).`,
    `Today is ${day}. Study your craft: search the open web for what changed or works best RIGHT NOW (platform updates, new research, what top creators do, new free tools).`,
    "Allowed: official docs and blogs, GitHub, open-source projects, research papers, public-domain and Creative Commons libraries, reputable news. Legal and public only: no dark web, no pirated material, no getting past logins.",
    "Give 3-6 NEW lessons you don't already know (check the notebook), each with a real source link. And up to 3 free or open-source tools/repos/CLIs that would make you better, with the risk of using each. Suggest only; nothing gets installed without the owner.",
    notebook.trim() ? `YOUR NOTEBOOK SO FAR:\n${notebook.slice(-5000)}` : "",
    'Reply JSON only: {"lessons":[{"tip":"one plain sentence","source":"https://…"}],"tools":[{"name":"…","url":"https://…","what":"what it does for you","risk":"what could go wrong"}]}',
  ]
    .filter(Boolean)
    .join("\n\n");
}

export type Lesson = { tip: string; source?: string };
export type ToolTip = { name: string; url: string; what: string; risk: string; by: MemberId; at: number; status: "suggested" | "lock" | "skip" };

const httpsUrl = (u: unknown) => {
  const s = String(u ?? "").trim();
  try {
    const x = new URL(s);
    return x.protocol === "https:" && !/\.onion$/i.test(x.hostname) ? x.toString() : "";
  } catch {
    return "";
  }
};

export function parseStudy(raw: unknown, by: MemberId, at: number): { lessons: Lesson[]; tools: ToolTip[] } {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const lessons = (Array.isArray(o.lessons) ? o.lessons : [])
    .map((l) => (l && typeof l === "object" ? (l as Record<string, unknown>) : {}))
    .map((l) => ({ tip: String(l.tip ?? "").replace(/\s+/g, " ").trim().slice(0, 400), source: httpsUrl(l.source) || undefined }))
    .filter((l) => l.tip.length > 8)
    .slice(0, 8);
  const tools = (Array.isArray(o.tools) ? o.tools : [])
    .map((t) => (t && typeof t === "object" ? (t as Record<string, unknown>) : {}))
    .map((t) => ({ name: String(t.name ?? "").trim().slice(0, 80), url: httpsUrl(t.url), what: String(t.what ?? "").trim().slice(0, 300), risk: String(t.risk ?? "").trim().slice(0, 300) || "Not stated. Review before use.", by, at, status: "suggested" as const }))
    .filter((t) => t.name && t.url)
    .slice(0, 5);
  return { lessons, tools };
}

/** Adds new tool tips, skipping ones already listed (same address). Newest first, capped. */
export function mergeTools(old: ToolTip[], add: ToolTip[], cap = 100): ToolTip[] {
  const key = (u: string) => u.replace(/\/+$/, "").toLowerCase();
  const seen = new Set(old.map((t) => key(t.url)));
  const fresh = add.filter((t) => (seen.has(key(t.url)) ? false : (seen.add(key(t.url)), true)));
  return [...fresh, ...old].slice(0, cap);
}

export function toolMarkdown(t: ToolTip): string {
  return `- ${dayOf(t.at)} · ${t.name} — ${t.url}\n  Found by ${member(t.by).name}. What: ${t.what || "(not said)"} Risk: ${t.risk}\n  Status: suggested (nothing installed; review with Claude Code before locking)\n`;
}

// --- Team settings ------------------------------------------------------------------------

export type TeamConfig = {
  /** Owner-approved app per member. */
  apps: Partial<Record<MemberId, AppId>>;
  /** Try-out results waiting for the owner. */
  pending: Partial<Record<MemberId, Tryout>>;
  tools: ToolTip[];
  studyDaily: boolean;
  lastStudy: string;
  limit: number;
  used: { day: string; counts: Partial<Record<AppId, number>> };
  /** Skill edits waiting for the owner (self-improvement). */
  proposals: Partial<Record<MemberId, import("./improve.ts").Proposal>>;
  /** Ideas the owner turned down, per member (so they aren't proposed again). */
  rejected: Partial<Record<MemberId, string[]>>;
  improveWeekly: boolean;
  lastImprove: string;
};

export const DEFAULT_TEAM: TeamConfig = { apps: {}, pending: {}, tools: [], studyDaily: false, lastStudy: "", limit: 100, used: { day: "", counts: {} }, proposals: {}, rejected: {}, improveWeekly: false, lastImprove: "" };

const asApp = (x: unknown): AppId | undefined => (TEAM_APPS.includes(x as AppId) ? (x as AppId) : undefined);

export function cleanTeam(raw: unknown): TeamConfig {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const apps: TeamConfig["apps"] = {};
  const a = (o.apps && typeof o.apps === "object" ? o.apps : {}) as Record<string, unknown>;
  for (const id of MEMBER_IDS) {
    const v = asApp(a[id]);
    if (v) apps[id] = v;
  }
  const pending: TeamConfig["pending"] = {};
  const p = (o.pending && typeof o.pending === "object" ? o.pending : {}) as Record<string, unknown>;
  for (const id of MEMBER_IDS) {
    const t = p[id] as Record<string, unknown> | undefined;
    const pick = asApp(t?.pick);
    if (t && pick)
      pending[id] = {
        member: id,
        topic: String(t.topic ?? "").slice(0, 200),
        at: Number(t.at) || 0,
        pick,
        why: String(t.why ?? "").slice(0, 600),
        scores: (Array.isArray(t.scores) ? t.scores : []).flatMap((s: Record<string, unknown>) => {
          const app = asApp(s?.app);
          return app ? [{ app, score: Number(s.score) || 0, why: String(s.why ?? "").slice(0, 300) }] : [];
        }),
        ...(typeof t.doc === "string" ? { doc: t.doc } : {}),
        ...(asApp(t.judge) ? { judge: asApp(t.judge) } : {}),
      };
  }
  const tools = (Array.isArray(o.tools) ? o.tools : []).flatMap((t: Record<string, unknown>) => {
    const url = httpsUrl(t?.url);
    if (!url || !isMember(t.by)) return [];
    const status = t.status === "lock" || t.status === "skip" ? t.status : "suggested";
    return [{ name: String(t.name ?? "").slice(0, 80), url, what: String(t.what ?? "").slice(0, 300), risk: String(t.risk ?? "").slice(0, 300), by: t.by, at: Number(t.at) || 0, status } as ToolTip];
  });
  const u = (o.used && typeof o.used === "object" ? o.used : {}) as Record<string, unknown>;
  const counts: Partial<Record<AppId, number>> = {};
  const c = (u.counts && typeof u.counts === "object" ? u.counts : {}) as Record<string, unknown>;
  for (const app of TEAM_APPS) if (Number(c[app]) > 0) counts[app] = Math.floor(Number(c[app]));
  return {
    apps,
    pending,
    tools: tools.slice(0, 100),
    studyDaily: o.studyDaily === true,
    lastStudy: isDay(String(o.lastStudy ?? "")) ? String(o.lastStudy) : "",
    limit: Math.max(1, Math.min(1000, Math.round(Number(o.limit) || 100))),
    used: { day: isDay(String(u.day ?? "")) ? String(u.day) : "", counts },
    proposals: cleanProposals(o.proposals),
    rejected: cleanRejected(o.rejected),
    improveWeekly: o.improveWeekly === true,
    lastImprove: isDay(String(o.lastImprove ?? "")) ? String(o.lastImprove) : "",
  };
}

/** Which app a member uses: the owner-approved one, else its starting app. */
export function appFor(cfg: TeamConfig, id: MemberId): AppId {
  return cfg.apps[id] ?? member(id).start;
}

/** Today's uses of an app (resets each day). */
export function usedToday(cfg: TeamConfig, app: AppId, day: string): number {
  return cfg.used.day === day ? cfg.used.counts[app] ?? 0 : 0;
}

export function countUse(cfg: TeamConfig, app: AppId, day: string): TeamConfig {
  const counts = cfg.used.day === day ? { ...cfg.used.counts } : {};
  counts[app] = (counts[app] ?? 0) + 1;
  return { ...cfg, used: { day, counts } };
}

/** The member's app if it's installed and under today's limit; else another installed app under the limit; else null. */
export function chooseTeamApp(cfg: TeamConfig, id: MemberId, installed: AppId[], day: string): { app: AppId; swapped: boolean } | null {
  const own = appFor(cfg, id);
  const ok = (a: AppId) => installed.includes(a) && usedToday(cfg, a, day) < cfg.limit;
  if (ok(own)) return { app: own, swapped: false };
  const other = TEAM_APPS.find(ok);
  return other ? { app: other, swapped: true } : null;
}

// --- Telegram (phone) ---------------------------------------------------------------------

export type Command =
  | { kind: "help" }
  | { kind: "tables" }
  | { kind: "table"; table: TableId | null; raw: string }
  | { kind: "where" }
  | { kind: "team" }
  | { kind: "study"; member: MemberId | null }
  | { kind: "tryout"; member: MemberId | null; topic: string }
  | { kind: "approve"; member: MemberId | null; app: AppId | null }
  | { kind: "pair"; code: string }
  | { kind: "improve"; member: MemberId | null }
  | { kind: "yes"; member: MemberId | null }
  | { kind: "no"; member: MemberId | null; reason: string }
  | { kind: "scores" }
  | { kind: "vote"; mode: "compete" | "apps" | "quiz"; member: MemberId | null; topic: string }
  | { kind: "pick"; text: string }
  | { kind: "say"; text: string };

export function findMember(raw: string): MemberId | null {
  const s = String(raw ?? "").trim().toLowerCase().replace(/^@/, "");
  if (!s) return null;
  return MEMBERS.find((m) => m.id === s || m.name.toLowerCase() === s || m.name.toLowerCase().replace(/-/g, "") === s || m.id.startsWith(s))?.id ?? null;
}

export function findApp(raw: string): AppId | null {
  const s = String(raw ?? "").trim().toLowerCase();
  if (!s) return null;
  if (/^(grok|x ?ai)/.test(s)) return "grok";
  if (/^(codex|chatgpt|gpt|openai)/.test(s)) return "codex";
  if (/^(gemini|google)/.test(s)) return "gemini";
  return null;
}

export function parseCommand(text: string): Command {
  const s = String(text ?? "").trim();
  const m = /^\/([a-z]+)(?:@\w+)?(?:\s+([\s\S]*))?$/i.exec(s);
  if (!m) return { kind: "say", text: s };
  const cmd = m[1].toLowerCase();
  const rest = (m[2] ?? "").trim();
  const [first = "", ...more] = rest.split(/\s+/);
  switch (cmd) {
    case "start":
    case "pair":
      return /^\d{6}$/.test(first) ? { kind: "pair", code: first } : { kind: "help" };
    case "help":
      return { kind: "help" };
    case "tables":
      return { kind: "tables" };
    case "table":
      return rest ? { kind: "table", table: findTable(rest), raw: rest } : { kind: "tables" };
    case "where":
      return { kind: "where" };
    case "team":
      return { kind: "team" };
    case "study":
      return { kind: "study", member: findMember(first) };
    case "tryout":
      return { kind: "tryout", member: findMember(first), topic: more.join(" ") };
    case "improve":
      return { kind: "improve", member: findMember(first) };
    case "yes":
      return { kind: "yes", member: findMember(first) };
    case "no":
      return { kind: "no", member: findMember(first), reason: more.join(" ") };
    case "scores":
      return { kind: "scores" };
    case "vote": {
      // /vote <job> · /vote apps writer <job> · /vote quiz seo [question]
      const mode = first.toLowerCase();
      if (mode === "apps" || mode === "quiz") return { kind: "vote", mode, member: findMember(more[0] ?? ""), topic: more.slice(1).join(" ") };
      return { kind: "vote", mode: "compete", member: null, topic: rest };
    }
    case "pick":
      return { kind: "pick", text: rest };
    case "task":
      return rest ? { kind: "say", text: `task: ${rest}` } : { kind: "help" };
    case "approve":
      return { kind: "approve", member: findMember(first), app: findApp(more.join(" ")) };
    default:
      return { kind: "help" };
  }
}

export const PHONE_HELP = [
  "Paperloop on your phone. Just type to talk to the team at your current table.",
  "",
  "/tables · list tables",
  "/table youtube · switch table (name or number)",
  "/where · which table you're at",
  "/team · who's on the team and which AI each uses",
  "/tryout writer [topic] · every AI does the same job, blind-judged",
  "/approve writer [app] · OK the try-out pick (or name another app)",
  "/study writer · the member studies its craft online now",
  "/improve writer · propose one small skill change from your 👍/👎",
  "/yes writer · accept it   /no writer [why] · turn it down",
  "/scores · 👍 rate per member this week",
  "Reply 👍 or 👎 (plus a reason) to any team message to rate it.",
  "",
  "/task write 5 hooks for … · the member works, the Critic checks on another AI, up to 3 rounds",
  "/vote hooks for an air fryer Reel · members compete, vote blind, you vote last",
  "/vote apps writer [job] · one member on every AI app",
  "/vote quiz seo [question] · skill check",
  "/pick B because it names the price · your vote (finishes the round)",
  "",
  "Tip: @writer or @critic to ask one member directly.",
].join("\n");

/** Pairing code check: right code, not expired. */
export function codeOk(pair: { code: string; expires: number } | null | undefined, code: string, now: number): boolean {
  return Boolean(pair && pair.code.length === 6 && pair.code === code && now <= pair.expires);
}

/** Splits long text for Telegram (4096 max), on line breaks where possible. */
export function chunk(text: string, max = 3900): string[] {
  const out: string[] = [];
  let rest = String(text ?? "");
  while (rest.length > max) {
    let cut = rest.lastIndexOf("\n", max);
    if (cut < max / 2) cut = rest.lastIndexOf(" ", max);
    if (cut < max / 2) cut = max;
    out.push(rest.slice(0, cut).trimEnd());
    rest = rest.slice(cut).trimStart();
  }
  if (rest.trim() || !out.length) out.push(rest);
  return out;
}

/** Pulls the JSON object out of an AI reply (code fences, chatter around it). Null if none. */
export function jsonFrom(text: string): unknown {
  const t = String(text ?? "").trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
  try {
    return JSON.parse(t);
  } catch {
    const a = t.indexOf("{");
    const b = t.lastIndexOf("}");
    if (a >= 0 && b > a) {
      try {
        return JSON.parse(t.slice(a, b + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

function cleanProposals(raw: unknown): TeamConfig["proposals"] {
  const out: TeamConfig["proposals"] = {};
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, Record<string, unknown>>;
  for (const id of MEMBER_IDS) {
    const p = o[id];
    if (!p || typeof p.skill !== "string" || !p.skill.trim()) continue;
    out[id] = {
      member: id,
      at: Number(p.at) || 0,
      basedOn: Math.max(0, Math.floor(Number(p.basedOn) || 0)),
      change: String(p.change ?? "").slice(0, 400),
      why: String(p.why ?? "").slice(0, 800),
      evidence: (Array.isArray(p.evidence) ? p.evidence : []).map((e) => String(e).slice(0, 300)).slice(0, 10),
      skill: p.skill.slice(0, 20000),
      ...(typeof p.round === "string" ? { round: p.round.slice(0, 80) } : {}),
      ...(typeof p.tested === "string" ? { tested: p.tested.slice(0, 400) } : {}),
    };
  }
  return out;
}

function cleanRejected(raw: unknown): TeamConfig["rejected"] {
  const out: TeamConfig["rejected"] = {};
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  for (const id of MEMBER_IDS) if (Array.isArray(o[id])) out[id] = (o[id] as unknown[]).map((x) => String(x).slice(0, 300)).slice(-30);
  return out;
}
