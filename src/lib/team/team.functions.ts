// Browser ↔ laptop calls for the team, the table chats and the phone bot.
import { createServerFn } from "@tanstack/react-start";
import { parseAuth, scrubKeys, type Auth } from "../carousel/engines";
import { APP_IDS, type AppId } from "../ai-apps/apps";
import { MEMBER_IDS, isMember, isTable, member, type MemberId, type TableId, type ToolTip } from "./team";
import { approveApp, dropTryout, folder, installedApps, isStudying, loadDay, readNotebook, readTeam, runTryout, study, tableTurn, updateTeam } from "./team.server";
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
