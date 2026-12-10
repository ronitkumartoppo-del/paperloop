// Voting table on the laptop: runs a round (entries → blind ballots), waits for the owner's vote, then saves the result,
// writes lessons into notebooks and hands the decision on (app choice / skill change). Files never overwritten:
// Tables/Voting/data/rounds.jsonl (append only) + Tables/Voting/<time> vote.md for each finished round.
import { randomUUID } from "node:crypto";
import { appendTo, readText, saveNew } from "../files/folder.server";
import { stamped } from "../files/paths";
import { serialized } from "../files/json-store.server";
import { askApp } from "../ai-apps/run.server";
import type { AppId } from "../ai-apps/apps";
import { APP_LABEL, chooseTeamApp, countUse, dayOf, jsonFrom, lessonLine, member, type MemberId } from "./team";
import {
  ENTRY_LABELS,
  ROUNDS_FILE,
  VOTE_DATA_DIR,
  VOTE_DIR,
  ballotPrompt,
  entryPrompt,
  finalise,
  parseMarks,
  parseRounds,
  roundLessons,
  roundMarkdown,
  tally,
  visibleTo,
  voteBoard,
  voteTask,
  votersFor,
  type Ballot,
  type Entry,
  type Round,
  type VoteKind,
} from "./vote";
import { addLesson, askMember, installedApps, readNotebook, readTeam, updateTeam } from "./team.server";

const shuffle = <T,>(a: T[]): T[] => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};

let running = false;
export const isVoting = () => running;

async function store(r: Round): Promise<void> {
  await appendTo(VOTE_DATA_DIR, ROUNDS_FILE, `${JSON.stringify(r)}\n`);
}

export async function listRounds(): Promise<Round[]> {
  return parseRounds((await readText(VOTE_DATA_DIR, ROUNDS_FILE)) ?? "");
}

export async function getRound(id: string): Promise<Round | null> {
  return (await listRounds()).find((r) => r.id === id) ?? null;
}

export async function board() {
  return voteBoard(await listRounds());
}

async function countApp(app: AppId) {
  await updateTeam((c) => countUse(c, app, dayOf(Date.now())));
}

/** One app answer as an entry, or a failure line. */
async function viaApp(app: AppId, prompt: string, label: string): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  await countApp(app);
  const r = await askApp(app, prompt, { label });
  return r.ok ? { ok: true, text: r.text.trim().slice(0, 20000) } : { ok: false, error: r.error };
}

export type StartInput = { kind: VoteKind; topic: string; members?: MemberId[]; subject?: MemberId; oldSkill?: string; newSkill?: string; basedOn?: number };

/** Runs a full round up to the owner's vote. Only one round at a time (they use the same AI apps). */
export async function startRound(o: StartInput): Promise<{ ok: true; round: Round } | { ok: false; error: string }> {
  if (running) return { ok: false, error: "A vote is already running. Wait for it to finish." };
  running = true;
  try {
    return await run(o);
  } finally {
    running = false;
  }
}

async function run(o: StartInput): Promise<{ ok: true; round: Round } | { ok: false; error: string }> {
  const installed = await installedApps();
  if (!installed.length) return { ok: false, error: "No AI app is installed on this computer yet (Connect tab → AI apps)." };
  const kind = o.kind;
  const subject = kind === "compete" ? undefined : o.subject;
  if (kind !== "compete" && !subject) return { ok: false, error: "Pick the member to test." };
  const task = voteTask(kind, o.topic, subject);
  const raw: Omit<Entry, "label">[] = [];
  const failed: Round["failed"] = [];
  const skillOf = async (id: MemberId) => (await import("./improve.server")).readSkill(id).then((s) => s.text).catch(() => "");

  if (kind === "compete") {
    const entrants = [...new Set(o.members ?? [])].slice(0, ENTRY_LABELS.length);
    if (entrants.length < 2) return { ok: false, error: "Pick at least 2 members to compete." };
    const res = await Promise.all(
      entrants.map(async (id) => ({ id, r: await askMember(id, entryPrompt(id, task, await skillOf(id), await readNotebook(id).catch(() => "")), { installed, label: "vote" }) })),
    );
    for (const { id, r } of res) if (r.ok) raw.push({ member: id, text: r.text.trim(), by: r.by, ...(r.app ? { app: r.app } : {}) });
 else failed.push({ who: member(id).name, error: r.error });
  } else if (kind === "apps") {
    if (installed.length < 2) return { ok: false, error: `Comparing AI apps needs at least 2 installed (found ${APP_LABEL[installed[0]]}).` };
    const prompt = entryPrompt(subject!, task, await skillOf(subject!), await readNotebook(subject!).catch(() => ""));
    const res = await Promise.all(installed.map(async (app) => ({ app, r: await viaApp(app, prompt, `vote ${member(subject!).name}`) })));
    for (const { app, r } of res) if (r.ok) raw.push({ member: subject!, app, text: r.text, by: APP_LABEL[app] });
 else failed.push({ who: APP_LABEL[app], error: r.error });
  } else if (kind === "skill") {
    const improve = await import("./improve.server");
    const cfg = await readTeam();
    const p = cfg.proposals[subject!];
    const oldSkill = o.oldSkill ?? (await improve.readSkill(subject!)).text;
    const newSkill = o.newSkill ?? p?.skill;
    if (!newSkill) return { ok: false, error: `No skill change is waiting for ${member(subject!).name}. Use Improve first.` };
    const pick = chooseTeamApp(cfg, subject!, installed, dayOf(Date.now()));
    if (!pick) return { ok: false, error: "All your AI apps hit today's limit." };
    // Same app, same job, same notebook: only the skill differs.
    const notebook = await readNotebook(subject!).catch(() => "");
    const [a, b] = await Promise.all([viaApp(pick.app, entryPrompt(subject!, task, oldSkill, notebook), "vote old skill"), viaApp(pick.app, entryPrompt(subject!, task, newSkill, notebook), "vote new skill")]);
    if (a.ok) raw.push({ member: subject!, variant: "old", text: a.text, by: APP_LABEL[pick.app] });
    else failed.push({ who: "Current skill", error: a.error });
    if (b.ok) raw.push({ member: subject!, variant: "new", text: b.text, by: APP_LABEL[pick.app] });
    else failed.push({ who: "New skill", error: b.error });
    if (raw.length < 2) return { ok: false, error: `Couldn't run both versions. ${failed.map((f) => f.error).join(" ")}` };
  } else {
    const r = await askMember(subject!, entryPrompt(subject!, task, await skillOf(subject!), await readNotebook(subject!).catch(() => "")), { installed, label: "skill check" });
    if (r.ok) raw.push({ member: subject!, text: r.text.trim(), by: r.by, ...(r.app ? { app: r.app } : {}) });
    else failed.push({ who: member(subject!).name, error: r.error });
  }

  if (!raw.length) return { ok: false, error: `Nobody answered. ${failed.map((f) => `${f.who}: ${f.error}`).join(" ")}` };
  if (kind !== "quiz" && raw.length < 2) return { ok: false, error: `Only one answer came back, nothing to vote on. ${failed.map((f) => `${f.who}: ${f.error}`).join(" ")}` };
  const entries: Entry[] = shuffle(raw).map((e, i) => ({ ...e, label: ENTRY_LABELS[i] }));

  // Blind ballots, all at once; nobody sees anyone else's vote, nobody scores their own entry.
  const voters = votersFor(kind, entries.map((e) => e.member), subject);
  const ballots: Ballot[] = [];
  await Promise.all(
    voters.map(async (v) => {
      const seen = visibleTo(v, kind, entries);
      if (!seen.length) return;
      const r = await askMember(v, ballotPrompt(v, task, seen.map((e) => ({ label: e.label, text: e.text }))), { installed, label: "ballot" });
      if (!r.ok) return void failed.push({ who: `${member(v).name}'s vote`, error: r.error });
      const p = parseMarks(jsonFrom(r.text), seen.map((e) => e.label));
      if (p) ballots.push({ voter: v, ...p, by: r.by });
      else failed.push({ who: `${member(v).name}'s vote`, error: "Couldn't read the vote." });
    }),
  );
  const round: Round = { id: randomUUID(), at: Date.now(), kind, topic: o.topic.trim().slice(0, 300), task, ...(subject ? { subject } : {}), entries, failed, ballots, status: "waiting", ...(o.basedOn ? { basedOn: o.basedOn } : {}) };
  await store(round);
  return { ok: true, round };
}

/** Round changes (vote, drop) happen one at a time, so a double click or two phone replies can't both count. */
const ROUNDS_LOCK = "paperloop:vote-rounds";

/** The owner votes last. Then: document saved, lessons written, decision handed on. */
export async function ownerVote(id: string, pick: string, reason: string): Promise<{ ok: true; round: Round; note: string } | { ok: false; error: string }> {
  const r = await serialized(ROUNDS_LOCK, () => castVote(id, pick, reason));
  // Handed on outside the lock: keeping/turning down a skill change drops rounds itself.
  return r.ok ? { ok: true, round: r.round, note: await handOn(r.round) } : r;
}

async function castVote(id: string, pick: string, reason: string): Promise<{ ok: true; round: Round } | { ok: false; error: string }> {
  const r = await getRound(id);
  if (!r) return { ok: false, error: "Couldn't find that vote." };
  const f = finalise(r, pick, reason, Date.now());
  if (!f.ok) return f;
  const done = f.round;
  await store(done);
  try {
    await saveNew(VOTE_DIR, `${stamped("vote")}.md`, roundMarkdown(done));
  } catch {
    /* the jsonl copy is enough to show it */
  }
  for (const l of roundLessons(done)) await addLesson(l.member, lessonLine("owner", l.text, Date.now())).catch(() => undefined);
  return { ok: true, round: done };
}

/** What the owner's vote changes. App choice still waits for an explicit OK (as a try-out result). */
async function handOn(r: Round): Promise<string> {
  const win = r.entries.find((e) => e.label === r.owner?.pick);
  if (!win || !r.subject) return "";
  if (r.kind === "apps" && win.app) {
    const t = tally(r);
    const scores = r.entries.flatMap((e) => (e.app ? [{ app: e.app, score: Math.round(t.rows.find((x) => x.label === e.label)?.avg ?? 0), why: e.label === win.label ? "your pick in the vote" : "lost the vote" }] : []));
    await updateTeam((c) => ({ ...c, pending: { ...c.pending, [r.subject!]: { member: r.subject!, topic: r.topic, at: Date.now(), pick: win.app!, why: `You picked it in a blind vote.${r.owner?.reason ? ` ${r.owner.reason}` : ""}`, scores } } }));
    return `${APP_LABEL[win.app]} won. Make it ${member(r.subject).name}'s app with "OK" in the Team room (or /approve ${r.subject} on the phone).`;
  }
  if (r.kind === "skill" && win.variant) {
    const improve = await import("./improve.server");
    if (win.variant === "new") {
      const a = await improve.approveProposal(r.subject);
      return a.ok ? `New skill kept: ${member(r.subject).name} is on skill v${a.version}.` : a.error;
    }
    const n = await improve.rejectProposal(r.subject, r.owner?.reason || "the old skill did better in a blind vote");
    return n.ok ? "Old skill kept. The change was turned down and won't be proposed again." : n.error;
  }
  return "";
}

export function dropRound(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  return serialized(ROUNDS_LOCK, () => drop(id));
}

async function drop(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const r = await getRound(id);
  if (!r) return { ok: false, error: "Couldn't find that vote." };
  if (r.status !== "waiting") return { ok: false, error: "That vote is already finished." };
  await store({ ...r, status: "dropped" });
  return { ok: true };
}

/** The newest round still waiting for the owner (phone replies go to this one). */
export async function waitingRound(): Promise<Round | null> {
  return (await listRounds()).find((r) => r.status === "waiting") ?? null;
}
