// Planning board: future ideas as sticky notes on a cork board, joined by red strings.
// "Suggest when" recommends a start date with a reason. Pure + tested (no AI call needed).

import { MOMENTS, WORKSPACES, type WorkspaceId } from "./workspaces.ts";

export const NOTE_COLORS = ["yellow", "pink", "blue", "green", "orange"] as const;
export type NoteColor = (typeof NOTE_COLORS)[number];
export const NOTE_HEX: Record<NoteColor, string> = {
  yellow: "#fde68a",
  pink: "#fbcfe8",
  blue: "#bfdbfe",
  green: "#bbf7d0",
  orange: "#fed7aa",
};

export type PlanNote = {
  id: string;
  text: string;
  color: NoteColor;
  x: number;
  y: number;
  rot: number;
  ws?: WorkspaceId;
  /** Accepted start date (YYYY-MM-DD). No date = Someday. */
  start?: string;
  /** Suggested date waiting for the owner's OK. */
  suggest?: { date: string; why: string };
  createdAt: number;
};
export type PlanLink = { a: string; b: string };

export const BOARD_W = 1600;
export const BOARD_H = 1000;
export const NOTE_W = 190;
export const NOTE_H = 150;
/** Top-left area where undated notes start. */
export const SOMEDAY = { x: 20, y: 60, w: 430, h: 420 };

const day = 86_400_000;
const iso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (s: string) => new Date(`${s}T00:00:00Z`);

export function mondayOnOrAfter(d: Date): Date {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dow = x.getUTCDay(); // 0 Sun … 1 Mon
  const add = dow === 1 ? 0 : (8 - dow) % 7;
  return new Date(x.getTime() + add * day);
}

/** Words that tie an idea to a seasonal moment. */
const MOMENT_WORDS: Record<string, string[]> = {
  "New Year": ["new year", "resolution", "goal", "january"],
  "Valentine's Day": ["valentine", "love", "date night", "romantic"],
  "Spring cleaning": ["spring clean", "declutter", "cleaning"],
  Easter: ["easter", "egg hunt"],
  "Mother's Day": ["mother", "mom", "mum"],
  "Father's Day": ["father", "dad"],
  Summer: ["summer", "beach", "vacation", "holiday trip", "bbq", "barbecue"],
  "Back to school": ["back to school", "school", "student", "teacher"],
  Halloween: ["halloween", "spooky", "costume", "pumpkin"],
  "Black Friday": ["black friday", "deal", "sale", "cyber monday"],
  Thanksgiving: ["thanksgiving", "turkey"],
  Christmas: ["christmas", "xmas", "gift", "holiday", "santa", "advent"],
};

export function matchMoment(text: string): string | null {
  const t = text.toLowerCase();
  for (const m of MOMENTS) {
    const words = MOMENT_WORDS[m.name] ?? [m.name.toLowerCase()];
    if (words.some((w) => t.includes(w))) return m.name;
  }
  return null;
}

/** Ideas joined by strings, directly or through others. */
export function linkedGroup(id: string, links: PlanLink[]): Set<string> {
  const seen = new Set([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const l of links) {
      if (seen.has(l.a) && !seen.has(l.b)) {
        seen.add(l.b);
        grew = true;
      }
      if (seen.has(l.b) && !seen.has(l.a)) {
        seen.add(l.a);
        grew = true;
      }
    }
  }
  return seen;
}

export type Busy = { date?: string }[];

/** How many things already start / are planned in the week of `monday`. */
function load(monday: Date, notes: PlanNote[], work: Busy): number {
  const end = monday.getTime() + 7 * day;
  const inWeek = (s?: string) => !!s && utc(s).getTime() >= monday.getTime() && utc(s).getTime() < end;
  return notes.filter((n) => inWeek(n.start) || inWeek(n.suggest?.date)).length * 2 + work.filter((w) => inWeek(w.date)).length;
}

/**
 * Recommend a start date for one note:
 * 1. Seasonal idea → start 45 days before the moment (or now if already late).
 * 2. Joined by string to a dated idea → same week, so related work is done together.
 * 3. Otherwise → the quietest of the next 8 weeks (fewest planned posts and starts), earliest on ties.
 */
export function suggestStart(note: PlanNote, notes: PlanNote[], links: PlanLink[], work: Busy, now = new Date()): { date: string; why: string } {
  const thisMonday = mondayOnOrAfter(new Date(now.getTime() + day));
  const others = notes.filter((n) => n.id !== note.id);

  const moment = matchMoment(note.text);
  if (moment) {
    const m = MOMENTS.find((x) => x.name === moment)!;
    for (const y of [now.getUTCFullYear(), now.getUTCFullYear() + 1]) {
      const d = new Date(Date.UTC(y, m.month - 1, m.day));
      if (d.getTime() <= now.getTime()) continue;
      const start = new Date(d.getTime() - 45 * day);
      if (start.getTime() <= now.getTime())
        return { date: iso(thisMonday), why: `${moment} is ${Math.round((d.getTime() - now.getTime()) / day)} days away. Pins and posts need ~45 days to rank, so start now.` };
      return { date: iso(mondayOnOrAfter(start)), why: `${moment} is on ${iso(d)}. Starting 45 days early gives posts time to rank before people search.` };
    }
  }

  const group = linkedGroup(note.id, links);
  const tied = others.filter((n) => group.has(n.id) && (n.start || n.suggest?.date)).map((n) => (n.start ?? n.suggest!.date) as string);
  if (tied.length) {
    const first = tied.sort()[0];
    const d = utc(first).getTime() < thisMonday.getTime() ? thisMonday : mondayOnOrAfter(utc(first));
    const with_ = others.find((n) => (n.start ?? n.suggest?.date) === first)?.text ?? "a linked idea";
    return { date: iso(d), why: `Tied by string to "${with_.slice(0, 40)}". Same week, so you reuse the research and images.` };
  }

  let best = thisMonday;
  let bestLoad = Infinity;
  for (let i = 0; i < 8; i++) {
    const wk = new Date(thisMonday.getTime() + i * 7 * day);
    const l = load(wk, others, work);
    if (l < bestLoad) {
      best = wk;
      bestLoad = l;
    }
  }
  return {
    date: iso(best),
    why: bestLoad === 0 ? "Your quietest upcoming week: nothing else planned yet." : `Quietest of the next 8 weeks (${bestLoad} thing${bestLoad === 1 ? "" : "s"} already there).`,
  };
}

/** Suggest dates for every undated note, one after another so they spread out. */
export function suggestAll(notes: PlanNote[], links: PlanLink[], work: Busy, now = new Date()): PlanNote[] {
  const out = notes.map((n) => ({ ...n }));
  for (const n of out) {
    if (n.start) continue;
    n.suggest = suggestStart(n, out, links, work, now);
  }
  return out;
}

export function stampText(date: string): string {
  const d = utc(date);
  return `START ${d.getUTCDate()} ${d.toLocaleString("en", { month: "short", timeZone: "UTC" }).toUpperCase()}`;
}

/** Place a new note in the Someday corner on the first free spot (never exactly on another note). */
export function somedaySpot(taken: number | { x: number; y: number }[]): { x: number; y: number; rot: number } {
  const others = typeof taken === "number" ? [] : taken;
  const count = typeof taken === "number" ? taken : others.length;
  const rot = [-3, 2, -1.5, 3, -2.5, 1][count % 6];
  for (let i = 0; i < 24; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2) % 2;
    const nudge = Math.floor(i / 4) * 16;
    const spot = { x: SOMEDAY.x + 15 + col * (NOTE_W + 20) + nudge, y: SOMEDAY.y + 45 + row * (NOTE_H + 25) + nudge };
    if (!others.some((o) => Math.abs(o.x - spot.x) < 40 && Math.abs(o.y - spot.y) < 40)) return { ...spot, rot };
  }
  return { x: SOMEDAY.x + 15 + (count % 8) * 12, y: SOMEDAY.y + 45 + (count % 8) * 12, rot };
}

export function clampSpot(x: number, y: number): { x: number; y: number } {
  return { x: Math.max(0, Math.min(BOARD_W - NOTE_W, Math.round(x))), y: Math.max(0, Math.min(BOARD_H - NOTE_H, Math.round(y))) };
}

export function toggleLink(links: PlanLink[], a: string, b: string): PlanLink[] {
  if (a === b) return links;
  const has = links.some((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a));
  return has ? links.filter((l) => !((l.a === a && l.b === b) || (l.a === b && l.b === a))) : [...links, { a, b }];
}

const isWs = (v: unknown): v is WorkspaceId => WORKSPACES.some((w) => w.id === v);
const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

export function cleanPlans(raw: unknown): PlanNote[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 150).flatMap((x) => {
    if (!x || typeof x !== "object") return [];
    const o = x as Record<string, unknown>;
    if (typeof o.id !== "string" || typeof o.text !== "string") return [];
    const s = o.suggest && typeof o.suggest === "object" ? (o.suggest as Record<string, unknown>) : null;
    const spot = clampSpot(Number(o.x) || 0, Number(o.y) || 0);
    return [
      {
        id: o.id.slice(0, 40),
        text: o.text.slice(0, 400),
        color: (NOTE_COLORS as readonly string[]).includes(String(o.color)) ? (o.color as NoteColor) : "yellow",
        ...spot,
        rot: Math.max(-6, Math.min(6, Number(o.rot) || 0)),
        ...(isWs(o.ws) ? { ws: o.ws } : {}),
        ...(isDate(o.start) ? { start: o.start } : {}),
        ...(s && isDate(s.date) ? { suggest: { date: s.date, why: String(s.why ?? "").slice(0, 200) } } : {}),
        createdAt: Number(o.createdAt) || Date.now(),
      },
    ];
  });
}

export function cleanLinks(raw: unknown, notes: PlanNote[]): PlanLink[] {
  if (!Array.isArray(raw)) return [];
  const ids = new Set(notes.map((n) => n.id));
  return raw
    .filter((l): l is PlanLink => !!l && typeof l === "object" && ids.has((l as PlanLink).a) && ids.has((l as PlanLink).b) && (l as PlanLink).a !== (l as PlanLink).b)
    .slice(0, 400)
    .map((l) => ({ a: l.a, b: l.b }));
}
