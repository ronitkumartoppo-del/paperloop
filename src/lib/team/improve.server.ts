// Self-improvement on the laptop: skill versions, 👍/👎 feedback, the Improver, approve / reject / undo. Server only.
// Files (never overwritten): Tables/Team/Skills/<Name> skill vN.md, Tables/Team/data/feedback.jsonl.
import { promises as fs } from "node:fs";
import path from "node:path";
import { appendTo, baseFolder, listDir, readText, saveNew } from "../files/folder.server";
import { safeRelDir } from "../files/paths";
import { askApp } from "../ai-apps/run.server";
import type { AppId } from "../ai-apps/apps";
import { APP_LABEL, MEMBER_IDS, appFor, countUse, dayOf, isMember, jsonFrom, lessonLine, member, type MemberId, type TableId } from "./team";
import {
  FEEDBACK_DIR,
  FEEDBACK_FILE,
  MIN_FEEDBACK,
  SKILL_DIR,
  checkProposal,
  improverPrompt,
  latestPerMessage,
  latestVersion,
  parseFeedback,
  scoreboard,
  skillName,
  startingSkill,
  type Feedback,
  type Proposal,
  type Rating,
} from "./improve";
import { addLesson, installedApps, loadDay, readNotebook, readTeam, updateTeam } from "./team.server";

async function skillFiles(): Promise<string[]> {
  return listDir(SKILL_DIR);
}

/** The member's current skill (creates version 1 the first time). */
export async function readSkill(id: MemberId): Promise<{ version: number; text: string }> {
  const names = await skillFiles();
  const v = latestVersion(names, id);
  if (v === 0) {
    const text = startingSkill(id);
    try {
      await saveNew(SKILL_DIR, skillName(id, 1), text);
    } catch {
      /* no folder (e.g. read-only): still answer */
    }
    return { version: 1, text };
  }
  return { version: v, text: (await readText(SKILL_DIR, skillName(id, v))) ?? startingSkill(id) };
}

export async function skillVersions(id: MemberId): Promise<number[]> {
  const names = await skillFiles();
  const top = latestVersion(names, id);
  const out: number[] = [];
  for (let v = top; v >= 1; v--) if (names.includes(skillName(id, v))) out.push(v);
  return out;
}

export async function readVersion(id: MemberId, v: number): Promise<string | null> {
  return readText(SKILL_DIR, skillName(id, Math.max(1, Math.floor(v))));
}

async function skillSince(id: MemberId, version: number): Promise<number> {
  if (version <= 1) return 0;
  const file = path.join(path.resolve(baseFolder()), safeRelDir(SKILL_DIR), skillName(id, version));
  const st = await fs.stat(file).catch(() => null);
  return st?.mtimeMs ?? 0;
}

async function saveVersion(id: MemberId, text: string): Promise<number> {
  const v = latestVersion(await skillFiles(), id) + 1;
  // Exclusive create: if another save raced us, this throws instead of overwriting.
  await saveNew(SKILL_DIR, skillName(id, v), text);
  return v;
}

// --- Feedback -------------------------------------------------------------------------------

export async function readFeedback(): Promise<Feedback[]> {
  return parseFeedback((await readText(FEEDBACK_DIR, FEEDBACK_FILE)) ?? "");
}

/** 👍/👎 on one member message. The message must really exist in that table's chat. */
export async function rate(o: { table: TableId; day?: string; msgId: string; rating: Rating; reason?: string; via?: "app" | "phone" }): Promise<{ ok: true; feedback: Feedback } | { ok: false; error: string }> {
  const { chat } = await loadDay(o.table, o.day);
  const msg = chat.find((m) => m.id === o.msgId);
  if (!msg) return { ok: false, error: "Couldn't find that message." };
  if (!isMember(msg.who)) return { ok: false, error: "Only team members' messages can be rated." };
  const f: Feedback = { at: Date.now(), msgId: msg.id, table: o.table, member: msg.who, rating: o.rating, reason: String(o.reason ?? "").replace(/\s+/g, " ").trim().slice(0, 500), excerpt: msg.text.replace(/\s+/g, " ").slice(0, 300), via: o.via ?? "app" };
  await appendTo(FEEDBACK_DIR, FEEDBACK_FILE, `${JSON.stringify(f)}\n`);
  return { ok: true, feedback: f };
}

export async function ratingsFor(table: TableId, day?: string): Promise<Record<string, Rating>> {
  const ids = new Set((await loadDay(table, day)).chat.map((m) => m.id));
  const out: Record<string, Rating> = {};
  for (const f of latestPerMessage(await readFeedback())) if (ids.has(f.msgId)) out[f.msgId] = f.rating;
  return out;
}

export async function scores() {
  return scoreboard(await readFeedback(), MEMBER_IDS, Date.now());
}

// --- The Improver ---------------------------------------------------------------------------

/** Proposes one small skill edit from the feedback since the current version. Waits for the owner. */
export async function improve(id: MemberId): Promise<{ ok: true; proposal: Proposal; by: string } | { ok: false; error: string }> {
  const { version, text } = await readSkill(id);
  const since = await skillSince(id, version);
  const fb = latestPerMessage(await readFeedback()).filter((f) => f.member === id && f.at > since);
  if (fb.length < MIN_FEEDBACK) return { ok: false, error: `${member(id).name} needs at least ${MIN_FEEDBACK} 👍/👎 since the last skill change (has ${fb.length}).` };
  const installed = await installedApps();
  if (!installed.length) return { ok: false, error: "No AI app is installed on this computer yet (Connect tab → AI apps)." };
  const cfg = await readTeam();
  // The Improver uses a different app from the member's own when it can, so it doesn't mark its own homework.
  const own = appFor(cfg, id);
  const order = (["gemini", "grok", "codex"] as AppId[]).filter((a) => installed.includes(a));
  const pick = order.find((a) => a !== own) ?? order[0];
  await updateTeam((c) => countUse(c, pick, dayOf(Date.now())));
  const r = await askApp(pick, improverPrompt(id, text, fb, await readNotebook(id).catch(() => ""), cfg.rejected[id] ?? []), { label: `improve ${member(id).name}` });
  if (!r.ok) return { ok: false, error: r.error };
  const c = checkProposal(jsonFrom(r.text), id, text, version, Date.now());
  if (!c.ok) return { ok: false, error: c.why };
  await updateTeam((x) => ({ ...x, proposals: { ...x.proposals, [id]: c.proposal } }));
  // Keep-or-undo test: same job with the current skill and the new one, voted blind by the team. If the team clearly
  // prefers the current skill, the change is dropped without bothering the owner.
  const t = await keepOrUndo(id, text, c.proposal);
  if (!t.ok) return { ok: false, error: t.error };
  const proposal = { ...c.proposal, ...(t.round ? { round: t.round } : {}), tested: t.tested };
  await updateTeam((x) => (x.proposals[id]?.at === c.proposal.at ? { ...x, proposals: { ...x.proposals, [id]: proposal } } : x));
  return { ok: true, proposal, by: APP_LABEL[pick] };
}

async function keepOrUndo(id: MemberId, oldSkill: string, p: Proposal): Promise<{ ok: true; round?: string; tested: string } | { ok: false; error: string }> {
  const vote = await import("./vote.server");
  const { tally, entryName } = await import("./vote");
  const r = await vote.startRound({ kind: "skill", topic: "", subject: id, oldSkill, newSkill: p.skill, basedOn: p.basedOn }).catch((e: unknown) => ({ ok: false as const, error: e instanceof Error ? e.message : "failed" }));
  if (!r.ok) return { ok: true, tested: `Not tested yet (${r.error}). Run "Old vs new skill" on the Voting table, or decide yourself.` };
  const t = tally(r.round);
  const win = r.round.entries.find((e) => e.label === t.teamPick);
  if (win?.variant === "old" && !t.split) {
    await vote.dropRound(r.round.id);
    await rejectProposal(id, "tried in a blind test; the current skill did better");
    return { ok: false, error: `Tested blind: the team preferred the current skill (${t.rows.map((x) => `${x.label} ${x.avg}/10`).join(", ")}), so the change "${p.change}" was dropped. It won't be proposed again.` };
  }
  return { ok: true, round: r.round.id, tested: win ? `Blind test: the team preferred ${entryName(win)}${t.split ? " (split vote)" : ""}. Cast your vote on the Voting table.` : "Blind test ran, but no team votes came back. Cast your vote on the Voting table." };
}

export async function approveProposal(id: MemberId): Promise<{ ok: true; version: number } | { ok: false; error: string }> {
  const p = (await readTeam()).proposals[id];
  if (!p) return { ok: false, error: `No skill change waiting for ${member(id).name}.` };
  const { version } = await readSkill(id);
  if (p.basedOn !== version) {
    await dropProposal(id);
    return { ok: false, error: "The skill changed since this was proposed. Run Improve again." };
  }
  const v = await saveVersion(id, p.skill);
  await dropProposal(id);
  await addLesson(id, lessonLine("owner", `Approved skill v${v}: ${p.change}`, Date.now())).catch(() => undefined);
  return { ok: true, version: v };
}

export async function rejectProposal(id: MemberId, reason: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const p = (await readTeam()).proposals[id];
  if (!p) return { ok: false, error: `No skill change waiting for ${member(id).name}.` };
  const why = reason.replace(/\s+/g, " ").trim().slice(0, 200);
  if (p.round) await import("./vote.server").then((v) => v.dropRound(p.round!)).catch(() => undefined);
  await updateTeam((c) => {
    const rest = { ...c.proposals };
    delete rest[id];
    return { ...c, proposals: rest, rejected: { ...c.rejected, [id]: [...(c.rejected[id] ?? []), `${p.change}${why ? ` (owner: ${why})` : ""}`].slice(-30) } };
  });
  await addLesson(id, lessonLine("owner", `Rejected skill change "${p.change}"${why ? `: ${why}` : ""}`, Date.now())).catch(() => undefined);
  return { ok: true };
}

async function dropProposal(id: MemberId) {
  const p = (await readTeam()).proposals[id];
  if (p?.round) await import("./vote.server").then((v) => v.dropRound(p.round!)).catch(() => undefined);
  await updateTeam((c) => {
    const rest = { ...c.proposals };
    delete rest[id];
    return { ...c, proposals: rest };
  });
}

/** Undo: an older version comes back as a NEW version (history is never rewritten). */
export async function restoreVersion(id: MemberId, v: number): Promise<{ ok: true; version: number } | { ok: false; error: string }> {
  const text = await readVersion(id, v);
  if (!text) return { ok: false, error: `Version ${v} not found.` };
  const nv = await saveVersion(id, text);
  await dropProposal(id);
  await addLesson(id, lessonLine("owner", `Went back to skill v${v} (saved as v${nv})`, Date.now())).catch(() => undefined);
  return { ok: true, version: nv };
}

let improving = false;

/** Once a week (when switched on): every member with enough new feedback gets a proposal. Nothing changes without the owner. */
export async function weeklyImprove(): Promise<void> {
  if (improving) return;
  const cfg = await readTeam();
  const today = dayOf(Date.now());
  if (!cfg.improveWeekly) return;
  if (cfg.lastImprove && Date.now() - new Date(`${cfg.lastImprove}T00:00:00`).getTime() < 7 * 86_400_000) return;
  improving = true;
  try {
    await updateTeam((c) => ({ ...c, lastImprove: today }));
    for (const id of MEMBER_IDS) if (!(await readTeam()).proposals[id]) await improve(id).catch(() => undefined);
  } finally {
    improving = false;
  }
}
