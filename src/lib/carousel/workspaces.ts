// Platform workspaces + the plain logic behind their tools. Pure code, tested (workspaces.test.ts).
import type { Platform } from "./types.ts";

export type WorkspaceId = "youtube" | "pinterest" | "instagram" | "x" | "facebook" | "reddit" | "blog" | "amazon" | "products" | "bluesky" | "snapchat" | "tumblr";
export type Section = "overview" | "chat" | "create" | "tools" | "calendar" | "library" | "report";

export type WorkspaceDef = {
  id: WorkspaceId;
  name: string;
  color: string;
  blurb: string;
  /** Outputs ticked when you open Create here. */
  outputs: Platform[];
  /** Templates picked when you open Create here. */
  templates?: Partial<Record<Platform, string>>;
  affiliate?: boolean;
};

export const WORKSPACES: WorkspaceDef[] = [
  { id: "youtube", name: "YouTube", color: "#ff0033", blurb: "Titles, thumbnails, scripts, descriptions", outputs: ["youtube", "ytScript", "shortScript"] },
  { id: "pinterest", name: "Pinterest", color: "#e60023", blurb: "Pins per keyword, boards, seasons", outputs: ["pinterest"], templates: { pinterest: "keyword" } },
  { id: "instagram", name: "Instagram", color: "#d62976", blurb: "Carousels, Reels, grid, hashtags", outputs: ["carousel", "shortScript"] },
  { id: "x", name: "X", color: "#111111", blurb: "Threads, single posts", outputs: ["thread"] },
  { id: "facebook", name: "Facebook", color: "#1877f2", blurb: "Page posts, group posts", outputs: ["thread", "carousel"] },
  { id: "reddit", name: "Reddit", color: "#ff4500", blurb: "Helpful posts that don't get removed", outputs: ["reddit"], templates: { reddit: "guide" } },
  { id: "blog", name: "Blog", color: "#0f766e", blurb: "SEO articles, exports", outputs: ["blog"] },
  { id: "amazon", name: "Amazon", color: "#ff9900", blurb: "KDP books, Associates, Merch", outputs: ["blog", "pinterest"], templates: { blog: "roundup", pinterest: "product" }, affiliate: true },
  { id: "bluesky", name: "Bluesky", color: "#1185fe", blurb: "Short posts, international affiliate offers", outputs: ["thread"], affiliate: true },
  { id: "snapchat", name: "Snapchat", color: "#e6c800", blurb: "Spotlight videos, Stories, India deals", outputs: ["shortScript"], affiliate: true },
  { id: "tumblr", name: "Tumblr", color: "#36465d", blurb: "Aesthetic posts, quotes, art, digital products", outputs: ["pinterest"], affiliate: true },
  { id: "products", name: "Products", color: "#7c3aed", blurb: "Digital products: idea → launch", outputs: ["pinterest", "carousel"] },
];

export const SECTIONS: { id: Section; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "chat", label: "Team chat" },
  { id: "create", label: "Create" },
  { id: "tools", label: "Tools" },
  { id: "calendar", label: "Calendar" },
  { id: "library", label: "Library" },
  { id: "report", label: "Report" },
];

export function workspaceDef(id: string): WorkspaceDef {
  return WORKSPACES.find((w) => w.id === id) ?? WORKSPACES[0];
}

// --- Work log ----------------------------------------------------------------

export type WorkStatus = "draft" | "scheduled" | "posted";
export type WorkItem = {
  id: string;
  ws: WorkspaceId;
  /** What it is, e.g. "Pinterest pin", "YouTube titles", "Thumbnail". */
  kind: string;
  title: string;
  /** Plain text of the piece, ready to copy. */
  body: string;
  keyword?: string;
  seo?: number;
  createdAt: number;
  status: WorkStatus;
  /** Planned day (YYYY-MM-DD) when scheduled. */
  date?: string;
};

/** Which workspace an output belongs to. */
export const OUTPUT_HOME: Record<Platform, WorkspaceId> = {
  carousel: "instagram",
  pinterest: "pinterest",
  thread: "x",
  reddit: "reddit",
  blog: "blog",
  youtube: "youtube",
  ytScript: "youtube",
  shortScript: "youtube",
  adScript: "instagram",
  breakdown: "youtube",
};

export function cleanWork(raw: unknown): WorkItem | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const ws = WORKSPACES.some((w) => w.id === o.ws) ? (o.ws as WorkspaceId) : null;
  if (!ws || typeof o.id !== "string") return null;
  const status: WorkStatus = o.status === "posted" || o.status === "scheduled" ? o.status : "draft";
  return {
    id: o.id.slice(0, 40),
    ws,
    kind: String(o.kind ?? "Post").slice(0, 40),
    title: String(o.title ?? "Untitled").slice(0, 200),
    body: String(o.body ?? "").slice(0, 20_000),
    keyword: typeof o.keyword === "string" ? o.keyword.slice(0, 90) : undefined,
    seo: typeof o.seo === "number" ? Math.max(0, Math.min(100, Math.round(o.seo))) : undefined,
    createdAt: typeof o.createdAt === "number" ? o.createdAt : Date.now(),
    status,
    date: typeof o.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(o.date) ? o.date : undefined,
  };
}

/** Report = work done: counts by kind, by status, per day, average SEO. */
export function workReport(items: WorkItem[], now = Date.now(), days = 30) {
  const since = now - days * 86_400_000;
  const recent = items.filter((i) => i.createdAt >= since);
  const byKind = new Map<string, number>();
  for (const i of recent) byKind.set(i.kind, (byKind.get(i.kind) ?? 0) + 1);
  const perDay: { day: string; made: number }[] = [];
  for (let d = days - 1; d >= 0; d--) {
    const key = new Date(now - d * 86_400_000).toISOString().slice(0, 10);
    perDay.push({ day: key, made: recent.filter((i) => new Date(i.createdAt).toISOString().slice(0, 10) === key).length });
  }
  const seo = recent.filter((i) => typeof i.seo === "number");
  const week = items.filter((i) => i.createdAt >= now - 7 * 86_400_000).length;
  return {
    total: recent.length,
    week,
    drafts: recent.filter((i) => i.status === "draft").length,
    scheduled: recent.filter((i) => i.status === "scheduled").length,
    posted: recent.filter((i) => i.status === "posted").length,
    byKind: [...byKind.entries()].sort((a, b) => b[1] - a[1]),
    perDay,
    avgSeo: seo.length ? Math.round(seo.reduce((a, i) => a + (i.seo ?? 0), 0) / seo.length) : null,
  };
}

// --- YouTube: title scoring ---------------------------------------------------

const POWER = /\b(best|worst|secret|mistakes?|never|stop|why|how|truth|actually|vs|tested|honest|cheap|fast|easy|ultimate|before you)\b/i;

/** 0-100. Keyword present (esp. early), 40-70 chars, a number, a power word, no ALL CAPS shouting. */
export function scoreTitle(title: string, keyword: string): { score: number; notes: string[] } {
  const t = title.trim();
  const notes: string[] = [];
  let s = 0;
  const kw = keyword.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
  const lower = t.toLowerCase();
  const hasKw = kw.length > 0 && kw.every((w) => lower.includes(w.replace(/s$/, "")));
  if (hasKw) {
    s += 35;
    if (kw.some((w) => lower.indexOf(w.replace(/s$/, "")) < 25)) s += 10;
    else notes.push("Move the keyword nearer the start");
  } else notes.push("Add the keyword");
  if (t.length >= 40 && t.length <= 70) s += 20;
  else notes.push(t.length > 70 ? `Too long (${t.length}/70), it gets cut off` : `Short (${t.length}); 40-70 works best`);
  if (/\d/.test(t)) s += 10;
  else notes.push("A number often lifts clicks");
  if (POWER.test(t)) s += 15;
  else notes.push("Add a curiosity or power word");
  const caps = t.split(/\s+/).filter((w) => w.length > 3 && w === w.toUpperCase() && /[A-Z]/.test(w)).length;
  if (caps <= 1) s += 10;
  else notes.push("Too many ALL-CAPS words");
  return { score: Math.min(100, s), notes };
}

// --- Pinterest: seasonal planner + links ---------------------------------------

export type Moment = { name: string; month: number; day: number; niches: string };

/** Big search moments. Pinterest users plan ~45 days ahead, so pins should go live before "start by". */
export const MOMENTS: Moment[] = [
  { name: "New Year", month: 1, day: 1, niches: "planners, goals, fitness, budgeting" },
  { name: "Valentine's Day", month: 2, day: 14, niches: "gifts, recipes, date ideas" },
  { name: "Spring cleaning", month: 3, day: 20, niches: "home, organising, cleaning" },
  { name: "Easter", month: 4, day: 5, niches: "crafts, recipes, kids" },
  { name: "Mother's Day", month: 5, day: 10, niches: "gifts, brunch, printables" },
  { name: "Summer", month: 6, day: 21, niches: "travel, outdoor, BBQ, kids activities" },
  { name: "Back to school", month: 8, day: 20, niches: "planners, lunch ideas, organisation" },
  { name: "Halloween", month: 10, day: 31, niches: "costumes, decor, treats" },
  { name: "Black Friday", month: 11, day: 27, niches: "deals, gift guides, affiliate roundups" },
  { name: "Christmas", month: 12, day: 25, niches: "gift guides, recipes, decor, printables" },
];

/** Moments coming up within `horizonDays`, with the day to start pinning (45 days before). */
export function upcomingMoments(now: Date, horizonDays = 120, leadDays = 45) {
  const out: { name: string; date: string; startBy: string; daysLeft: number; late: boolean; niches: string }[] = [];
  for (const y of [now.getFullYear(), now.getFullYear() + 1]) {
    for (const m of MOMENTS) {
      const d = new Date(Date.UTC(y, m.month - 1, m.day));
      const days = Math.round((d.getTime() - now.getTime()) / 86_400_000);
      if (days < 0 || days > horizonDays) continue;
      const start = new Date(d.getTime() - leadDays * 86_400_000);
      out.push({ name: m.name, date: d.toISOString().slice(0, 10), startBy: start.toISOString().slice(0, 10), daysLeft: days, late: start.getTime() < now.getTime(), niches: m.niches });
    }
  }
  return out.sort((a, b) => a.daysLeft - b.daysLeft);
}

/** Adds tracking tags so you can see which pin/post sent the click. Keeps existing query params. */
export function utmLink(url: string, source: string, campaign: string, content = ""): string {
  let u: URL;
  try {
    u = new URL(url.trim());
  } catch {
    return "";
  }
  if (!/^https?:$/.test(u.protocol)) return "";
  const slug = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  u.searchParams.set("utm_source", slug(source) || "paperloop");
  u.searchParams.set("utm_medium", "social");
  if (campaign.trim()) u.searchParams.set("utm_campaign", slug(campaign));
  if (content.trim()) u.searchParams.set("utm_content", slug(content));
  return u.toString();
}

/** Amazon Associates: put your tracking tag on an Amazon product link. */
export function amazonTagLink(url: string, tag: string): string {
  let u: URL;
  try {
    u = new URL(url.trim());
  } catch {
    return "";
  }
  if (!/(^|\.)amazon\.[a-z.]+$/i.test(u.hostname) && !/^amzn\.(to|eu|asia)$/i.test(u.hostname)) return "";
  if (!/^[a-z0-9-]{3,40}$/i.test(tag.trim())) return "";
  u.searchParams.set("tag", tag.trim());
  return u.toString();
}

// --- X: thread splitter --------------------------------------------------------

/** Split long text into numbered tweets under the limit, breaking at sentences, then words. */
export function splitThread(text: string, limit = 280): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const sentences = clean.split(/(?<=[.!?])\s+/);
  const room = limit - 6; // room for " 10/12"
  const parts: string[] = [];
  let cur = "";
  for (const s of sentences) {
    if (s.length > room) {
      for (const w of s.split(" ")) {
        if ((cur + " " + w).trim().length > room) {
          if (cur) parts.push(cur.trim());
          cur = w;
        } else cur = `${cur} ${w}`;
      }
      continue;
    }
    if ((cur + " " + s).trim().length > room) {
      parts.push(cur.trim());
      cur = s;
    } else cur = `${cur} ${s}`;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts.length === 1 ? parts : parts.map((p, i) => `${p} ${i + 1}/${parts.length}`);
}

// --- Reddit: self-promotion check -----------------------------------------------

/** Flags what usually gets Reddit posts removed. A guide, not each subreddit's real rules. */
export function redditCheck(title: string, body: string): { ok: boolean; issues: string[] } {
  const text = `${title}\n${body}`;
  const issues: string[] = [];
  const links = (text.match(/https?:\/\//g) ?? []).length;
  if (links > 1) issues.push(`${links} links: most subreddits remove posts with several links`);
  if (/\b(affiliate|use my code|discount code|link in (bio|profile)|check out my|subscribe|buy now)\b/i.test(text))
    issues.push("Sounds like promotion: say it openly or remove it (many subs ban self-promo)");
  if (/\b(amzn\.to|amazon\.[a-z.]+\/(dp|gp)|bit\.ly|tinyurl)\b/i.test(text)) issues.push("Shortened or affiliate-looking link");
  if (title.length > 300) issues.push("Title over 300 characters");
  if (/[A-Z]{6,}/.test(title)) issues.push("ALL-CAPS in the title looks like clickbait");
  if (body.trim().split(/\s+/).length < 40) issues.push("Very short body: add real detail so it's useful on its own");
  if (/#\w/.test(text)) issues.push("Hashtags look out of place on Reddit");
  return { ok: issues.length === 0, issues };
}

// --- Amazon KDP: backend keywords ----------------------------------------------

/** KDP gives 7 keyword boxes; pack phrases into them without repeating title words or going over the limit. */
export function packKdpKeywords(phrases: string[], title: string, perBox = 50, boxes = 7): string[] {
  const titleWords = new Set(title.toLowerCase().split(/\W+/).filter(Boolean));
  const seen = new Set<string>();
  const cleaned = phrases
    .map((p) =>
      p
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w && !titleWords.has(w) && !/^(best|top|cheap|new|kindle|book|amazon|free)$/.test(w))
        .join(" "),
    )
    .filter((p) => p.length > 2 && !seen.has(p) && (seen.add(p), true));
  const out: string[] = Array.from({ length: boxes }, () => "");
  for (const p of cleaned) {
    const i = out.findIndex((b) => (b ? `${b} ${p}` : p).length <= perBox);
    if (i < 0) continue;
    out[i] = out[i] ? `${out[i]} ${p}` : p;
  }
  return out;
}

// --- Products: go / no-go scorecard -------------------------------------------

export type ProductStage = "idea" | "research" | "decide" | "meet" | "build" | "review" | "test" | "launch" | "done";
export const STAGES: { id: ProductStage; label: string; hint: string }[] = [
  { id: "idea", label: "Idea", hint: "Write it down; where did it come from?" },
  { id: "research", label: "Research", hint: "Demand, what already sells, buyer complaints" },
  { id: "decide", label: "Decide", hint: "Score it: build, change the angle, or skip" },
  { id: "meet", label: "Meeting", hint: "Board + team chat: agree how to make it; say 'go' in plain words" },
  { id: "build", label: "Build", hint: "Outline, content, file, mockups" },
  { id: "review", label: "Review", hint: "Quality checklist, typos, trademark warning" },
  { id: "test", label: "Test", hint: "Fake-door posts, price test, beta testers" },
  { id: "launch", label: "Launch", hint: "Listing copy, images, launch posts" },
  { id: "done", label: "Done", hint: "Live. Note what you learned" },
];

export type Scores = { demand: number; competition: number; effort: number; price: number; fit: number };

/** Each 1-10. Competition and effort count against. Returns 0-100 and a verdict. */
export function productVerdict(s: Scores): { score: number; verdict: "Build it" | "Change the angle" | "Skip"; why: string } {
  const c = (n: number) => Math.min(10, Math.max(1, Math.round(n)));
  const v = c(s.demand) * 0.3 + (11 - c(s.competition)) * 0.2 + (11 - c(s.effort)) * 0.15 + c(s.price) * 0.15 + c(s.fit) * 0.2;
  const score = Math.round(((v - 1) / 9) * 100);
  if (c(s.demand) <= 3) return { score, verdict: "Skip", why: "Too little demand: nobody is searching for it." };
  if (score >= 65) return { score, verdict: "Build it", why: "Demand is there and the odds are on your side." };
  if (score >= 45)
    return {
      score,
      verdict: "Change the angle",
      why: c(s.competition) >= 7 ? "Crowded: niche it down (who exactly is it for?)." : "Close: lower the effort or raise the value.",
    };
  return { score, verdict: "Skip", why: "The numbers don't add up yet. Park it and revisit." };
}

export const REVIEW_CHECKLIST = [
  "Title promises exactly what's inside",
  "Every page / section is there and in order",
  "Spell-checked and proofread once out loud",
  "Works on phone and print (if printable)",
  "No brand names, characters or logos you don't own",
  "Fonts and images are licensed for commercial use",
  "File names and cover are clean and clear",
  "Delivery tested: you bought / downloaded it yourself",
];

// --- Bluesky / Snapchat helpers (owner-locked 2026-12-09) ------------------------------------

/** Bluesky post check: 300 characters max, affiliate links need a disclosure. */
export function blueskyCheck(text: string): { chars: number; ok: boolean; notes: string[] } {
  const t = String(text ?? "");
  const chars = [...t].length;
  const notes: string[] = [];
  if (chars > 300) notes.push(`${chars - 300} characters too long (Bluesky allows 300). Split it into a thread.`);
  const hasLink = /https?:\/\/|\b(amzn\.to|amazon\.|flipkart|bit\.ly)\b/i.test(t);
  if (hasLink && !/(#ad\b|affiliate|commission|sponsored)/i.test(t)) notes.push('Has a link but no disclosure: add "affiliate link" or #ad.');
  if (!chars) notes.push("Empty post.");
  return { chars, ok: notes.length === 0, notes };
}

/** Snapchat Spotlight check from the planned video: vertical, short, hook early, paid partnerships labelled. */
export function snapCheck(o: { seconds: number; hookSeconds: number; brandDeal: boolean; labelled: boolean; caption: string }): string[] {
  const out: string[] = [];
  if (!(o.seconds > 0)) out.push("Set the video length.");
  else if (o.seconds > 60) out.push("Spotlight takes up to 60 seconds; aim for 15-30.");
  if (o.hookSeconds > 2) out.push("Put the hook in the first 1-2 seconds.");
  if (o.brandDeal && !o.labelled) out.push("Brand or affiliate content must use Snapchat's paid partnership label.");
  if ([...String(o.caption ?? "")].length > 160) out.push("Keep the caption under 160 characters.");
  return out;
}

/** Tumblr check. Its rules ban blogs made mainly for affiliate marketing, deceptive links and mass automated posting. */
export function tumblrCheck(o: { text: string; tags: string[]; recentWithLinks: number; recentTotal: number }): string[] {
  const out: string[] = [];
  const t = String(o.text ?? "");
  const link = /https?:\/\/|\b(amzn\.to|amazon\.|flipkart|bit\.ly)\b/i.test(t);
  if (!t.trim()) out.push("Empty post.");
  if (!o.tags.length) out.push("Add a few tags: that's how people find posts on Tumblr.");
  if (o.tags.length > 20) out.push("Too many tags; keep the most relevant ones.");
  if (link && !/(#ad\b|affiliate|commission|sponsored)/i.test(t)) out.push('Link without disclosure: add "affiliate link".');
  const share = (o.recentWithLinks + (link ? 1 : 0)) / Math.max(1, o.recentTotal + 1);
  if (link && share > 0.2) out.push("Too many link posts lately. Tumblr bans blogs made mainly for affiliate marketing: keep links to about 1 in 5 posts.");
  if (link && t.replace(/https?:\/\/\S+/g, "").trim().length < 40) out.push("Link-only posts look like spam. Give something useful first.");
  return out;
}
