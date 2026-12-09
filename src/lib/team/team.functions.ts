// Browser ↔ laptop calls for the team, the table chats and the phone bot.
import { createServerFn } from "@tanstack/react-start";
import { parseAuth, scrubKeys, type Auth } from "../carousel/engines";
import { APP_IDS, type AppId } from "../ai-apps/apps";
import { MEMBER_IDS, isMember, isTable, member, type MemberId, type TableId, type ToolTip } from "./team";
import { approveApp, dropTryout, folder, installedApps, isStudying, loadDay, readNotebook, readTeam, runTryout, study, tableTurn, updateTeam } from "./team.server";
import { approveProposal, improve, rate, ratingsFor, readSkill, readVersion, rejectProposal, restoreVersion, scores, skillVersions } from "./improve.server";
import type { Rating } from "./improve";
import { board, dropRound, isVoting, listRounds, ownerVote, startRound } from "./vote.server";
import { isVoteKind } from "./vote";
import { botLoopState, connectBot, ensureBot, forgetBot, newCode, readBot, startBot, stopBot, unpair } from "./telegram.server";

const asTable = (x: unknown): TableId => (isTable(x) ? x : "general");
const asMember = (x: unknown): MemberId => {
  if (!isMember(x)) throw new Error("Unknown team member.");
  return x;
};
const asApp = (x: unknown): AppId | null => (APP_IDS.includes(x as AppId) ? (x as AppId) : null);

/** Keys are optional here: the team runs on your AI apps first. */
function maybeAuth(o: Record<string, unknown>): Auth | null {
  try {
    return parseAuth(o);
  } catch {
    return null;
  }
}

export const teamState = createServerFn({ method: "POST" }).handler(async () => {
  const [cfg, installed] = await Promise.all([readTeam(), installedApps()]);
  return { ok: true as const, cfg, installed, folder: folder(), studying: isStudying(), members: MEMBER_IDS };
});

export const loadTable = createServerFn({ method: "POST" })
  .validator((d: { table: string; day?: string }) => ({ table: asTable(d?.table), day: typeof d?.day === "string" ? d.day.slice(0, 10) : undefined }))
  .handler(async ({ data }) => {
    try {
      return { ok: true as const, ...(await loadDay(data.table, data.day)), folder: folder() };
    } catch (e) {
      return { ok: false as const, error: e instanceof Error ? e.message : "Couldn't read the chat." };
    }
  });

export const sayAtTable = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const o = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
    return { table: asTable(o.table), text: String(o.text ?? "").slice(0, 8000), auth: maybeAuth(o) };
  })
  .handler(async ({ data }) => {
    try {
      return { ok: true as const, ...(await tableTurn(data.table, data.text, { via: "app", auth: data.auth })) };
    } catch (e) {
      return { ok: false as const, error: scrubKeys(e instanceof Error ? e.message : "The team couldn't answer.", data.auth) };
    }
  });

export const tryoutFn = createServerFn({ method: "POST" })
  .validator((d: { member: string; topic?: string }) => ({ member: asMember(d?.member), topic: String(d?.topic ?? "").slice(0, 200) }))
  .handler(async ({ data }) => runTryout(data.member, data.topic));

export const approveFn = createServerFn({ method: "POST" })
  .validator((d: { member: string; app?: string | null }) => ({ member: asMember(d?.member), app: asApp(d?.app) }))
  .handler(async ({ data }) => approveApp(data.member, data.app));

export const dropTryoutFn = createServerFn({ method: "POST" })
  .validator((d: { member: string }) => ({ member: asMember(d?.member) }))
  .handler(async ({ data }) => {
    await dropTryout(data.member);
    return { ok: true as const };
  });

export const studyFn = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const o = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
    return { member: asMember(o.member), auth: maybeAuth(o) };
  })
  .handler(async ({ data }) => {
    const r = await study(data.member, data.auth);
    return r.ok ? r : { ok: false as const, error: scrubKeys(r.error, data.auth) };
  });

export const notebookFn = createServerFn({ method: "POST" })
  .validator((d: { member: string }) => ({ member: asMember(d?.member) }))
  .handler(async ({ data }) => ({ ok: true as const, name: member(data.member).name, text: await readNotebook(data.member) }));

export const teamSettings = createServerFn({ method: "POST" })
  .validator((d: { studyDaily?: boolean; limit?: number; tool?: { url: string; status: ToolTip["status"] } }) => ({
    studyDaily: typeof d?.studyDaily === "boolean" ? d.studyDaily : undefined,
    limit: Number.isFinite(Number(d?.limit)) ? Math.max(1, Math.min(1000, Math.round(Number(d!.limit)))) : undefined,
    tool: d?.tool && typeof d.tool.url === "string" && ["suggested", "lock", "skip"].includes(d.tool.status) ? d.tool : undefined,
  }))
  .handler(async ({ data }) => {
    const cfg = await updateTeam((c) => ({
      ...c,
      ...(data.studyDaily !== undefined ? { studyDaily: data.studyDaily } : {}),
      ...(data.limit !== undefined ? { limit: data.limit } : {}),
      ...(data.tool ? { tools: c.tools.map((t) => (t.url === data.tool!.url ? { ...t, status: data.tool!.status } : t)) } : {}),
    }));
    return { ok: true as const, cfg };
  });

// --- Phone (Telegram) ----------------------------------------------------------------------

async function phoneView() {
  const c = await readBot();
  if (c.enabled && c.token) ensureBot();
  const s = botLoopState();
  return {
    ok: true as const,
    connected: Boolean(c.token),
    botName: c.botName,
    enabled: c.enabled,
    paired: c.ownerChat !== null,
    ownerName: c.ownerName,
    table: c.table,
    code: c.pair && c.pair.expires > Date.now() && c.ownerChat === null ? c.pair.code : null,
    codeExpires: c.pair?.expires ?? 0,
    running: s.running,
    lastError: s.lastError,
    lastSeen: s.lastSeen,
  };
}

export const phoneStatus = createServerFn({ method: "POST" }).handler(async () => phoneView());

export const phoneConnect = createServerFn({ method: "POST" })
  .validator((d: { token: string }) => ({ token: String(d?.token ?? "").slice(0, 120) }))
  .handler(async ({ data }) => {
    const r = await connectBot(data.token);
    return r.ok ? { ...(await phoneView()), botName: r.botName } : r;
  });

export const phoneAction = createServerFn({ method: "POST" })
  .validator((d: { action: string }) => ({ action: ["code", "stop", "start", "unpair", "forget"].includes(d?.action) ? d.action : "status" }))
  .handler(async ({ data }) => {
    if (data.action === "code") await newCode();
    if (data.action === "stop") await stopBot();
    if (data.action === "start") await startBot();
    if (data.action === "unpair") {
      await unpair();
      await newCode();
    }
    if (data.action === "forget") await forgetBot();
    return phoneView();
  });

// --- Self-improvement: 👍/👎, skills, the Improver ----------------------------------------------

const asRating = (x: unknown): Rating => (x === "down" ? "down" : "up");

export const rateFn = createServerFn({ method: "POST" })
  .validator((d: { table: string; day?: string; msgId: string; rating: string; reason?: string }) => ({
    table: asTable(d?.table),
    day: typeof d?.day === "string" ? d.day.slice(0, 10) : undefined,
    msgId: String(d?.msgId ?? "").slice(0, 80),
    rating: asRating(d?.rating),
    reason: String(d?.reason ?? "").slice(0, 500),
  }))
  .handler(async ({ data }) => rate({ ...data, via: "app" }));

export const ratingsFn = createServerFn({ method: "POST" })
  .validator((d: { table: string; day?: string }) => ({ table: asTable(d?.table), day: typeof d?.day === "string" ? d.day.slice(0, 10) : undefined }))
  .handler(async ({ data }) => ({ ok: true as const, ratings: await ratingsFor(data.table, data.day).catch(() => ({})) }));

export const skillsFn = createServerFn({ method: "POST" }).handler(async () => {
  const [cfg, sc, vb] = await Promise.all([readTeam(), scores().catch(() => []), board().catch(() => [])]);
  const skills = await Promise.all(MEMBER_IDS.map(async (id) => ({ member: id, ...(await readSkill(id)), versions: await skillVersions(id) })));
  return { ok: true as const, skills, proposals: cfg.proposals, scores: sc, board: vb, improveWeekly: cfg.improveWeekly, lastImprove: cfg.lastImprove };
});

export const skillVersionFn = createServerFn({ method: "POST" })
  .validator((d: { member: string; version: number }) => ({ member: asMember(d?.member), version: Math.max(1, Math.floor(Number(d?.version) || 1)) }))
  .handler(async ({ data }) => ({ ok: true as const, text: (await readVersion(data.member, data.version)) ?? "" }));

export const improveFn = createServerFn({ method: "POST" })
  .validator((d: { member: string }) => ({ member: asMember(d?.member) }))
  .handler(async ({ data }) => improve(data.member));

export const decideFn = createServerFn({ method: "POST" })
  .validator((d: { member: string; action: string; reason?: string; version?: number }) => ({
    member: asMember(d?.member),
    action: d?.action === "approve" || d?.action === "reject" || d?.action === "restore" ? d.action : "reject",
    reason: String(d?.reason ?? "").slice(0, 300),
    version: Math.max(1, Math.floor(Number(d?.version) || 1)),
  }))
  .handler(async ({ data }) => {
    if (data.action === "approve") return approveProposal(data.member);
    if (data.action === "restore") return restoreVersion(data.member, data.version);
    return rejectProposal(data.member, data.reason);
  });

export const improveSettings = createServerFn({ method: "POST" })
  .validator((d: { improveWeekly: boolean }) => ({ improveWeekly: d?.improveWeekly === true }))
  .handler(async ({ data }) => {
    const cfg = await updateTeam((c) => ({ ...c, improveWeekly: data.improveWeekly }));
    return { ok: true as const, improveWeekly: cfg.improveWeekly };
  });

// --- Voting table ------------------------------------------------------------------------------

export const roundsFn = createServerFn({ method: "POST" }).handler(async () => ({ ok: true as const, rounds: (await listRounds()).slice(0, 40), board: await board(), running: isVoting(), installed: await installedApps() }));

export const startVoteFn = createServerFn({ method: "POST" })
  .validator((d: { kind: string; topic?: string; members?: string[]; subject?: string }) => ({
    kind: isVoteKind(d?.kind) ? d.kind : "compete",
    topic: String(d?.topic ?? "").slice(0, 1000),
    members: (Array.isArray(d?.members) ? d.members : []).filter(isMember).slice(0, 6) as MemberId[],
    subject: isMember(d?.subject) ? d.subject : undefined,
  }))
  .handler(async ({ data }) => startRound(data));

export const ownerVoteFn = createServerFn({ method: "POST" })
  .validator((d: { id: string; pick: string; reason?: string }) => ({ id: String(d?.id ?? "").slice(0, 80), pick: String(d?.pick ?? "").slice(0, 2), reason: String(d?.reason ?? "").slice(0, 500) }))
  .handler(async ({ data }) => ownerVote(data.id, data.pick, data.reason));

export const dropVoteFn = createServerFn({ method: "POST" })
  .validator((d: { id: string }) => ({ id: String(d?.id ?? "").slice(0, 80) }))
  .handler(async ({ data }) => dropRound(data.id));
