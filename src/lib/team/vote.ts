// Voting table: the team shows what it can do, everyone votes blind, the OWNER votes last and decides. Pure logic (tested).
// Kinds of round:
//  - compete: several members do the same job (who's best at it?)
//  - apps:    one member does the job on EVERY installed AI app (which app suits this member?)
//  - skill:   one member, old skill vs proposed new skill (keep or undo the change?)
//  - quiz:    one member answers a question about its craft; the others and the owner judge it.
import { APP_LABEL, MEMBER_IDS, dayOf, isMember, member, type MemberId } from "./team.ts";
import type { AppId } from "../ai-apps/apps.ts";

export type VoteKind = "compete" | "apps" | "skill" | "quiz";
export const VOTE_KINDS: { id: VoteKind; name: string; about: string }[] = [
  { id: "compete", name: "Who's best at it", about: "Several members do the same job; everyone votes blind." },
  { id: "apps", name: "Which AI app", about: "One member does the job on every AI app; the winner can become its app (with your OK)." },
  { id: "skill", name: "Old vs new skill", about: "One member with its current skill vs the proposed change. Keep or undo." },
  { id: "quiz", name: "Skill check", about: "One member answers a question about its craft; the team and you judge it." },
];
export const isVoteKind = (x: unknown): x is VoteKind => VOTE_KINDS.some((k) => k.id === x);

export const VOTE_DIR = ["Tables", "Voting"];
export const VOTE_DATA_DIR = ["Tables", "Voting", "data"];
export const ROUNDS_FILE = "rounds.jsonl";
export const ENTRY_LABELS = ["A", "B", "C", "D", "E", "F"];

export type Entry = { label: string; member: MemberId; app?: AppId; variant?: "old" | "new"; text: string; by: string };
export type Mark = { label: string; score: number; why: string };
export type Ballot = { voter: MemberId; marks: Mark[]; pick: string; why: string; by: string };
export type OwnerVote = { pick: string; reason: string; at: number };
export type Round = {
  id: string;
  at: number;
  kind: VoteKind;
  topic: string;
  task: string;
  /** The member being tested (apps / skill / quiz). */
  subject?: MemberId;
  entries: Entry[];
  failed: { who: string; error: string }[];
  ballots: Ballot[];
  owner?: OwnerVote;
  status: "waiting" | "done" | "dropped";
  /** Skill rounds: the skill version the proposal was based on. */
  basedOn?: number;
};

/** The job the entrants do. */
export function voteTask(kind: VoteKind, topic: string, subject?: MemberId): string {
  const t = topic.trim();
  if (kind === "quiz") {
    const m = member(subject ?? "writer");
    return t ? `Question about your craft (${m.craft}): ${t}` : `Explain, with one concrete example for an Indian creator, the 3 most important things a master of ${m.craft} does that beginners miss.`;
  }
  return t || "Write 3 scroll-stopping hooks (max 12 words each) for a 40-second Short about money mistakes people make in their 20s.";
}

/** What an entrant is told. The skill text is passed in so old/new skills can be compared on the same job. */
export function entryPrompt(id: MemberId, task: string, skill: string, notebook = ""): string {
  const m = member(id);
  return [
    `You are ${m.name}, the specialist for ${m.craft}, working for a solo creator in India.`,
    `What a master of your craft does: ${m.mastery.join("; ")}.`,
    skill.trim() ? `YOUR SKILL (follow it):\n${skill.slice(0, 6000)}` : "",
    notebook.trim() ? `YOUR NOTEBOOK (newest last; "to check" lessons are not proven):\n${notebook.slice(-3000)}` : "",
    "Give the real thing, ready to use. Plain words. Never invent numbers, quotes or sources. No preamble.",
    `TASK:\n${task}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** Who votes: in "compete" the entrants vote on each other (never on themselves); otherwise up to 4 other members, Critic first. */
export function votersFor(kind: VoteKind, entrants: MemberId[], subject?: MemberId): MemberId[] {
  if (kind === "compete") return [...new Set(entrants)];
  const pool: MemberId[] = ["critic", "analyst", "seo", "writer", "researcher", "designer", "factchecker", "producer"];
  return pool.filter((x) => x !== subject).slice(0, 4);
}

/** Entries a voter may score: never their own. */
export const visibleTo = (voter: MemberId, kind: VoteKind, entries: Entry[]) => (kind === "compete" ? entries.filter((e) => e.member !== voter) : entries);

export function ballotPrompt(voter: MemberId, task: string, entries: { label: string; text: string }[]): string {
  const m = member(voter);
  return [
    `You are ${m.name} (${m.craft}) on a small creator team. You vote in a BLIND round: same task, answers labelled ${entries.map((e) => e.label).join(", ")}. You don't know who or which AI wrote them.`,
    "Score each 1-10: did it do the task exactly, is it accurate, usable as-is, and good from YOUR craft's point of view? Be strict and specific; don't favour length; don't guess the author.",
    `TASK:\n${task}`,
    ...entries.map((e) => `ANSWER ${e.label}:\n${e.text.slice(0, 5000)}`),
    'Reply JSON only: {"marks":[{"label":"A","score":7,"why":"one short sentence"}],"pick":"A","why":"one plain sentence"}',
  ].join("\n\n");
}

/** Reads a vote/judge answer. Only allowed labels count; the pick falls back to the top score. */
export function parseMarks(raw: unknown, labels: string[]): { marks: Mark[]; pick: string; why: string } | null {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const list = Array.isArray(o.marks) ? o.marks : Array.isArray(o.scores) ? o.scores : [];
  const seen = new Set<string>();
  const marks: Mark[] = [];
  for (const x of list) {
    const s = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
    const label = String(s.label ?? "").trim().toUpperCase();
    if (!labels.includes(label) || seen.has(label)) continue;
    seen.add(label);
    marks.push({ label, score: Math.max(0, Math.min(10, Math.round(Number(s.score) || 0))), why: String(s.why ?? "").replace(/\s+/g, " ").slice(0, 300) });
  }
  if (!marks.length) return null;
  const top = [...marks].sort((a, b) => b.score - a.score)[0].label;
  const named = String(o.pick ?? "").trim().toUpperCase();
  return { marks, pick: labels.includes(named) && seen.has(named) ? named : top, why: String(o.why ?? "").replace(/\s+/g, " ").slice(0, 400) };
}

export type Tally = { label: string; avg: number; votes: number; marks: number };

/** Average score and first-choice votes per entry; the team's pick = most votes, then best average. */
export function tally(r: Pick<Round, "entries" | "ballots">): { rows: Tally[]; teamPick: string | null; split: boolean } {
  const rows = r.entries.map((e) => {
    const ms = r.ballots.flatMap((b) => b.marks.filter((m) => m.label === e.label));
    return { label: e.label, avg: ms.length ? Math.round((ms.reduce((s, m) => s + m.score, 0) / ms.length) * 10) / 10 : 0, votes: r.ballots.filter((b) => b.pick === e.label).length, marks: ms.length };
  });
  const sorted = [...rows].sort((a, b) => b.votes - a.votes || b.avg - a.avg);
  if (!r.ballots.length || !sorted.length) return { rows, teamPick: null, split: false };
  const split = sorted.length > 1 && sorted[0].votes === sorted[1].votes && sorted[0].avg === sorted[1].avg;
  return { rows, teamPick: sorted[0].label, split };
}

/** Owner's final vote. Returns the finished round, or why not. */
export function finalise(r: Round, pick: string, reason: string, at: number): { ok: true; round: Round } | { ok: false; error: string } {
  if (r.status !== "waiting") return { ok: false, error: "This round is already finished." };
  const p = String(pick ?? "").trim().toUpperCase();
  if (!r.entries.some((e) => e.label === p)) return { ok: false, error: `Pick one of ${r.entries.map((e) => e.label).join(", ")}.` };
  return { ok: true, round: { ...r, status: "done", owner: { pick: p, reason: String(reason ?? "").replace(/\s+/g, " ").trim().slice(0, 500), at } } };
}

export function entryName(e: Entry): string {
  if (e.variant) return `${member(e.member).name} · ${e.variant === "new" ? "new skill" : "current skill"}`;
  if (e.app) return `${member(e.member).name} on ${APP_LABEL[e.app]}`;
  return member(e.member).name;
}

/** "Writer won — you agreed with the team (3 of 4 votes)". */
export function verdictLine(r: Round): string {
  if (!r.owner) return "Waiting for your vote.";
  if (r.kind === "quiz") return `Your verdict on ${r.subject ? member(r.subject).name : "the answer"}: ${r.owner.reason || "accepted"}. Team average ${tally(r).rows[0]?.avg ?? 0}/10.`;
  const win = r.entries.find((e) => e.label === r.owner!.pick);
  const t = tally(r);
  const agree = t.teamPick === r.owner.pick;
  return `${win ? entryName(win) : r.owner.pick} wins. ${t.teamPick ? (agree ? "You agreed with the team." : `The team picked ${t.teamPick}; you overruled.`) : "No team votes."}${r.owner.reason ? ` Your reason: ${r.owner.reason}` : ""}`;
}

/** The round as a readable document (names revealed only when done). */
export function roundMarkdown(r: Round): string {
  const t = tally(r);
  const done = r.status === "done";
  const lines = [`# Vote: ${VOTE_KINDS.find((k) => k.id === r.kind)?.name ?? r.kind} · ${dayOf(r.at)}`, "", r.subject ? `Member tested: ${member(r.subject).name}` : "", `Topic: ${r.topic || "(default)"}`, "", "## Task", "", r.task, ""];
  if (done) lines.push("## Result", "", verdictLine(r), "");
  lines.push("## Votes", "");
  for (const row of t.rows) lines.push(`- ${row.label}${done ? ` (${entryName(r.entries.find((e) => e.label === row.label)!)})` : ""}: ${row.votes} first-choice, average ${row.avg}/10`);
  lines.push("");
  for (const b of r.ballots) lines.push(`- ${member(b.voter).name} (${b.by}) picked ${b.pick}: ${b.why} ${b.marks.map((m) => `[${m.label} ${m.score}: ${m.why}]`).join(" ")}`);
  lines.push("");
  for (const e of r.entries) lines.push(`## Answer ${e.label}${done ? `: ${entryName(e)} (${e.by})` : ""}`, "", e.text, "");
  for (const f of r.failed) lines.push(`## ${f.who} didn't answer`, "", f.error, "");
  return lines.filter((l, i, a) => !(l === "" && a[i - 1] === "")).join("\n");
}

const asApp = (x: unknown): AppId | undefined => (["grok", "codex", "gemini"].includes(String(x)) ? (x as AppId) : undefined);

/** Reads rounds.jsonl (each change appends the whole round; the latest copy per id wins). Newest first. */
export function parseRounds(text: string): Round[] {
  const byId = new Map<string, Round>();
  for (const line of String(text ?? "").split("\n")) {
    if (!line.trim()) continue;
    try {
      const o = JSON.parse(line) as Record<string, unknown>;
      const id = String(o.id ?? "").slice(0, 80);
      if (!id || !isVoteKind(o.kind)) continue;
      const entries = (Array.isArray(o.entries) ? o.entries : []).flatMap((x: Record<string, unknown>) =>
        x && isMember(x.member) && ENTRY_LABELS.includes(String(x.label))
          ? [{ label: String(x.label), member: x.member, ...(asApp(x.app) ? { app: asApp(x.app) } : {}), ...(x.variant === "old" || x.variant === "new" ? { variant: x.variant } : {}), text: String(x.text ?? "").slice(0, 20000), by: String(x.by ?? "").slice(0, 60) } as Entry]
          : [],
      );
      const labels = entries.map((e) => e.label);
      const ballots = (Array.isArray(o.ballots) ? o.ballots : []).flatMap((b: Record<string, unknown>) => {
        if (!b || !isMember(b.voter)) return [];
        const p = parseMarks({ marks: b.marks, pick: b.pick, why: b.why }, labels);
        return p ? [{ voter: b.voter, ...p, by: String(b.by ?? "").slice(0, 60) } as Ballot] : [];
      });
      const ow = o.owner as Record<string, unknown> | undefined;
      byId.set(id, {
        id,
        at: Number(o.at) || 0,
        kind: o.kind,
        topic: String(o.topic ?? "").slice(0, 300),
        task: String(o.task ?? "").slice(0, 3000),
        ...(isMember(o.subject) ? { subject: o.subject } : {}),
        entries,
        failed: (Array.isArray(o.failed) ? o.failed : []).map((f: Record<string, unknown>) => ({ who: String(f?.who ?? "").slice(0, 60), error: String(f?.error ?? "").slice(0, 400) })),
        ballots,
        ...(ow && labels.includes(String(ow.pick)) ? { owner: { pick: String(ow.pick), reason: String(ow.reason ?? "").slice(0, 500), at: Number(ow.at) || 0 } } : {}),
        status: o.status === "done" || o.status === "dropped" ? o.status : "waiting",
        ...(Number.isInteger(o.basedOn) ? { basedOn: o.basedOn as number } : {}),
      });
    } catch {
      /* skip */
    }
  }
  return [...byId.values()].sort((a, b) => b.at - a.at);
}

export type BoardRow = { member: MemberId; entered: number; won: number; avg: number; voted: number; agreed: number };

/**
 * Per member: rounds entered, wins (owner's pick), average score received, and how often its vote matched yours.
 * "agreed" is the useful one: it shows whose judgement is closest to yours.
 */
export function voteBoard(rounds: Round[]): BoardRow[] {
  const done = rounds.filter((r) => r.status === "done" && r.owner);
  return MEMBER_IDS.map((id) => {
    let entered = 0,
      won = 0,
      voted = 0,
      agreed = 0;
    const scores: number[] = [];
    for (const r of done) {
      const mine = r.kind === "compete" ? r.entries.filter((e) => e.member === id) : r.subject === id ? r.entries : [];
      if (mine.length) {
        entered++;
        if (r.kind === "compete" && mine.some((e) => e.label === r.owner!.pick)) won++;
        for (const e of mine) for (const b of r.ballots) for (const m of b.marks) if (m.label === e.label && r.kind === "compete") scores.push(m.score);
      }
      const b = r.ballots.find((x) => x.voter === id);
      if (b) {
        voted++;
        if (b.pick === r.owner!.pick) agreed++;
      }
    }
    return { member: id, entered, won, avg: scores.length ? Math.round((scores.reduce((s, x) => s + x, 0) / scores.length) * 10) / 10 : 0, voted, agreed };
  });
}

/** Lessons written into notebooks after the owner decides. */
export function roundLessons(r: Round): { member: MemberId; text: string }[] {
  if (r.status !== "done" || !r.owner) return [];
  const win = r.entries.find((e) => e.label === r.owner!.pick);
  if (!win) return [];
  const why = r.owner.reason ? ` Owner's reason: ${r.owner.reason}` : "";
  const out: { member: MemberId; text: string }[] = [];
  if (r.kind === "compete") {
    for (const e of r.entries) out.push({ member: e.member, text: e.label === win.label ? `Won a vote on "${r.task.slice(0, 120)}".${why}` : `Lost a vote on "${r.task.slice(0, 120)}" to ${member(win.member).name}.${why}` });
  } else if (r.subject) {
    out.push({ member: r.subject, text: `Vote (${r.kind}) on "${r.task.slice(0, 120)}": owner picked ${entryName(win)}.${why}` });
  }
  for (const b of r.ballots) if (b.pick !== win.label) out.push({ member: b.voter, text: `My vote (${b.pick}) differed from the owner's (${win.label}) on "${r.task.slice(0, 80)}".${why}` });
  return out;
}

/** "B because it names the price" / "b" / "B - shorter" → pick + reason. */
export function parsePick(text: string, labels: string[]): { pick: string; reason: string } | null {
  const m = /^\s*([a-f])\b[\s,:.\-–—]*(?:because\s+)?([\s\S]*)$/i.exec(String(text ?? ""));
  if (!m) return null;
  const pick = m[1].toUpperCase();
  return labels.includes(pick) ? { pick, reason: m[2].trim().slice(0, 500) } : null;
}
