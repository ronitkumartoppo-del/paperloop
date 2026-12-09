// The team on the laptop: settings, chats saved as documents, notebooks, try-outs, study. Server only.
// Files: Paperloop/Tables/<Table>/chat <day>.md (readable) + data/chat <day>.jsonl (for reloading). Append only.
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { appendTo, baseFolder, listDir, readText, saveNew } from "../files/folder.server";
import { stamped } from "../files/paths";
import { askApp, findBin } from "../ai-apps/run.server";
import type { AppId } from "../ai-apps/apps";
import { generate, NAME, type Auth } from "../carousel/engines";
import { taskFrom } from "./loop";
import {
  APP_LABEL,
  DEFAULT_TEAM,
  LABELS,
  TEAM_APPS,
  TEAM_DIR,
  TOOLS_DOC,
  TRYOUT_DIR,
  chatDataName,
  chatDocName,
  chooseTeamApp,
  cleanReply,
  cleanTeam,
  countUse,
  dayOf,
  daysFrom,
  docHeader,
  isDay,
  jsonFrom,
  judgePrompt,
  lessonLine,
  member,
  memberPrompt,
  mergeTools,
  msgMarkdown,
  notebookHeader,
  notebookName,
  ownerLesson,
  parseJsonl,
  parseJudge,
  parseStudy,
  pickSpeakers,
  studyPrompt,
  tableDataDir,
  tableDir,
  toolMarkdown,
  tryoutMarkdown,
  tryoutTask,
  MAX_MSG,
  MEMBER_IDS,
  type ChatMsg,
  type MemberId,
  type TableId,
  type TeamConfig,
  type Tryout,
} from "./team";

// --- Settings (~/.paperloop/team.json, next to the logins vault) ---------------------------

export function teamPath(): string {
  return path.join(process.env.PAPERLOOP_HOME || path.join(os.homedir(), ".paperloop"), "team.json");
}

export async function readTeam(): Promise<TeamConfig> {
  try {
    return cleanTeam(JSON.parse(await fs.readFile(teamPath(), "utf8")));
  } catch {
    return { ...DEFAULT_TEAM };
  }
}

let teamLock: Promise<unknown> = Promise.resolve();

/** Read-change-write, one at a time (several chats can run together). Written to a temp file first, then swapped in. */
export function updateTeam(change: (c: TeamConfig) => TeamConfig): Promise<TeamConfig> {
  const next = teamLock.then(async () => {
    const c = change(await readTeam());
    const file = teamPath();
    await fs.mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
    const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(c, null, 2), { mode: 0o600 });
    await fs.rename(tmp, file);
    return c;
  });
  teamLock = next.catch(() => undefined);
  return next;
}

export async function installedApps(): Promise<AppId[]> {
  const found = await Promise.all(TEAM_APPS.map(async (a) => ((await findBin(a)) ? a : null)));
  return found.filter((a): a is AppId => Boolean(a));
}

// --- Chat documents ------------------------------------------------------------------------

async function saveMsg(tableId: TableId, m: ChatMsg): Promise<void> {
  const day = dayOf(m.at);
  // Machine copy first (what we reload from), then the readable document.
  await appendTo(tableDataDir(tableId), chatDataName(day), `${JSON.stringify(m)}\n`);
  await appendTo(tableDir(tableId), chatDocName(day), msgMarkdown(m), docHeader(tableId, day));
}

export async function loadDay(tableId: TableId, day?: string): Promise<{ days: string[]; day: string; chat: ChatMsg[] }> {
  const days = daysFrom(await listDir(tableDataDir(tableId)));
  const today = dayOf(Date.now());
  const pick = day && isDay(day) ? day : today;
  const text = await readText(tableDataDir(tableId), chatDataName(pick));
  return { days: days.includes(today) ? days : [today, ...days], day: pick, chat: parseJsonl(text ?? "") };
}

/** Recent chat for the prompt: today, topped up from the latest earlier day so a new morning keeps context. */
async function recent(tableId: TableId): Promise<ChatMsg[]> {
  const { days, chat } = await loadDay(tableId);
  if (chat.length >= 12) return chat.slice(-30);
  const prev = days.find((d) => d !== dayOf(Date.now()));
  const older = prev ? parseJsonl((await readText(tableDataDir(tableId), chatDataName(prev))) ?? "") : [];
  return [...older.slice(-(12 - chat.length)), ...chat].slice(-30);
}

// --- Notebooks ----------------------------------------------------------------------------

export async function readNotebook(id: MemberId): Promise<string> {
  return (await readText(TEAM_DIR, notebookName(id))) ?? "";
}

export async function addLesson(id: MemberId, line: string): Promise<void> {
  await appendTo(TEAM_DIR, notebookName(id), line, notebookHeader(id));
}

// --- Asking one member --------------------------------------------------------------------

export type Asked = { ok: true; text: string; by: string; app?: AppId } | { ok: false; error: string };

/** Runs a prompt for a member: its AI app on this laptop first; API keys only if no app can answer. */
export async function askMember(id: MemberId, prompt: string, o: { auth?: Auth | null; installed?: AppId[]; label?: string } = {}): Promise<Asked> {
  const installed = o.installed ?? (await installedApps());
  const day = dayOf(Date.now());
  const cfg = await readTeam();
  const choice = chooseTeamApp(cfg, id, installed, day);
  const errors: string[] = [];
  if (choice) {
    await updateTeam((c) => countUse(c, choice.app, day));
    const r = await askApp(choice.app, prompt, { label: `${member(id).name} ${o.label ?? "chat"}` });
    if (r.ok) return { ok: true, text: r.text, app: choice.app, by: `${APP_LABEL[choice.app]}${choice.swapped ? " (stand-in)" : ""}` };
    errors.push(r.error);
  } else if (installed.length) errors.push("All your AI apps hit today's limit (change it in Team).");
  else errors.push("No AI app is installed on this computer yet (Connect tab → AI apps).");
  if (o.auth) {
    try {
      const g = await generate(o.auth, { role: member(id).role, system: "Follow the instructions in the message.", user: prompt, json: false });
      return { ok: true, text: g.text, by: `${NAME[g.engine]} key` };
    } catch (e) {
      let msg = e instanceof Error ? e.message : "Key engine failed.";
      // Never let a key end up in a chat document.
      for (const k of [o.auth.gemini?.key, o.auth.groq?.key, o.auth.nim?.key]) if (k) msg = msg.split(k).join("[key]");
      errors.push(msg.slice(0, 400));
    }
  }
  return { ok: false, error: errors.join(" ") };
}

// --- One chat turn ------------------------------------------------------------------------

const running = new Map<TableId, Promise<unknown>>();

/** Owner speaks at a table; the right members answer one after another (each sees the others). Everything is saved as it happens. */
export async function tableTurn(
  tableId: TableId,
  text: string,
  o: { via?: "app" | "phone"; auth?: Auth | null; onMessage?: (m: ChatMsg) => void | Promise<void> } = {},
): Promise<{ messages: ChatMsg[]; saved: boolean; error?: string }> {
  // One turn per table at a time; a second message waits its turn instead of mixing in.
  const before = running.get(tableId) ?? Promise.resolve();
  const job = before.catch(() => undefined).then(() => turn(tableId, text, o));
  running.set(tableId, job);
  try {
    return await job;
  } finally {
    if (running.get(tableId) === job) running.delete(tableId);
  }
}

async function turn(tableId: TableId, raw: string, o: { via?: "app" | "phone"; auth?: Auth | null; onMessage?: (m: ChatMsg) => void | Promise<void> }) {
  const text = raw.replace(/\r/g, "").trim().slice(0, MAX_MSG);
  const out: ChatMsg[] = [];
  let saved = true;
  const keep = async (m: ChatMsg) => {
    out.push(m);
    try {
      await saveMsg(tableId, m);
    } catch {
      saved = false;
    }
    await o.onMessage?.(m);
  };
  if (!text) return { messages: [], saved, error: "Say something first." };
  const history = await recent(tableId).catch(() => [] as ChatMsg[]);
  await keep({ id: randomUUID(), at: Date.now(), who: "owner", text, via: o.via ?? "app" });
  const job = taskFrom(text);
  if (job) {
    const { runTask } = await import("./loop.server");
    await runTask(tableId, job, { keep, auth: o.auth });
    return { messages: out, saved };
  }
  const speakers = pickSpeakers(text, tableId);
  const lesson = ownerLesson(text);
  if (lesson) {
    // The owner's preference goes into the notebooks of whoever was talking (and whoever is answering now).
    const lastSpeakers = [...history].reverse().filter((m) => MEMBER_IDS.includes(m.who as MemberId)).slice(0, 3).map((m) => m.who as MemberId);
    for (const id of new Set([...speakers, ...lastSpeakers])) await addLesson(id, lessonLine("owner", lesson, Date.now())).catch(() => (saved = false));
  }
  const installed = await installedApps();
  for (const id of speakers) {
    const chat = [...history, ...out];
    const skill = await import("./improve.server").then((m) => m.readSkill(id)).then((s) => s.text).catch(() => "");
    const prompt = memberPrompt({ id, tableId, chat, notebook: await readNotebook(id).catch(() => ""), others: speakers, skill });
    const r = await askMember(id, prompt, { auth: o.auth, installed, label: tableId });
    if (r.ok) {
      const reply = cleanReply(r.text, id);
      await keep({ id: randomUUID(), at: Date.now(), who: id, text: reply || "(no answer)", app: r.by });
    } else await keep({ id: randomUUID(), at: Date.now(), who: "system", text: `${member(id).name} couldn't answer: ${r.error}` });
  }
  return { messages: out, saved };
}

// --- Try-out ------------------------------------------------------------------------------

const shuffle = <T,>(a: T[]): T[] => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};

/** Every installed app does the member's test job; a different app judges blind; the pick waits for the owner. */
export async function runTryout(id: MemberId, topic: string): Promise<{ ok: true; tryout: Tryout } | { ok: false; error: string }> {
  const installed = await installedApps();
  if (installed.length < 2) return { ok: false, error: `A try-out needs at least 2 AI apps on this computer (found ${installed.length ? installed.map((a) => APP_LABEL[a]).join(", ") : "none"}). Install them on the Connect tab.` };
  const task = tryoutTask(id, topic);
  const at = Date.now();
  const results = await Promise.all(installed.map((app) => askApp(app, `${task}\n\nAnswer directly. No preamble.`, { label: `tryout ${member(id).name}` })));
  await updateTeam((c) => installed.reduce((acc, app) => countUse(acc, app, dayOf(at)), c));
  const good = shuffle(results.flatMap((r) => (r.ok ? [{ app: r.app, text: r.text }] : [])));
  const failed = results.flatMap((r) => (r.ok ? [] : [{ app: r.app, error: r.error }]));
  if (!good.length) return { ok: false, error: `No app answered. ${failed.map((f) => `${APP_LABEL[f.app]}: ${f.error}`).join(" ")}` };
  const answers = good.map((g, i) => ({ ...g, label: LABELS[i] }));
  const labelToApp = Object.fromEntries(answers.map((a) => [a.label, a.app])) as Record<string, AppId>;
  // Judge: prefer an app that isn't the member's current one; Gemini first (long reading), then the others.
  const judgeOrder = (["gemini", "grok", "codex"] as AppId[]).filter((a) => installed.includes(a));
  let result: ReturnType<typeof parseJudge> = null;
  let judge: AppId | undefined;
  if (answers.length > 1) {
    for (const j of judgeOrder) {
      const r = await askApp(j, judgePrompt(id, task, answers.map((a) => ({ label: a.label, text: a.text }))), { label: `judge ${member(id).name}` });
      if (!r.ok) continue;
      result = parseJudge(jsonFrom(r.text), labelToApp);
      if (result) {
        judge = j;
        break;
      }
    }
  } else result = { pick: answers[0].app, why: `Only ${APP_LABEL[answers[0].app]} answered, so it's the only choice for now.`, scores: [{ app: answers[0].app, score: 0, why: "not judged" }] };
  const md = tryoutMarkdown({ member: id, topic, task, at, answers, failed, result, judge });
  let doc: string | undefined;
  try {
    doc = await saveNew(TRYOUT_DIR, `${stamped(`${member(id).name} try-out`)}.md`, md);
  } catch {
    /* still show it in the app */
  }
  if (!result) return { ok: false, error: `The judge couldn't score it. Read the answers${doc ? ` in ${doc}` : ""} and pick an app yourself.` };
  const tryout: Tryout = { member: id, topic, at, pick: result.pick, why: result.why, scores: result.scores, ...(doc ? { doc } : {}), ...(judge ? { judge } : {}) };
  await updateTeam((c) => ({ ...c, pending: { ...c.pending, [id]: tryout } }));
  return { ok: true, tryout };
}

/** Owner's OK: from now on the member uses this app. Written into its notebook with the reason. */
export async function approveApp(id: MemberId, app: AppId | null): Promise<{ ok: true; app: AppId } | { ok: false; error: string }> {
  const cfg = await readTeam();
  const pending = cfg.pending[id];
  const pick = app ?? pending?.pick;
  if (!pick) return { ok: false, error: `No try-out waiting for ${member(id).name}. Run one first, or name the app.` };
  await updateTeam((c) => {
    const rest = { ...c.pending };
    delete rest[id];
    return { ...c, apps: { ...c.apps, [id]: pick }, pending: rest };
  });
  const why = pending ? (pending.pick === pick ? `won the try-out: ${pending.why}` : `owner chose it over the try-out pick (${APP_LABEL[pending.pick]})`) : "owner's choice";
  await addLesson(id, lessonLine("tryout", `Owner approved ${APP_LABEL[pick]} for my work; ${why}`, Date.now())).catch(() => undefined);
  return { ok: true, app: pick };
}

export async function dropTryout(id: MemberId): Promise<void> {
  await updateTeam((c) => {
    const rest = { ...c.pending };
    delete rest[id];
    return { ...c, pending: rest };
  });
}

// --- Study --------------------------------------------------------------------------------

/** The member searches the open web for its craft, writes new lessons (with sources) and suggests tools (never installs). */
export async function study(id: MemberId, auth?: Auth | null): Promise<{ ok: true; lessons: number; tools: number; by: string } | { ok: false; error: string }> {
  const at = Date.now();
  const r = await askMember(id, studyPrompt(id, await readNotebook(id).catch(() => ""), dayOf(at)), { auth, label: "study" });
  if (!r.ok) return r;
  const s = parseStudy(jsonFrom(r.text), id, at);
  if (!s.lessons.length && !s.tools.length) return { ok: false, error: `${member(id).name} studied but brought back nothing usable. Try again later.` };
  for (const l of s.lessons) await addLesson(id, lessonLine("study", l.source ? l.tip : `${l.tip} (no source given — unverified)`, at, l.source));
  if (s.tools.length) {
    const before = (await readTeam()).tools;
    const merged = mergeTools(before, s.tools);
    const fresh = merged.filter((t) => !before.some((b) => b.url === t.url));
    await updateTeam((c) => ({ ...c, tools: mergeTools(c.tools, s.tools) }));
    for (const t of fresh) await appendTo(TEAM_DIR, TOOLS_DOC, toolMarkdown(t), "# New tools found\n\nSuggested by the team. Nothing here is installed. Review with Claude Code before locking.\n\n");
  }
  return { ok: true, lessons: s.lessons.length, tools: s.tools.length, by: r.by };
}

let studying = false;

/** Once a day (when switched on): every member studies, one after another, in the background. */
export async function dailyStudy(): Promise<void> {
  if (studying) return;
  const cfg = await readTeam();
  const today = dayOf(Date.now());
  if (!cfg.studyDaily || cfg.lastStudy === today) return;
  if (!(await installedApps()).length) return;
  studying = true;
  try {
    await updateTeam((c) => ({ ...c, lastStudy: today }));
    for (const id of MEMBER_IDS) await study(id).catch(() => undefined);
  } finally {
    studying = false;
  }
}

export const isStudying = () => studying;
export const folder = () => baseFolder();
