// Self-improvement (Anthropic/Warp pattern): each member has a SKILL (principles, changed only with the owner's OK)
// and a NOTEBOOK (running notes). Owner gives 👍/👎 on messages. A scheduled Improver reads the feedback and proposes ONE
// small skill edit with reasons; the owner approves or rejects. Old versions are kept. Pure logic (tested).

import { member, dayOf, type MemberId, type TableId, isMember, isTable } from "./team.ts";

export type Rating = "up" | "down";
export type Feedback = { at: number; msgId: string; table: TableId; member: MemberId; rating: Rating; reason: string; excerpt: string; via: "app" | "phone" };

export const SKILL_DIR = ["Tables", "Team", "Skills"];
export const FEEDBACK_DIR = ["Tables", "Team", "data"];
export const FEEDBACK_FILE = "feedback.jsonl";
export const skillPrefix = (id: MemberId) => `${member(id).name} skill v`;
export const skillName = (id: MemberId, v: number) => `${skillPrefix(id)}${v}.md`;

/** Highest version number among the member's skill files (0 = none yet). */
export function latestVersion(names: string[], id: MemberId): number {
  const pre = skillPrefix(id);
  let best = 0;
  for (const n of names) {
    if (!n.startsWith(pre) || !n.endsWith(".md")) continue;
    const v = Number(n.slice(pre.length, -3));
    if (Number.isInteger(v) && v > best) best = v;
  }
  return best;
}

/** Version 1: principles with the why, from the member's craft. */
export function startingSkill(id: MemberId): string {
  const m = member(id);
  return [
    `# ${m.name} skill`,
    "",
    `Craft: ${m.craft}.`,
    "",
    "## Principles (each with the why)",
    ...m.mastery.map((x) => `- ${x[0].toUpperCase()}${x.slice(1)}. Why: this is what separates good work from forgettable work in this craft.`),
    "- Plain words a 15-year-old understands. Why: the owner and the audience both read fast on phones.",
    "- Give the real thing, not a description of it. Why: the owner wants to use the output as-is.",
    "",
    "## Owner's taste",
    "- (filled in by approved improvements)",
    "",
  ].join("\n");
}

export function parseFeedback(text: string): Feedback[] {
  const out: Feedback[] = [];
  for (const line of String(text ?? "").split("\n")) {
    if (!line.trim()) continue;
    try {
      const o = JSON.parse(line) as Record<string, unknown>;
      if (!isMember(o.member) || !isTable(o.table) || (o.rating !== "up" && o.rating !== "down")) continue;
      out.push({
        at: Number(o.at) || 0,
        msgId: String(o.msgId ?? "").slice(0, 80),
        table: o.table,
        member: o.member,
        rating: o.rating,
        reason: String(o.reason ?? "").slice(0, 500),
        excerpt: String(o.excerpt ?? "").slice(0, 300),
        via: o.via === "phone" ? "phone" : "app",
      });
    } catch {
      /* skip */
    }
  }
  return out;
}

/** Latest rating per message wins (the owner can change their mind). */
export function latestPerMessage(list: Feedback[]): Feedback[] {
  const m = new Map<string, Feedback>();
  for (const f of [...list].sort((a, b) => a.at - b.at)) m.set(f.msgId || `${f.at}`, f);
  return [...m.values()];
}

/** Week starts Monday, as YYYY-MM-DD. */
export function weekOf(at: number): string {
  const d = new Date(at);
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day);
  return dayOf(d.getTime());
}

export type ScoreRow = { member: MemberId; weeks: { week: string; up: number; down: number; rate: number }[]; trend: "up" | "down" | "flat" | "new" };

/** 👍 rate per member per week (last n weeks), with a simple trend: this week vs the weeks before. */
export function scoreboard(list: Feedback[], members: MemberId[], now: number, n = 6): ScoreRow[] {
  const fb = latestPerMessage(list);
  const weeks: string[] = [];
  for (let i = n - 1; i >= 0; i--) weeks.push(weekOf(now - i * 7 * 86_400_000));
  return members.map((id) => {
    const rows = weeks.map((w) => {
      const mine = fb.filter((f) => f.member === id && weekOf(f.at) === w);
      const up = mine.filter((f) => f.rating === "up").length;
      const down = mine.length - up;
      return { week: w, up, down, rate: mine.length ? Math.round((up / mine.length) * 100) : -1 };
    });
    const last = rows[rows.length - 1];
    const before = rows.slice(0, -1).filter((r) => r.rate >= 0);
    const avg = before.length ? before.reduce((s, r) => s + r.rate, 0) / before.length : -1;
    const trend: ScoreRow["trend"] = last.rate < 0 || avg < 0 ? "new" : last.rate > avg + 5 ? "up" : last.rate < avg - 5 ? "down" : "flat";
    return { member: id, weeks: rows, trend };
  });
}

export type Proposal = { member: MemberId; at: number; basedOn: number; change: string; why: string; evidence: string[]; skill: string; /** Keep-or-undo test: the blind vote round id and what the team said. */ round?: string; tested?: string };

export const MIN_FEEDBACK = 3;

/** The improver's prompt: current skill + feedback since the last change + unchecked lessons. One small edit only. */
export function improverPrompt(id: MemberId, skill: string, fb: Feedback[], notes: string, rejected: string[]): string {
  const m = member(id);
  const lines = fb.slice(-60).map((f) => `- ${f.rating === "up" ? "👍" : "👎"} [${f.table}] "${f.excerpt.slice(0, 160)}"${f.reason ? ` — owner: ${f.reason}` : ""}`);
  return [
    `You are the Improver for the team's ${m.name} (${m.craft}). You read how the OWNER reacted to ${m.name}'s messages and propose ONE small, focused edit to ${m.name}'s skill file.`,
    "Rules:",
    "- Smallest edit that captures a clear, repeated signal. If there is no clear signal, propose no change.",
    "- Assume single pieces of feedback can be wrong; act on patterns (2+ similar signals) or an explicit owner instruction.",
    "- Write principles with the why, not rigid rules.",
    "- Keep everything else in the skill exactly as it is. Keep the '# ' title line.",
    "- Unchecked notebook lessons may be used only if the feedback supports them.",
    rejected.length ? `- The owner already REJECTED these ideas; don't propose them again: ${rejected.slice(-10).join(" | ")}` : "",
    `CURRENT SKILL:\n${skill.slice(0, 8000)}`,
    `OWNER FEEDBACK SINCE THE LAST CHANGE:\n${lines.join("\n") || "(none)"}`,
    notes.trim() ? `NOTEBOOK (recent):\n${notes.slice(-3000)}` : "",
    'Reply JSON only: {"change":"one plain sentence: what changes","why":"one or two plain sentences","evidence":["the feedback lines that prove it"],"skill":"the FULL new skill text"} or {"change":"","why":"no clear signal"} for no change.',
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** Sanity checks on the improver's answer. Returns a proposal, or why it was refused. */
export function checkProposal(raw: unknown, id: MemberId, current: string, basedOn: number, at: number): { ok: true; proposal: Proposal } | { ok: false; why: string } {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const change = String(o.change ?? "").trim().slice(0, 400);
  const why = String(o.why ?? "").trim().slice(0, 800);
  const skill = String(o.skill ?? "").replace(/\r/g, "").trim();
  if (!change) return { ok: false, why: why || "No clear signal in the feedback yet." };
  if (!skill) return { ok: false, why: "The improver didn't send the new skill." };
  if (skill === current.trim()) return { ok: false, why: "The proposed skill is the same as now." };
  if (!/^# /.test(skill)) return { ok: false, why: "The proposed skill lost its title; refused." };
  if (skill.length > Math.max(current.length * 1.6, current.length + 1500)) return { ok: false, why: "The edit is too big for 'one small change'; refused." };
  if (skill.length < current.length * 0.5) return { ok: false, why: "The edit removes too much; refused." };
  const evidence = (Array.isArray(o.evidence) ? o.evidence : []).map((e) => String(e).slice(0, 300)).filter(Boolean).slice(0, 10);
  return { ok: true, proposal: { member: id, at, basedOn, change, why, evidence, skill: skill.slice(0, 20000) } };
}

/** Simple line diff for the owner: lines removed and added. */
export function lineDiff(a: string, b: string): { removed: string[]; added: string[] } {
  const A = a.split("\n").map((s) => s.trimEnd());
  const B = b.split("\n").map((s) => s.trimEnd());
  const inA = new Set(A);
  const inB = new Set(B);
  return { removed: A.filter((l) => l.trim() && !inB.has(l)), added: B.filter((l) => l.trim() && !inA.has(l)) };
}

/** "👍", "👎 too long", "+1", "no — too salesy" → rating + reason. */
export function parseRating(text: string): { rating: Rating; reason: string } | null {
  const s = String(text ?? "").trim();
  const m = /^(?:(👍|👎|\+1|-1)|(yes|no|good|bad|nice|meh)\b)[\s,:—–-]*([\s\S]*)$/iu.exec(s);
  if (!m) return null;
  const word = m[1] ?? m[2] ?? "";
  const up = /^(👍|\+1|yes|good|nice)$/i.test(word);
  return { rating: up ? "up" : "down", reason: m[3].trim().slice(0, 500) };
}
