// Your AI subscriptions as workers (no API keys). Paperloop talks to them through their OFFICIAL command-line tools on the
// laptop: Grok Build (`grok`), ChatGPT's Codex (`codex`) and Gemini CLI (`gemini`). Antigravity has no command line, so it
// gets job cards in a folder. Pure + tested: no fs, no child processes here.

import type { SiteId } from "../files/handoff.ts";

export type AppId = "grok" | "codex" | "gemini";
export const APP_IDS: AppId[] = ["grok", "codex", "gemini"];

export type AppInfo = {
  id: AppId;
  name: string;
  plan: string;
  bin: string;
  /** Shares the daily counter with the copy-paste hand-off for the same subscription. */
  counter: SiteId;
  install: { windows: string; mac: string };
  signIn: string;
  good: string;
  repo: string;
};

export const APPS: Record<AppId, AppInfo> = {
  grok: {
    id: "grok",
    name: "Grok",
    plan: "your SuperGrok / X Premium+ plan",
    bin: "grok",
    counter: "grok",
    install: { windows: "irm https://x.ai/cli/install.ps1 | iex", mac: "curl -fsSL https://x.ai/cli/install.sh | bash" },
    signIn: "Run grok once; it opens grok.com in your browser to sign in.",
    good: "What's trending right now, hooks, a blunt second opinion",
    repo: "https://github.com/xai-org/grok-build",
  },
  codex: {
    id: "codex",
    name: "ChatGPT (Codex)",
    plan: "your ChatGPT plan",
    bin: "codex",
    counter: "chatgpt",
    install: { windows: "npm install -g @openai/codex", mac: "npm install -g @openai/codex" },
    signIn: "Run codex once and choose “Sign in with ChatGPT”.",
    good: "Writing, rewriting, images ($imagegen)",
    repo: "https://github.com/openai/codex",
  },
  gemini: {
    id: "gemini",
    name: "Gemini Pro",
    plan: "your Google AI Pro plan",
    bin: "gemini",
    counter: "gemini",
    install: { windows: "npm install -g @google/gemini-cli", mac: "npm install -g @google/gemini-cli" },
    signIn: "Run gemini once and choose “Login with Google” (the account with your Pro plan).",
    good: "Reading long things (comments, transcripts, PDFs), research with Google Search",
    repo: "https://github.com/google-gemini/gemini-cli",
  },
};

// --- Who does what ------------------------------------------------------------------------

/** The engine roles Paperloop already has, plus two app-only jobs. */
export type AppJob = "write" | "longWrite" | "keywords" | "understand" | "research" | "trends";
export const APP_JOBS: { id: AppJob; label: string; note: string }[] = [
  { id: "write", label: "Posts & captions", note: "short writing tools" },
  { id: "longWrite", label: "Long writing", note: "video packages, scripts, blog drafts" },
  { id: "keywords", label: "Keywords", note: "sharpening keyword lists" },
  { id: "understand", label: "Reading & planning", note: "comments, plans, checks" },
  { id: "research", label: "Research", note: "keyword research with live search" },
  { id: "trends", label: "Trends", note: "what's moving today" },
];

export const DEFAULT_APP_ROUTES: Record<AppJob, AppId> = {
  write: "codex",
  longWrite: "codex",
  keywords: "grok",
  understand: "gemini",
  research: "gemini",
  trends: "grok",
};

export function cleanRoutes(raw: unknown): Record<AppJob, AppId> {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out = { ...DEFAULT_APP_ROUTES };
  for (const j of APP_JOBS) if (APP_IDS.includes(o[j.id] as AppId)) out[j.id] = o[j.id] as AppId;
  return out;
}

/**
 * Which app does this job: the chosen one if it is installed and has room today, otherwise the installed app with the
 * most room left. null = none can take it (none installed, or all used up today).
 */
export function chooseApp(
  job: AppJob,
  routes: Record<AppJob, AppId>,
  available: AppId[],
  usedToday: Partial<Record<SiteId, number>>,
  limit: number,
): AppId | null {
  const room = (a: AppId) => limit - (usedToday[APPS[a].counter] ?? 0);
  const first = routes[job];
  if (available.includes(first) && room(first) > 0) return first;
  const rest = available.filter((a) => a !== first && room(a) > 0).sort((a, b) => room(b) - room(a));
  return rest[0] ?? null;
}

// --- Talking to the command-line tools ------------------------------------------------------

/** The question goes in a file or on standard input, never inside a shell command line. */
export type Command = { args: string[]; via: "stdin" | "arg" | "file"; lastMessageFile?: string };

export const PROMPT_FILE = "request.md";
export const ANSWER_FILE = "answer.md";
const FILE_ASK = `Read the file ${PROMPT_FILE} in the current folder and do exactly what it asks. Reply with only the answer, nothing else.`;

/**
 * Arguments for one headless question. `shellOnly` = the tool is a .cmd/.bat wrapper on Windows (needs a shell), so the
 * question must not be on the command line.
 */
export function commandFor(app: AppId, opts: { shellOnly?: boolean; image?: boolean } = {}): Command {
  if (app === "grok") {
    return opts.shellOnly ? { args: ["-p", FILE_ASK], via: "file" } : { args: ["-p"], via: "arg" };
  }
  if (app === "codex") {
    return {
      // read-only for questions; images need to write one file into their own empty folder
      args: ["exec", "--skip-git-repo-check", "--color", "never", "--sandbox", opts.image ? "workspace-write" : "read-only", "--output-last-message", ANSWER_FILE, "-"],
      via: "stdin",
      lastMessageFile: ANSWER_FILE,
    };
  }
  // gemini: question on standard input; no --yolo, so it cannot run commands or edit files without asking
  return { args: ["-p", "Answer the request given above. Reply with only the answer."], via: "stdin" };
}

/** Removes colour codes, thinking blocks and tool chatter so only the answer is left. */
export function cleanOutput(raw: string): string {
  /* eslint-disable no-control-regex -- removing terminal colour codes is the point */
  return String(raw ?? "")
    .replace(/\x1b\][^\x07]*(\x07|\x1b\\)/g, "")
    .replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, "")
    /* eslint-enable no-control-regex */
    .replace(/<think>[\s\S]*?<\/think>/g, "")
    .replace(/\r\n/g, "\n")
    .split("\n")
    .filter((l) => !/^\s*(Loaded cached credentials|Data collection is disabled|\[(?:info|debug|warn)\])/i.test(l))
    .join("\n")
    .trim()
    .slice(0, 200_000);
}

/** Variables never passed to the tools: Paperloop's own secrets, and API keys that would bypass your subscription. */
export function safeEnv(env: Record<string, string | undefined>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(env)) {
    if (v === undefined) continue;
    if (/^PAPERLOOP_.*(KEY|TOKEN|SECRET)/i.test(k) || /(_API_KEY|^XAI_|^OPENAI_API|^GEMINI_API|^GOOGLE_API_KEY)/i.test(k)) continue;
    out[k] = v;
  }
  return out;
}

/** "Explain why…" errors in plain words. */
export function explainFailure(app: AppId, code: number | null, stderr: string, timedOut: boolean): string {
  const name = APPS[app].name;
  const s = cleanOutput(stderr).toLowerCase();
  if (timedOut) return `${name} took too long and was stopped. Try a shorter request, or again later.`;
  if (/\b(login|log in|sign in|unauthori[sz]ed|not authenticated|authenticate)/.test(s)) return `${name} isn't signed in. Open a terminal, run ${APPS[app].bin}, and sign in once.`;
  if (/limit|quota|rate|too many|429|usage cap/.test(s)) return `${name} says you've hit your plan's limit for now. Paperloop will use another app; try ${name} again later.`;
  const tail = cleanOutput(stderr).split("\n").filter(Boolean).slice(-2).join(" ").slice(0, 300);
  return `${name} stopped (code ${code ?? "?"})${tail ? `: ${tail}` : "."}`;
}

// --- Images via Codex ($imagegen) -----------------------------------------------------------

export function codexImagePrompt(prompt: string, width: number, height: number, fileBase: string): string {
  const g = (a: number, b: number): number => (b ? g(b, a % b) : a);
  const d = g(width, height) || 1;
  return [
    `Use $imagegen to create ONE image and save it in the current folder as ${fileBase}.png.`,
    `Picture: ${prompt.trim()}`,
    `Shape: ${width / d}:${height / d} (${width}x${height} or the closest size you can make).`,
    "No text, letters, words, logos or watermark anywhere in the picture; leave clean space for a headline.",
    "Do not create or change any other file. When done, reply with only the file name.",
  ].join("\n");
}

// --- Antigravity job cards ---------------------------------------------------------------------

export const ANTIGRAVITY_DIR = ["Jobs", "Antigravity"];
export const ANTIGRAVITY_DONE = ["Jobs", "Antigravity", "done"];

/** A job card Antigravity can follow on its own once you say "do the jobs in this folder". */
export function antigravityCard(job: { title: string; prompt: string; width: number; height: number; fileBase: string }): string {
  return [
    `# Paperloop job: ${job.title.trim() || "image"}`,
    "",
    "Status: TODO",
    "",
    "## What to make",
    `One image with Nano Banana Pro. ${job.prompt.trim()}`,
    "",
    "## Rules",
    `- Size ${job.width}x${job.height} (or the closest you can make with the same shape).`,
    "- No text, letters, words, logos or watermark in the picture; Paperloop adds the headline.",
    `- Save it as \`done/${job.fileBase}.png\` next to this file. Do not change or delete any other file.`,
    "- When finished, change the Status line above to DONE.",
    "",
    "## How to run (for you)",
    "Open Antigravity in your Paperloop folder and say: “Do every TODO job card in Jobs/Antigravity.”",
  ].join("\n");
}

/** Prompt to check the day's trends; answer in the format parseResearchAnswer reads. */
export function trendsPrompt(niche: string, where: string[]): string {
  return [
    `Niche: "${niche.trim()}". Platforms: ${where.length ? where.join(", ") : "YouTube Shorts, Instagram Reels, Pinterest"}.`,
    "Search live (X posts, the web) for what people are talking about in this niche in the last 48 hours. Answer in EXACTLY this format:",
    "",
    "TRENDS:",
    "- (up to 8 things moving right now, each with the source in brackets)",
    "KEYWORDS:",
    "- (15 phrases people are typing or posting right now)",
    "QUESTIONS:",
    "- (8 questions or complaints people are posting)",
    "",
    "Only what you actually found. No invented numbers.",
  ].join("\n");
}
