// Competitor tracker (from the Katran brief, docs/katran-brief.md).
// Pure + tested. Numbers come from: you typing/pasting them (manual), what a page shows (public)
// or an official API (api). Missing numbers stay missing: never counted as zero.

export const C_PLATFORMS = ["instagram", "youtube", "facebook", "tiktok", "x", "pinterest"] as const;
export type CPlatform = (typeof C_PLATFORMS)[number];
export const C_PLATFORM_LABEL: Record<CPlatform, string> = {
  instagram: "Instagram",
  youtube: "YouTube",
  facebook: "Facebook",
  tiktok: "TikTok",
  x: "X",
  pinterest: "Pinterest",
};

export const METRICS = ["views", "likes", "comments", "shares", "saves"] as const;
export type MetricName = (typeof METRICS)[number];
export type HowSeen = "manual" | "public" | "api";

export type Competitor = {
  id: string;
  platform: CPlatform;
  handle: string;
  url: string;
  name?: string;
  niche?: string;
  followers?: number;
  notes?: string;
  createdAt: number;
};

/** One look at a video's numbers at one moment. */
export type Snapshot = { at: number; values: Partial<Record<MetricName, number>>; how: HowSeen };

export type CVideo = {
  id: string;
  competitorId: string;
  url: string;
  title?: string;
  /** Publication time as ISO text (keeps the platform's own time). */
  publishedAt?: string;
  durationSec?: number;
  snapshots: Snapshot[];
  /** Comments pasted by you (kept word for word). */
  comments?: string[];
  createdAt: number;
};

/** Which numbers count as engagement on each platform (what that platform shows). */
export const ENGAGEMENT_PARTS: Record<CPlatform, MetricName[]> = {
  instagram: ["likes", "comments", "shares", "saves"],
  youtube: ["likes", "comments"],
  facebook: ["likes", "comments", "shares"],
  tiktok: ["likes", "comments", "shares", "saves"],
  x: ["likes", "comments"],
  pinterest: ["saves", "comments"],
};

/** "57,400" · "57.4K" · "1.2M" · "3 lakh" → number. Blank or junk → undefined. */
export function parseCount(raw: unknown): number | undefined {
  if (typeof raw === "number") return Number.isFinite(raw) && raw >= 0 ? Math.round(raw) : undefined;
  if (typeof raw !== "string") return undefined;
  const s = raw.trim().toLowerCase().replace(/,/g, "").replace(/\s+/g, " ");
  const m = s.match(/^(\d+(?:\.\d+)?)\s*(k|m|b|lakh|lac|cr|crore)?$/);
  if (!m) return undefined;
  const mult: Record<string, number> = { k: 1e3, m: 1e6, b: 1e9, lakh: 1e5, lac: 1e5, cr: 1e7, crore: 1e7 };
  return Math.round(Number(m[1]) * (m[2] ? mult[m[2]] : 1));
}

/** "0:45" · "45" · "45s" · "1:02" → seconds. */
export function parseDuration(raw: unknown): number | undefined {
  if (typeof raw === "number") return raw > 0 ? Math.round(raw) : undefined;
  if (typeof raw !== "string") return undefined;
  const s = raw.trim().toLowerCase();
  const mm = s.match(/^(\d+):(\d{1,2})$/);
  if (mm) return Number(mm[1]) * 60 + Number(mm[2]);
  const ss = s.match(/^(\d+)\s*s?$/);
  return ss ? Number(ss[1]) : undefined;
}

/** Newest known value of each number (a later look may not show every number). */
export function latest(v: CVideo): Partial<Record<MetricName, number>> {
  const out: Partial<Record<MetricName, number>> = {};
  for (const s of [...v.snapshots].sort((a, b) => a.at - b.at)) for (const k of METRICS) if (s.values[k] !== undefined) out[k] = s.values[k];
  return out;
}

export function median(nums: number[]): number | undefined {
  const a = nums.filter((n) => Number.isFinite(n)).sort((x, y) => x - y);
  if (!a.length) return undefined;
  const mid = Math.floor(a.length / 2);
  return a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2;
}

export type Score = { value: number | null; why: string };

/** Views ÷ the creator's median views (other videos). Needs 3+ other videos with views. */
export function outlier(v: CVideo, creatorVideos: CVideo[]): Score {
  const views = latest(v).views;
  if (views === undefined) return { value: null, why: "No view count yet." };
  const others = creatorVideos.filter((x) => x.id !== v.id).map((x) => latest(x).views).filter((n): n is number => n !== undefined);
  if (others.length < 3) return { value: null, why: `Need 3+ other videos from this creator (have ${others.length}).` };
  const med = median(others)!;
  if (med <= 0) return { value: null, why: "Creator's median views is 0." };
  return { value: Math.round((views / med) * 10) / 10, why: `${fmt(views)} views vs creator's usual ${fmt(med)}.` };
}

/** (sum of the platform's engagement numbers) ÷ views × 100. Lists what was missing instead of guessing. */
export function engagement(platform: CPlatform, values: Partial<Record<MetricName, number>>): Score & { missing: MetricName[] } {
  const parts = ENGAGEMENT_PARTS[platform];
  const missing = parts.filter((p) => values[p] === undefined);
  if (!values.views) return { value: null, why: "No view count, so no rate.", missing };
  const used = parts.filter((p) => values[p] !== undefined);
  if (!used.length) return { value: null, why: "No likes/comments/shares/saves recorded.", missing };
  const sum = used.reduce((t, p) => t + (values[p] ?? 0), 0);
  const value = Math.round((sum / values.views) * 1000) / 10;
  return { value, why: missing.length ? `Uses ${used.join(" + ")}. Not counted (unknown): ${missing.join(", ")}.` : `Uses ${used.join(" + ")}.`, missing };
}

/** Views gained per hour between the two newest looks. */
export function velocity(v: CVideo): Score {
  const withViews = v.snapshots.filter((s) => s.values.views !== undefined).sort((a, b) => a.at - b.at);
  if (withViews.length < 2) return { value: null, why: "Needs two looks at the views (check again later)." };
  const b = withViews[withViews.length - 1];
  // Compare with the newest earlier look that is at least 15 minutes older (pastes seconds apart say nothing).
  const a = [...withViews].reverse().find((s) => s.at <= b.at - 15 * 60_000);
  if (!a) return { value: null, why: "Looks are minutes apart. Check again in a few hours." };
  const hours = (b.at - a.at) / 3_600_000;
  const value = Math.round(((b.values.views! - a.values.views!) / hours) * 10) / 10;
  return { value, why: `+${fmt(b.values.views! - a.values.views!)} views in ${hours < 48 ? `${Math.round(hours * 10) / 10} h` : `${Math.round(hours / 24)} days`}.` };
}

/** Age of the video (hours) at its newest look, so we compare videos at similar ages. */
export function ageHours(v: CVideo): number | undefined {
  if (!v.publishedAt) return undefined;
  const pub = Date.parse(v.publishedAt);
  if (!Number.isFinite(pub) || !v.snapshots.length) return undefined;
  const last = Math.max(...v.snapshots.map((s) => s.at));
  return Math.max(0, Math.round((last - pub) / 3_600_000));
}

export function fmt(n: number): string {
  if (n >= 1e6) return `${Math.round(n / 1e5) / 10}M`;
  if (n >= 1e3) return `${Math.round(n / 100) / 10}K`;
  return String(Math.round(n * 10) / 10);
}

// ---------- India time (IST, UTC+5:30), used for every schedule ----------
const IST_MS = 330 * 60_000;
export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export function istParts(iso: string): { day: number; hour: number } | null {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  const d = new Date(t + IST_MS);
  return { day: d.getUTCDay(), hour: d.getUTCHours() };
}

/** When does this creator post (IST)? Counts per weekday and hour, plus the best-performing hours. */
export function postingPattern(videos: CVideo[]): { byDay: number[]; byHour: number[]; known: number; bestHours: { hour: number; outlier: number }[] } {
  const byDay = Array(7).fill(0);
  const byHour = Array(24).fill(0);
  const perHour: Record<number, number[]> = {};
  let known = 0;
  for (const v of videos) {
    const p = v.publishedAt ? istParts(v.publishedAt) : null;
    if (!p) continue;
    known++;
    byDay[p.day]++;
    byHour[p.hour]++;
    const o = outlier(v, videos.filter((x) => x.competitorId === v.competitorId)).value;
    if (o !== null) (perHour[p.hour] ??= []).push(o);
  }
  const bestHours = Object.entries(perHour)
    .map(([h, os]) => ({ hour: Number(h), outlier: Math.round(median(os)! * 10) / 10 }))
    .sort((a, b) => b.outlier - a.outlier)
    .slice(0, 3);
  return { byDay, byHour, known, bestHours };
}

/**
 * Two checks a day per creator, timed to THEIR posting habit (brief Part 3):
 * first check ~2 h after their most common posting hour (early numbers),
 * second ~10 h later (same-day growth). Default 10:00 + 20:00 IST until 3+ known post times.
 */
export function checkTimes(videos: CVideo[]): { times: string[]; why: string } {
  const { byHour, known } = postingPattern(videos);
  if (known < 3) return { times: ["10:00", "20:00"], why: `Default times: only ${known} post time${known === 1 ? "" : "s"} known (need 3).` };
  const top = byHour.indexOf(Math.max(...byHour));
  const first = (top + 2) % 24;
  const second = (first + 10) % 24;
  const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;
  const times = [first, second].sort((a, b) => a - b).map(hh);
  return { times, why: `Usually posts around ${hh(top)} IST. Check 2 h after (early numbers) and 10 h later (growth).` };
}

// ---------- Pasting numbers ----------
const HEAD: Record<string, keyof Row> = {
  url: "url", link: "url", views: "views", plays: "views", likes: "likes", comments: "comments", shares: "shares", sends: "shares",
  saves: "saves", published: "publishedAt", date: "publishedAt", posted: "publishedAt", duration: "durationSec", length: "durationSec", title: "title", caption: "title",
};
export type Row = { url: string; title?: string; publishedAt?: string; durationSec?: number } & Partial<Record<MetricName, number>>;

/**
 * Paste a table (comma or tab separated, first line = headings such as
 * url, views, likes, comments, shares, saves, published, duration, title)
 * or plain lines like "https://… views 120K likes 5.1K saves 900".
 */
export function parsePaste(text: string): { rows: Row[]; skipped: number } {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return { rows: [], skipped: 0 };
  const sep = lines[0].includes("\t") ? "\t" : ",";
  const head = lines[0].toLowerCase().split(sep).map((h) => HEAD[h.trim()]);
  const rows: Row[] = [];
  let skipped = 0;
  if (head.includes("url")) {
    for (const line of lines.slice(1)) {
      const cells = splitCells(line, sep);
      const r: Record<string, unknown> = {};
      head.forEach((k, i) => {
        if (!k || cells[i] === undefined || cells[i] === "") return;
        const c = cells[i];
        if (k === "url" || k === "title") r[k] = c.slice(0, k === "url" ? 500 : 300);
        else if (k === "publishedAt") r[k] = toIso(c);
        else if (k === "durationSec") r[k] = parseDuration(c);
        else r[k] = parseCount(c);
      });
      if (typeof r.url === "string" && /^https?:\/\//.test(r.url)) rows.push(r as Row);
      else skipped++;
    }
    return { rows, skipped };
  }
  for (const line of lines) {
    const url = line.match(/https?:\/\/\S+/)?.[0];
    if (!url) {
      skipped++;
      continue;
    }
    const r: Row = { url };
    const rest = line.replace(url, " ").toLowerCase();
    for (const [word, key] of Object.entries(HEAD)) {
      if (!METRICS.includes(key as MetricName)) continue;
      const m = rest.match(new RegExp(`${word}\\s*[:=]?\\s*([\\d.,]+\\s*(?:k|m|b|lakh|cr)?)\\b`)) ?? rest.match(new RegExp(`([\\d.,]+\\s*(?:k|m|b)?)\\s*${word}\\b`));
      const n = m ? parseCount(m[1]) : undefined;
      if (n !== undefined && r[key as MetricName] === undefined) r[key as MetricName] = n;
    }
    rows.push(r);
  }
  return { rows, skipped };
}

function splitCells(line: string, sep: string): string[] {
  if (sep === "\t") return line.split("\t").map((c) => c.trim());
  const out: string[] = [];
  let cur = "";
  let q = false;
  for (const ch of line) {
    if (ch === '"') q = !q;
    else if (ch === "," && !q) {
      out.push(cur.trim());
      cur = "";
    }
    else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

function toIso(s: string): string | undefined {
  const t = Date.parse(s);
  return Number.isFinite(t) ? new Date(t).toISOString() : undefined;
}

/** Add pasted rows: same URL → a new look (snapshot) on that video; new URL → new video. Never duplicates a video. */
export function mergeRows(videos: CVideo[], competitorId: string, rows: Row[], how: HowSeen, now = Date.now()): { videos: CVideo[]; added: number; updated: number } {
  const out = videos.map((v) => ({ ...v, snapshots: [...v.snapshots] }));
  let added = 0;
  let updated = 0;
  for (const r of rows) {
    const values: Partial<Record<MetricName, number>> = {};
    for (const k of METRICS) if (r[k] !== undefined) values[k] = r[k];
    const key = normUrl(r.url);
    const found = out.find((v) => normUrl(v.url) === key);
    if (found) {
      if (Object.keys(values).length) found.snapshots.push({ at: now, values, how });
      if (r.title && !found.title) found.title = r.title;
      if (r.publishedAt && !found.publishedAt) found.publishedAt = r.publishedAt;
      if (r.durationSec && !found.durationSec) found.durationSec = r.durationSec;
      found.snapshots = found.snapshots.slice(-30);
      updated++;
    } else {
      out.push({
        id: `v${now.toString(36)}${Math.random().toString(36).slice(2, 7)}`,
        competitorId,
        url: r.url,
        title: r.title,
        publishedAt: r.publishedAt,
        durationSec: r.durationSec,
        snapshots: Object.keys(values).length ? [{ at: now, values, how }] : [],
        createdAt: now,
      });
      added++;
    }
  }
  return { videos: out, added, updated };
}

export function normUrl(u: string): string {
  return u.trim().replace(/[?#].*$/, "").replace(/\/+$/, "").replace(/^https?:\/\/(www\.|m\.)?/, "").toLowerCase();
}

export type Ranked = { video: CVideo; creator?: Competitor; outlier: Score; engagement: Score; velocity: Score; age?: number; values: Partial<Record<MetricName, number>> };

/** Best research picks first: outlier ratio, then engagement, then views. */
export function rankVideos(videos: CVideo[], creators: Competitor[]): Ranked[] {
  return videos
    .map((v) => {
      const creator = creators.find((c) => c.id === v.competitorId);
      const values = latest(v);
      return {
        video: v,
        creator,
        values,
        outlier: outlier(v, videos.filter((x) => x.competitorId === v.competitorId)),
        engagement: engagement(creator?.platform ?? "instagram", values),
        velocity: velocity(v),
        age: ageHours(v),
      };
    })
    .sort((a, b) => (b.outlier.value ?? -1) - (a.outlier.value ?? -1) || (b.engagement.value ?? -1) - (a.engagement.value ?? -1) || (b.values.views ?? 0) - (a.values.views ?? 0));
}

// ---------- Comments (brief Part 6): quick sort without AI; the AI reading comes later ----------
const PRAISE = ["thank", "great", "love", "useful", "helpful", "amazing", "best", "so true", "needed this", "awesome", "perfect", "excellent", "🔥", "❤", "👏", "💯"];
const COMPLAINT = ["wrong", "fake", "bad", "worst", "misleading", "clickbait", "not true", "disagree", "scam", "boring", "useless", "hate"];
const STORY = ["i was", "i am", "i'm", "my ", "me too", "happened to me", "same here", "i had", "i have", "i lost", "i used to"];
const STOP = new Set("the a an and or but to of in on for is are was were it this that with you your i my me we our they be have has had at as so not do does just like what how why can if from by about all more get one".split(" "));

export type CommentGroups = { questions: string[]; praise: string[]; complaints: string[]; stories: string[]; other: string[]; repeated: { phrase: string; count: number }[]; positiveShare: number | null };

/** Sorts pasted comments into questions / praise / complaints / personal stories, and finds phrases many people repeat. */
export function groupComments(comments: string[]): CommentGroups {
  const g: CommentGroups = { questions: [], praise: [], complaints: [], stories: [], other: [], repeated: [], positiveShare: null };
  const counts = new Map<string, Set<number>>();
  comments.forEach((raw, i) => {
    const c = raw.trim();
    if (!c) return;
    const t = c.toLowerCase();
    if (c.includes("?")) g.questions.push(c);
    else if (COMPLAINT.some((w) => t.includes(w))) g.complaints.push(c);
    else if (STORY.some((w) => t.includes(w))) g.stories.push(c);
    else if (PRAISE.some((w) => t.includes(w))) g.praise.push(c);
    else g.other.push(c);
    const words = t.replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w));
    const seen = new Set<string>();
    for (let k = 0; k < words.length - 1; k++) seen.add(`${words[k]} ${words[k + 1]}`);
    for (const w of words) if (w.length > 4) seen.add(w);
    for (const p of seen) (counts.get(p) ?? counts.set(p, new Set()).get(p)!).add(i);
  });
  g.repeated = [...counts.entries()]
    .map(([phrase, ids]) => ({ phrase, count: ids.size }))
    .filter((x) => x.count >= 3 || (x.count >= 2 && x.phrase.includes(" ")))
    .sort((a, b) => b.count - a.count || b.phrase.length - a.phrase.length);
  // Drop single words already inside a shown phrase ("salary" when "salary disappears" is there).
  const pairs = g.repeated.filter((r) => r.phrase.includes(" "));
  g.repeated = g.repeated.filter((r) => r.phrase.includes(" ") || !pairs.some((p) => p.phrase.split(" ").includes(r.phrase) && p.count >= r.count - 1)).slice(0, 8);
  const judged = g.praise.length + g.complaints.length;
  g.positiveShare = judged >= 5 ? Math.round((g.praise.length / judged) * 100) : null;
  return g;
}

// ---------- Saved data guards ----------
const isPlat = (v: unknown): v is CPlatform => (C_PLATFORMS as readonly string[]).includes(String(v));
const str = (v: unknown, n: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : undefined);

export function cleanCompetitors(raw: unknown): Competitor[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 50).flatMap((x) => {
    if (!x || typeof x !== "object") return [];
    const o = x as Record<string, unknown>;
    if (typeof o.id !== "string" || !isPlat(o.platform) || typeof o.handle !== "string") return [];
    return [
      {
        id: o.id.slice(0, 40),
        platform: o.platform,
        handle: o.handle.slice(0, 80),
        url: str(o.url, 300) ?? "",
        name: str(o.name, 80),
        niche: str(o.niche, 80),
        followers: parseCount(o.followers),
        notes: str(o.notes, 500),
        createdAt: Number(o.createdAt) || Date.now(),
      },
    ];
  });
}

export function cleanVideos(raw: unknown, creators: Competitor[]): CVideo[] {
  if (!Array.isArray(raw)) return [];
  const ids = new Set(creators.map((c) => c.id));
  return raw.slice(0, 600).flatMap((x) => {
    if (!x || typeof x !== "object") return [];
    const o = x as Record<string, unknown>;
    if (typeof o.id !== "string" || typeof o.url !== "string" || !ids.has(String(o.competitorId))) return [];
    const snaps = Array.isArray(o.snapshots)
      ? (o.snapshots as Record<string, unknown>[]).slice(-30).flatMap((s) => {
          if (!s || typeof s !== "object") return [];
          const values: Partial<Record<MetricName, number>> = {};
          const sv = (s.values ?? {}) as Record<string, unknown>;
          for (const k of METRICS) {
            const n = parseCount(sv[k]);
            if (n !== undefined) values[k] = n;
          }
          const how: HowSeen = s.how === "api" || s.how === "public" ? s.how : "manual";
          return [{ at: Number(s.at) || Date.now(), values, how }];
        })
      : [];
    return [
      {
        id: o.id.slice(0, 40),
        competitorId: String(o.competitorId),
        url: o.url.slice(0, 500),
        title: str(o.title, 300),
        publishedAt: typeof o.publishedAt === "string" && Number.isFinite(Date.parse(o.publishedAt)) ? o.publishedAt : undefined,
        durationSec: parseDuration(o.durationSec),
        snapshots: snaps,
        comments: Array.isArray(o.comments) ? (o.comments as unknown[]).filter((c): c is string => typeof c === "string").map((c) => c.slice(0, 600)).slice(0, 300) : undefined,
        createdAt: Number(o.createdAt) || Date.now(),
      },
    ];
  });
}
