// Studio: "say what you want" → a plan of steps → video packages → 9 simple steps with status.
// No AI call needed to understand the sentence (works offline, free, instant). Pure + tested.

import type { AppId, AppJob } from "../ai-apps/apps.ts";
import { lockChecks, type JobStatus, type VideoPackage, type VideoPlatform } from "./package.ts";

// --- Understanding a request ------------------------------------------------------------

export type Who = AppId | "claude" | "antigravity" | "you" | "kokoro" | "hyperframes" | "ffmpeg" | "folders" | "sounds";
export const WHO_LABEL: Record<Who, string> = {
  grok: "Grok",
  codex: "ChatGPT",
  gemini: "Gemini Pro",
  claude: "Claude",
  antigravity: "Antigravity",
  you: "You",
  kokoro: "Kokoro voice",
  hyperframes: "HyperFrames",
  ffmpeg: "FFmpeg",
  folders: "Folders",
  sounds: "Your sound pack",
};

export type Request = {
  topic: string;
  count: number;
  platforms: VideoPlatform[];
  language: string;
  /** Steps the person asked a specific app to do, e.g. "use Grok for trends". */
  use: Partial<Record<StepId, Who>>;
  memeSound: boolean;
  seconds: number | null;
};

const NUM: Record<string, number> = { one: 1, a: 1, an: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const PLATFORM_WORDS: [RegExp, VideoPlatform][] = [
  [/\b(shorts?|youtube|yt)\b/i, "shorts"],
  [/\b(reels?|insta(gram)?|ig)\b/i, "reels"],
  [/\b(facebook|fb)\b/i, "facebook"],
  [/\btik ?tok\b/i, "tiktok"],
  [/\b(pins?|pinterest)\b/i, "pinterest"],
];
const LANGS = ["Hindi", "English", "Hinglish", "Tamil", "Telugu", "Bengali", "Marathi", "Spanish"];
const APP_WORDS: [RegExp, Who][] = [
  [/\bgrok\b/i, "grok"],
  [/\b(chat ?gpt|codex|openai)\b/i, "codex"],
  [/\bgemini\b/i, "gemini"],
  [/\bclaude\b/i, "claude"],
  [/\bantigravity|nano banana\b/i, "antigravity"],
];
const STEP_WORDS: [RegExp, StepId][] = [
  [/\btrends?|trending\b/i, "trends"],
  [/\bresearch|keywords?\b/i, "research"],
  [/\bscripts?|writ(e|ing)\b/i, "script"],
  [/\bfacts?|fact.?check|check claims\b/i, "facts"],
  [/\bimages?|pictures?|visuals?|photos?\b/i, "images"],
  [/\bvoice|narrat/i, "voice"],
  [/\bedit(ing)?\b/i, "edit"],
];

export function parseRequest(raw: string): Request {
  const text = String(raw ?? "").replace(/\s+/g, " ").trim();
  const countM = /\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|an?)\s+(?:short|video|reel|pin|clip|post)/i.exec(text);
  const count = countM ? Math.max(1, Math.min(20, Number(countM[1]) || NUM[countM[1].toLowerCase()] || 1)) : 1;
  const platforms = PLATFORM_WORDS.filter(([re]) => re.test(text)).map(([, p]) => p);
  const language = LANGS.find((l) => new RegExp(`\\b${l}\\b`, "i").test(text)) ?? "English";
  const use: Partial<Record<StepId, Who>> = {};
  // "use Grok for trends", "Gemini for research", "images with Antigravity"
  for (const clause of text.split(/[,.;]| and /i)) {
    const app = APP_WORDS.find(([re]) => re.test(clause))?.[1];
    const step = STEP_WORDS.find(([re]) => re.test(clause))?.[1];
    if (app && step) use[step] = app;
  }
  const secM = /\b(\d{2})\s*-?\s*(?:sec|secs|seconds?)\b/i.exec(text);
  const topic =
    (/\b(?:about|on|why|how)\b\s+(.+?)(?:[.,;]|\s+(?:in|with|for|using|use)\s+(?:hindi|english|hinglish|grok|gemini|chat ?gpt|antigravity|claude|\d)|$)/i.exec(text)?.[0] ?? text)
      .replace(/^(about|on)\s+/i, "")
      .replace(/[.,;]$/, "")
      .trim()
      .slice(0, 140);
  return {
    topic: topic ? topic[0].toUpperCase() + topic.slice(1) : "New video",
    count,
    platforms: platforms.length ? [...new Set(platforms)] : ["shorts"],
    language,
    use,
    memeSound: /\bmeme|faaah|huuuh|sound effect\b/i.test(text),
    seconds: secM ? Math.min(59, Math.max(10, Number(secM[1]))) : null,
  };
}

// --- The plan -------------------------------------------------------------------------------

export type StepId = "trends" | "research" | "script" | "facts" | "images" | "meme" | "voice" | "edit" | "check" | "folders";
export type PlanStep = { id: StepId; name: string; icon: string; who: Who; approve: boolean; added?: boolean };
export type Plan = { title: string; count: number; platforms: VideoPlatform[]; language: string; seconds: number; steps: PlanStep[] };

const BASE: Omit<PlanStep, "who">[] = [
  { id: "trends", name: "Trends", icon: "🔥", approve: false },
  { id: "research", name: "Research", icon: "🔎", approve: false },
  { id: "script", name: "Script", icon: "✍️", approve: true },
  { id: "facts", name: "Fact check", icon: "✔️", approve: true },
  { id: "images", name: "Images", icon: "🖼️", approve: false },
  { id: "voice", name: "Voice", icon: "🎙️", approve: false },
  { id: "edit", name: "Edit", icon: "🎬", approve: false },
  { id: "check", name: "Quality check", icon: "🧪", approve: true },
  { id: "folders", name: "Ready to post", icon: "📦", approve: false },
];

export function planFrom(req: Request, routes: Record<AppJob, AppId>): Plan {
  const who: Record<StepId, Who> = {
    trends: routes.trends,
    research: routes.research,
    script: routes.longWrite,
    facts: "claude",
    images: "antigravity",
    meme: "sounds",
    voice: "kokoro",
    edit: "hyperframes",
    check: "ffmpeg",
    folders: "folders",
  };
  const steps: PlanStep[] = BASE.map((s) => ({ ...s, who: req.use[s.id] ?? who[s.id] }));
  let plan: Plan = {
    title: req.count > 1 ? `${req.count} videos: ${req.topic}` : req.topic,
    count: req.count,
    platforms: req.platforms,
    language: req.language,
    seconds: req.seconds ?? 40,
    steps,
  };
  if (req.memeSound) plan = addMeme(plan).plan;
  return plan;
}

function addMeme(plan: Plan): { plan: Plan; reply: string } {
  if (plan.steps.some((s) => s.id === "meme")) return { plan, reply: "The meme sound is already in." };
  const i = plan.steps.findIndex((s) => s.id === "voice");
  const steps = [...plan.steps];
  steps.splice(i + 1, 0, { id: "meme", name: "Meme sound after the hook", icon: "🔊", who: "sounds", approve: false, added: true });
  return { plan: { ...plan, steps }, reply: "Added a meme sound right after the hook (from your sound pack). It's the dashed box." };
}

/** A follow-up message changes the plan: "add a meme sound", "use Gemini for the script", "make it 5", "Hindi voice", "skip trends". */
export function applyEdit(plan: Plan, raw: string): { plan: Plan; reply: string } {
  const text = String(raw ?? "").trim();
  if (/\bmeme|faaah|huuuh|sound effect\b/i.test(text) && !/\b(remove|no|skip|drop)\b/i.test(text)) return addMeme(plan);
  const replies: string[] = [];
  let next = { ...plan, steps: [...plan.steps] };
  const drop = /\b(remove|skip|drop|no|without)\b/i.test(text);
  const step = STEP_WORDS.find(([re]) => re.test(text))?.[1] ?? (/\bmeme\b/i.test(text) ? "meme" : undefined);
  const app = APP_WORDS.find(([re]) => re.test(text))?.[1];
  if (drop && (step || /\bmeme\b/i.test(text))) {
    const id = /\bmeme\b/i.test(text) ? "meme" : step!;
    if (["script", "folders"].includes(id)) replies.push("The script and the folders can't be skipped.");
    else {
      next.steps = next.steps.filter((s) => s.id !== id);
      replies.push(`Removed ${plan.steps.find((s) => s.id === id)?.name.toLowerCase() ?? id}.`);
    }
  } else if (step && app) {
    next.steps = next.steps.map((s) => (s.id === step ? { ...s, who: app } : s));
    replies.push(`${WHO_LABEL[app]} will do the ${next.steps.find((s) => s.id === step)?.name.toLowerCase()}.`);
  }
  const n = /\b(?:make it|make|do)\s+(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)\b/i.exec(text);
  if (n) {
    const c = Math.max(1, Math.min(20, Number(n[1]) || NUM[n[1].toLowerCase()] || 1));
    next = { ...next, count: c, title: c > 1 ? `${c} videos: ${next.title.replace(/^\d+ videos: /, "")}` : next.title.replace(/^\d+ videos: /, "") };
    replies.push(`Now ${c} video${c > 1 ? "s" : ""}.`);
  }
  const lang = LANGS.find((l) => new RegExp(`\\b${l}\\b`, "i").test(text));
  if (lang && lang !== next.language) {
    next.language = lang;
    replies.push(`Voice in ${lang}.`);
  }
  const ps = PLATFORM_WORDS.filter(([re]) => re.test(text)).map(([, p]) => p);
  if (ps.length && !drop) {
    next.platforms = [...new Set([...next.platforms, ...ps])];
    replies.push(`Also for ${ps.join(", ")}.`);
  }
  const sec = /\b(\d{2})\s*-?\s*(?:sec|secs|seconds?)\b/i.exec(text);
  if (sec) {
    next.seconds = Math.min(59, Math.max(10, Number(sec[1])));
    replies.push(`About ${next.seconds} seconds long.`);
  }
  if (!replies.length) return { plan, reply: "I didn't catch a change. Try “use Gemini for the script”, “add a meme sound”, “make it 5” or “skip trends”." };
  return { plan: next, reply: replies.join(" ") };
}

/** Plan → one Factory package per video (the Factory keeps all the detail). */
export function packagesFields(plan: Plan): { title: string; platform: VideoPlatform; target: number; note: string; pronunciation: string; sfx: string }[] {
  const base = plan.title.replace(/^\d+ videos: /, "");
  const note = `Plan: ${plan.steps.map((s) => `${s.name} (${WHO_LABEL[s.who]})`).join(" → ")}. Platforms: ${plan.platforms.join(", ")}.`;
  return Array.from({ length: plan.count }, (_, i) => ({
    title: plan.count > 1 ? `${base} (${i + 1} of ${plan.count})` : base,
    platform: plan.platforms[0] ?? "shorts",
    target: plan.seconds,
    note,
    pronunciation: plan.language === "English" ? "" : `Voice language: ${plan.language}`,
    sfx: plan.steps.some((s) => s.id === "meme") ? "Meme sound right after the hook (from my sound pack)" : "",
  }));
}

// --- A package as 9 simple steps ---------------------------------------------------------------

export type StepState = "done" | "now" | "you" | "later";
export type StepRow = { id: string; name: string; icon: string; state: StepState; note: string; laptop?: boolean };

const ORDER: JobStatus[] = ["researched", "approved", "script_ready", "package_locked", "assets_ready", "voice_ready", "rendering", "rendered", "qc_failed", "qc_passed", "published", "analysed"];
const atLeast = (p: VideoPackage, s: JobStatus) => ORDER.indexOf(p.status) >= ORDER.indexOf(s) && !(p.status === "qc_failed" && s === "qc_passed");

export function stepsFor(p: VideoPackage): StepRow[] {
  const checks = lockChecks(p);
  const researched = Boolean(p.why.trim() || p.evidence.length || p.painPoints.length);
  const scripted = Boolean(p.script.trim());
  const withPrompt = p.scenes.filter((s) => (s.imagePrompt ?? s.visual ?? "").trim()).length;
  const locked = atLeast(p, "package_locked");
  const rows: StepRow[] = [
    { id: "idea", name: "Idea", icon: "💡", state: "done", note: p.title },
    { id: "research", name: "Research", icon: "🔎", state: researched ? "done" : "now", note: researched ? p.why.trim() || `${p.painPoints.length} pain points, ${p.evidence.length} sources` : "Add why this topic, or bring it from Competitors" },
    { id: "script", name: "Script", icon: "✍️", state: scripted ? "done" : "now", note: scripted ? `${Math.round(p.scenes.reduce((t, s) => t + s.dur, 0)) || "?"} s, ${p.hooks.filter((h) => h.trim()).length} hooks` : "Draft it with your AI apps, then read it" },
    { id: "facts", name: "Fact check", icon: "✔️", state: p.factsChecked ? "done" : scripted ? "you" : "later", note: p.factsChecked ? "Checked" : "Read the claims and approve" },
    { id: "plan", name: "Pictures + voice plan", icon: "🖼️", state: locked ? "done" : checks.every((c) => c.ok) ? "you" : scripted ? "now" : "later", note: locked ? `Locked as v${p.version}` : `${withPrompt}/${p.scenes.length} scenes planned · ${checks.filter((c) => !c.ok).length} things missing before Lock` },
    { id: "make", name: "Images + voice", icon: "🎙️", state: atLeast(p, "voice_ready") ? "done" : locked ? "now" : "later", note: "Laptop: Antigravity / ChatGPT + Kokoro", laptop: true },
    { id: "edit", name: "Edit", icon: "🎬", state: atLeast(p, "rendered") ? "done" : atLeast(p, "voice_ready") ? "now" : "later", note: p.template || "Template not picked", laptop: true },
    { id: "check", name: "Quality check", icon: "🧪", state: p.status === "qc_failed" ? "you" : atLeast(p, "qc_passed") ? "done" : atLeast(p, "rendered") ? "now" : "later", note: p.status === "qc_failed" ? `Failed: ${p.problem ?? "see notes"}` : "Length, loudness, black frames", laptop: true },
    { id: "post", name: "Ready to post", icon: "📦", state: atLeast(p, "published") ? "done" : atLeast(p, "qc_passed") ? "you" : "later", note: atLeast(p, "published") ? "Posted" : "Upload from the platform folder" },
  ];
  // Only the first unfinished, non-"you" step is "now"; later ones wait.
  let seenNow = false;
  for (const r of rows) {
    if (r.state === "now") {
      if (seenNow) r.state = "later";
      seenNow = true;
    }
  }
  return rows;
}

/** Caption lines for the live phone preview. */
export function previewLines(p: VideoPackage): string[] {
  const fromScenes = p.scenes.map((s) => (s.caption || s.narration).trim()).filter(Boolean);
  if (fromScenes.length) return fromScenes.slice(0, 12);
  const hook = p.finalHook || p.hooks.find((h) => h.trim());
  return [hook || p.title].filter(Boolean) as string[];
}

/** Numbers for the home screen. */
export function homeNumbers(pkgs: VideoPackage[], day: string) {
  const forDay = pkgs.filter((p) => p.productionDate === day);
  const needsYou = pkgs.filter((p) => stepsFor(p).some((r) => r.state === "you")).length;
  const ready = pkgs.filter((p) => p.status === "qc_passed");
  const byPlatform: Partial<Record<VideoPlatform, number>> = {};
  for (const p of ready) byPlatform[p.platform] = (byPlatform[p.platform] ?? 0) + 1;
  return {
    batchTotal: forDay.length,
    batchLocked: forDay.filter((p) => atLeast(p, "package_locked")).length,
    needsYou,
    readyToPost: ready.length,
    byPlatform,
  };
}
