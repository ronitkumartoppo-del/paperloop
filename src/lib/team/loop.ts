// Task loop: a member gives a job to its AI app, the Critic checks the result on a DIFFERENT app, the feedback goes back to
// the same app, and so on: max 3 rounds. Stuck twice → a different app takes round 3. Then it comes to the owner.
// Pure logic (tested). Every round is saved in the table's chat.
import { member, type MemberId } from "./team.ts";

export const MAX_ROUNDS = 3;

/** "task: write 5 hooks…" or "/task …" starts a loop. Returns the job, or null. */
export function taskFrom(text: string): string | null {
  const m = /^\s*\/?task\b\s*[:\-–—]?\s*([^\s:\-–—][\s\S]*)$/i.exec(String(text ?? ""));
  const job = m?.[1]?.trim();
  return job ? job.slice(0, 4000) : null;
}

export type Attempt = { round: number; output: string; by: string; pass: boolean; score: number; problems: string[]; feedback: string };

export function workPrompt(id: MemberId, job: string, skill: string, notebook: string, before: Attempt[]): string {
  const m = member(id);
  const last = before[before.length - 1];
  return [
    `You are ${m.name}, the specialist for ${m.craft}, working for a solo creator in India.`,
    `What a master of your craft does: ${m.mastery.join("; ")}.`,
    skill.trim() ? `YOUR SKILL (follow it):\n${skill.slice(0, 6000)}` : "",
    notebook.trim() ? `YOUR NOTEBOOK (newest last; the owner's words win):\n${notebook.slice(-3000)}` : "",
    `THE JOB:\n${job}`,
    last
      ? `YOUR LAST ATTEMPT (round ${last.round}):\n${last.output.slice(0, 6000)}\n\nTHE CRITIC'S CHECK: ${last.score}/10, not ready.\nProblems:\n${last.problems.map((p) => `- ${p}`).join("\n") || "- (none listed)"}\nWhat to do: ${last.feedback}\n\nFix every problem. Keep what was good. Give the full new version, not a list of changes.`
      : "Give the finished thing, ready to use. Plain words. Never invent numbers, quotes or sources (say what to check instead). No preamble.",
  ]
    .filter(Boolean)
    .join("\n\n");
}

export function checkPrompt(id: MemberId, job: string, output: string, round: number): string {
  const m = member(id);
  return [
    `You are the Critic on a small creator team. ${m.name} (${m.craft}) did this job. Check it strictly before it goes to the owner. Round ${round} of ${MAX_ROUNDS}.`,
    "Checklist: does exactly what the job asks (count, length, format, platform); specific, not generic; no invented facts, numbers or quotes; legal and platform-safe (affiliate links disclosed); plain words; usable as-is.",
    `THE JOB:\n${job}`,
    `THE RESULT:\n${output.slice(0, 8000)}`,
    'Reply JSON only: {"pass":true|false,"score":1-10,"problems":["short, specific"],"feedback":"what to change, in one or two plain sentences"}. Pass only at 8/10 or more with no serious problem.',
  ].join("\n\n");
}

/** Reads the Critic's check. Unreadable = not passed (never let unchecked work through as "passed"). */
export function parseCheck(raw: unknown): { pass: boolean; score: number; problems: string[]; feedback: string; readable: boolean } {
  const o = (raw && typeof raw === "object" ? raw : null) as Record<string, unknown> | null;
  if (!o) return { pass: false, score: 0, problems: ["The check couldn't be read."], feedback: "Check again.", readable: false };
  const score = Math.max(0, Math.min(10, Math.round(Number(o.score) || 0)));
  const problems = (Array.isArray(o.problems) ? o.problems : []).map((p) => String(p).replace(/\s+/g, " ").slice(0, 200)).filter(Boolean).slice(0, 8);
  const pass = (o.pass === true || o.pass === "true") && score >= 8;
  return { pass, score, problems, feedback: String(o.feedback ?? "").replace(/\s+/g, " ").slice(0, 600), readable: true };
}

/** Same app again, unless it failed twice: then round 3 goes to another app. */
export function workerApp<A extends string>(own: A, round: number, fails: number, installed: A[]): A {
  if (round >= MAX_ROUNDS && fails >= 2) return installed.find((a) => a !== own) ?? own;
  return own;
}

/** The checker never marks its own homework: a different app from the worker when one exists. */
export function checkerApp<A extends string>(worker: A, criticOwn: A, installed: A[]): A {
  if (criticOwn !== worker && installed.includes(criticOwn)) return criticOwn;
  return installed.find((a) => a !== worker) ?? worker;
}

export function checkLine(a: Attempt): string {
  return a.pass
    ? `Round ${a.round} check: ✅ ${a.score}/10. Ready for you.`
    : `Round ${a.round} check: ✗ ${a.score}/10.\n${a.problems.map((p) => `• ${p}`).join("\n")}${a.feedback ? `\nFix: ${a.feedback}` : ""}`;
}

export function endLine(list: Attempt[]): string {
  const last = list[list.length - 1];
  if (!last) return "The task didn't run.";
  if (last.pass) return `Done in ${last.round} ${last.round === 1 ? "round" : "rounds"}. Rate it 👍 or 👎 (with a reason) so the team learns.`;
  return `Not right after ${list.length} rounds. Your call: tell the team what to change, or take the best version above.`;
}
