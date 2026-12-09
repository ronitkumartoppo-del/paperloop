// Chat with Paperloop from the phone through your own Telegram bot. Runs inside Paperloop on the laptop.
// No public web address needed: Paperloop asks Telegram for new messages (long polling).
// Safety: the bot token stays in ~/.paperloop/telegram-bot.json (owner-only file), never goes to the browser.
// Only ONE Telegram account can use it: the one that sent the 6-digit pairing code shown in Paperloop.
// Everyone else is ignored. Group chats are ignored.
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomInt } from "node:crypto";
import {
  APP_LABEL,
  MEMBERS,
  PHONE_HELP,
  TABLES,
  appFor,
  chunk,
  codeOk,
  isMember,
  isTable,
  dayOf,
  member,
  pickSpeakers,
  parseCommand,
  table,
  whoName,
  type ChatMsg,
  type TableId,
} from "./team";
import { approveApp, dailyStudy, readTeam, runTryout, study, tableTurn } from "./team.server";
import { approveProposal, improve, rate, rejectProposal, scores, weeklyImprove } from "./improve.server";
import { parseRating } from "./improve";
import { board as voteBoard, ownerVote, startRound, waitingRound } from "./vote.server";
import { entryName, parsePick, tally as tallyOf, verdictLine } from "./vote";

const TOKEN_RE = /^\d{5,15}:[A-Za-z0-9_-]{30,60}$/;
const CODE_MINUTES = 10;
const MAX_TRIES = 5;

export type BotConfig = {
  token: string;
  botName: string;
  enabled: boolean;
  ownerChat: number | null;
  ownerName: string;
  table: TableId;
  offset: number;
  pair: { code: string; expires: number; tries: number } | null;
};

const EMPTY: BotConfig = { token: "", botName: "", enabled: false, ownerChat: null, ownerName: "", table: "general", offset: 0, pair: null };

export function botPath(): string {
  return path.join(process.env.PAPERLOOP_HOME || path.join(os.homedir(), ".paperloop"), "telegram-bot.json");
}

const api = () => (process.env.PAPERLOOP_TELEGRAM_API || "https://api.telegram.org").replace(/\/+$/, "");

export async function readBot(): Promise<BotConfig> {
  try {
    const o = JSON.parse(await fs.readFile(botPath(), "utf8")) as Partial<BotConfig>;
    return {
      token: TOKEN_RE.test(String(o.token ?? "")) ? String(o.token) : "",
      botName: String(o.botName ?? "").slice(0, 64),
      enabled: o.enabled === true,
      ownerChat: Number.isSafeInteger(o.ownerChat) ? (o.ownerChat as number) : null,
      ownerName: String(o.ownerName ?? "").slice(0, 64),
      table: isTable(o.table) ? o.table : "general",
      offset: Number.isSafeInteger(o.offset) ? (o.offset as number) : 0,
      pair: o.pair && /^\d{6}$/.test(String(o.pair.code)) ? { code: String(o.pair.code), expires: Number(o.pair.expires) || 0, tries: Number(o.pair.tries) || 0 } : null,
    };
  } catch {
    return { ...EMPTY };
  }
}

let lock: Promise<unknown> = Promise.resolve();
export function updateBot(change: (c: BotConfig) => BotConfig): Promise<BotConfig> {
  const next = lock.then(async () => {
    const c = change(await readBot());
    const file = botPath();
    await fs.mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
    const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(c, null, 2), { mode: 0o600 });
    await fs.rename(tmp, file);
    return c;
  });
  lock = next.catch(() => undefined);
  return next;
}

async function call(token: string, method: string, body: Record<string, unknown>, ms = 20_000): Promise<Record<string, unknown> | unknown[]> {
  if (!TOKEN_RE.test(token)) throw new Error("That bot token doesn't look right. Copy it again from @BotFather.");
  const res = await fetch(`${api()}/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(ms),
  });
  const data = (await res.json().catch(() => ({ ok: false, description: `HTTP ${res.status}` }))) as { ok?: boolean; result?: unknown; description?: string };
  if (!data.ok) throw new Error(`Telegram: ${String(data.description ?? "request failed")}`.replaceAll(token, "[token]"));
  return data.result as Record<string, unknown>;
}

/** Sends text (split if long). Returns the Telegram message ids, so replies can be matched later. */
export async function send(token: string, chat: number, text: string): Promise<number[]> {
  const ids: number[] = [];
  for (const part of chunk(text)) {
    const r = (await call(token, "sendMessage", { chat_id: chat, text: part, disable_web_page_preview: true })) as { message_id?: number } | undefined;
    if (r && Number.isSafeInteger(r.message_id)) ids.push(r.message_id as number);
  }
  return ids;
}

/** Telegram message id → the team message it carried (for 👍/👎 replies). Last 500, in memory. */
const sent = new Map<number, { table: TableId; day: string; msgId: string }>();
function remember(ids: number[], ref: { table: TableId; day: string; msgId: string }) {
  for (const id of ids) sent.set(id, ref);
  while (sent.size > 500) sent.delete(sent.keys().next().value as number);
}
let lastRef: { table: TableId; day: string; msgId: string } | null = null;

/** Checks a token with Telegram and saves it. Makes a fresh pairing code. */
export async function connectBot(token: string): Promise<{ ok: true; botName: string; code: string } | { ok: false; error: string }> {
  const t = token.trim();
  if (!TOKEN_RE.test(t)) return { ok: false, error: "That bot token doesn't look right. It looks like 123456789:AA… — copy it again from @BotFather." };
  try {
    const me = (await call(t, "getMe", {})) as Record<string, unknown>;
    const botName = String(me.username ?? me.first_name ?? "bot");
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    // A new token means a new bot: forget the old owner and start from the newest message.
    await updateBot((c) => ({ ...c, token: t, botName, enabled: true, ownerChat: c.token === t ? c.ownerChat : null, ownerName: c.token === t ? c.ownerName : "", offset: c.token === t ? c.offset : 0, pair: { code, expires: Date.now() + CODE_MINUTES * 60_000, tries: 0 } }));
    ensureBot();
    return { ok: true, botName, code };
  } catch (e) {
    return { ok: false, error: (e instanceof Error ? e.message : "Couldn't reach Telegram.").replaceAll(t, "[token]") };
  }
}

export async function newCode(): Promise<string | null> {
  const c = await readBot();
  if (!c.token) return null;
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await updateBot((x) => ({ ...x, pair: { code, expires: Date.now() + CODE_MINUTES * 60_000, tries: 0 } }));
  return code;
}

// --- The loop --------------------------------------------------------------------------

type Loop = { running: boolean; abort: AbortController | null; lastError: string; lastSeen: number; busy: Promise<unknown> };
const G = globalThis as unknown as { __paperloopBot?: Loop };
const loop: Loop = (G.__paperloopBot ??= { running: false, abort: null, lastError: "", lastSeen: 0, busy: Promise.resolve() });

export function botLoopState() {
  return { running: loop.running, lastError: loop.lastError, lastSeen: loop.lastSeen };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Starts the loop if it's switched on and not already running. Safe to call often. */
export function ensureBot(): void {
  if (loop.running) return;
  loop.running = true;
  void (async () => {
    let wait = 2000;
    try {
      for (;;) {
        const c = await readBot();
        if (!c.enabled || !c.token) break;
        void dailyStudy().catch(() => undefined);
        void weeklyImprove().catch(() => undefined);
        loop.abort = new AbortController();
        try {
          const res = await fetch(`${api()}/bot${c.token}/getUpdates`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ offset: c.offset, timeout: 25, allowed_updates: ["message"] }),
            signal: AbortSignal.any([loop.abort.signal, AbortSignal.timeout(40_000)]),
          });
          const data = (await res.json()) as { ok?: boolean; result?: Update[]; description?: string };
          if (!data.ok) throw new Error(String(data.description ?? `HTTP ${res.status}`));
          loop.lastError = "";
          loop.lastSeen = Date.now();
          wait = 2000;
          for (const u of data.result ?? []) {
            // Move past this message first, so a crash can never replay it.
            await updateBot((x) => ({ ...x, offset: Math.max(x.offset, u.update_id + 1) }));
            await handle(u).catch((e) => (loop.lastError = e instanceof Error ? e.message.replaceAll(c.token, "[token]") : "Message failed."));
          }
        } catch (e) {
          if (loop.abort?.signal.aborted) break;
          loop.lastError = (e instanceof Error ? e.message : "Telegram unreachable").replaceAll(c.token, "[token]");
          await sleep(wait);
          wait = Math.min(wait * 2, 60_000);
        }
      }
    } finally {
      loop.running = false;
      loop.abort = null;
    }
  })();
}

export async function stopBot(): Promise<void> {
  await updateBot((c) => ({ ...c, enabled: false }));
  loop.abort?.abort();
}

export async function startBot(): Promise<void> {
  await updateBot((c) => ({ ...c, enabled: Boolean(c.token) }));
  ensureBot();
}

export async function unpair(): Promise<void> {
  await updateBot((c) => ({ ...c, ownerChat: null, ownerName: "" }));
}

/** Forget the bot completely (token too). */
export async function forgetBot(): Promise<void> {
  loop.abort?.abort();
  await updateBot(() => ({ ...EMPTY }));
}

type Update = {
  update_id: number;
  message?: { message_id: number; text?: string; reply_to_message?: { message_id: number }; chat: { id: number; type: string }; from?: { id: number; first_name?: string; username?: string; is_bot?: boolean } };
};

async function handle(u: Update): Promise<void> {
  const m = u.message;
  if (!m || typeof m.text !== "string" || m.chat?.type !== "private" || m.from?.is_bot) return;
  const c = await readBot();
  const chat = m.chat.id;
  const cmd = parseCommand(m.text);

  if (c.ownerChat === null) {
    // Not paired yet: only a correct, fresh code pairs. Wrong codes are counted; 5 wrong burns the code.
    if (cmd.kind !== "pair") {
      if (/^\/start\b/.test(m.text)) await send(c.token, chat, "This is a private Paperloop bot. Open Paperloop → Connect → Phone chat and send the 6-digit code shown there as: /start 123456");
      return;
    }
    if (!c.pair || Date.now() > c.pair.expires) {
      await send(c.token, chat, "No pairing code is active. Make a new one in Paperloop → Connect → Phone chat.");
      return;
    }
    if (codeOk(c.pair, cmd.code, Date.now())) {
      await updateBot((x) => ({ ...x, ownerChat: chat, ownerName: m.from?.first_name ?? m.from?.username ?? "you", pair: null }));
      await send(c.token, chat, `Paired. Only you can use this bot now.\n\n${PHONE_HELP}`);
    } else {
      const tries = (c.pair?.tries ?? 0) + 1;
      await updateBot((x) => ({ ...x, pair: x.pair && tries < MAX_TRIES ? { ...x.pair, tries } : null }));
      await send(c.token, chat, tries < MAX_TRIES && c.pair ? "Wrong or old code. Check Paperloop for the current one." : "Too many wrong codes. Make a new code in Paperloop.");
    }
    return;
  }
  if (chat !== c.ownerChat) return; // someone else: ignore completely

  // 👍/👎 as a reply to a team message (or right after one) rates it.
  const rating = parseRating(m.text);
  if (rating && cmd.kind === "say") {
    const ref = m.reply_to_message ? sent.get(m.reply_to_message.message_id) : /^\s*(👍|👎|\+1|-1)/u.test(m.text) && m.text.length <= 200 ? lastRef : null;
    if (ref) {
      const r = await rate({ ...ref, ...rating, via: "phone" });
      await send(c.token, chat, r.ok ? `Noted ${rating.rating === "up" ? "👍" : "👎"} for ${whoName(r.feedback.member)}${rating.reason ? `: ${rating.reason}` : ""}. It feeds the weekly improvement.` : r.error);
      return;
    }
  }
  loop.busy = loop.busy.catch(() => undefined).then(() => owner(c, chat, cmd));
  await loop.busy;
}

async function owner(c: BotConfig, chat: number, cmd: ReturnType<typeof parseCommand>): Promise<unknown> {
  const t = c.token;
  switch (cmd.kind) {
    case "pair":
      return send(t, chat, "Already paired with you.");
    case "help":
      return send(t, chat, PHONE_HELP);
    case "tables":
      return send(t, chat, ["Tables (send /table and a name or number):", ...TABLES.map((x, i) => `${i + 1}. ${x.name}${x.id === c.table ? "  ← you're here" : ""}`)].join("\n"));
    case "where":
      return send(t, chat, `You're at the ${table(c.table).name} table.`);
    case "table":
      if (!cmd.table) return send(t, chat, `No table called "${cmd.raw}". Send /tables to see them.`);
      await updateBot((x) => ({ ...x, table: cmd.table! }));
      return send(t, chat, `Now at the ${table(cmd.table).name} table. Type to talk to the team.`);
    case "team": {
      const cfg = await readTeam();
      return send(
        t,
        chat,
        MEMBERS.map((m) => `${m.name} — ${APP_LABEL[appFor(cfg, m.id)]}${cfg.apps[m.id] ? "" : " (not tried out yet)"}${cfg.pending[m.id] ? ` · try-out says ${APP_LABEL[cfg.pending[m.id]!.pick]}, waiting for /approve ${m.id}` : ""}`).join("\n"),
      );
    }
    case "study": {
      if (!cmd.member) return send(t, chat, "Who should study? e.g. /study writer");
      await call(t, "sendChatAction", { chat_id: chat, action: "typing" }).catch(() => undefined);
      const r = await study(cmd.member);
      return send(t, chat, r.ok ? `${member(cmd.member).name} studied (${r.by}): ${r.lessons} new lessons, ${r.tools} tools suggested. Saved in the notebook on the laptop.` : r.error);
    }
    case "tryout": {
      if (!cmd.member) return send(t, chat, "Whose try-out? e.g. /tryout writer budget tips");
      await send(t, chat, `${member(cmd.member).name}'s try-out started: every AI app does the same job, then a blind judge scores them. A few minutes…`);
      const r = await runTryout(cmd.member, cmd.topic);
      if (!r.ok) return send(t, chat, r.error);
      const lines = r.tryout.scores.map((s) => `${APP_LABEL[s.app]}: ${s.score}/10 — ${s.why}`);
      return send(t, chat, [`Try-out pick for ${member(cmd.member).name}: ${APP_LABEL[r.tryout.pick]}`, r.tryout.why, "", ...lines, "", `OK it with /approve ${cmd.member}, or choose another: /approve ${cmd.member} gemini`].join("\n"));
    }
    case "approve": {
      if (!cmd.member) return send(t, chat, "Approve whom? e.g. /approve writer");
      const r = await approveApp(cmd.member, cmd.app);
      return send(t, chat, r.ok ? `Done. ${member(cmd.member).name} uses ${APP_LABEL[r.app]} from now on.` : r.error);
    }
    case "improve": {
      if (!cmd.member) return send(t, chat, "Whose skill? e.g. /improve writer");
      await send(t, chat, `Reading your 👍/👎 for ${member(cmd.member).name}, then testing the change blind against the current skill. A few minutes…`);
      const r = await improve(cmd.member);
      if (!r.ok) return send(t, chat, r.error);
      return send(t, chat, [`Proposed change for ${member(cmd.member).name} (${r.by}):`, r.proposal.change, "", `Why: ${r.proposal.why}`, r.proposal.tested ? `\n${r.proposal.tested}` : "", "", `/yes ${cmd.member} to keep it, /no ${cmd.member} [why] to turn it down.`].join("\n"));
    }
    case "yes": {
      if (!cmd.member) return send(t, chat, "Whose change? e.g. /yes writer");
      const r = await approveProposal(cmd.member);
      return send(t, chat, r.ok ? `Done. ${member(cmd.member).name} is on skill v${r.version}. Old versions are kept; undo in the Team room.` : r.error);
    }
    case "no": {
      if (!cmd.member) return send(t, chat, "Whose change? e.g. /no writer too salesy");
      const r = await rejectProposal(cmd.member, cmd.reason);
      return send(t, chat, r.ok ? "Turned down. It won't be proposed again." : r.error);
    }
    case "scores": {
      const rows = await scores();
      const b = await voteBoard();
      return send(t, chat, ["👍 rate this week (last week):", ...rows.map((r) => { const w = r.weeks; const now = w[w.length - 1]; const prev = w[w.length - 2]; const pct = (x: typeof now) => (x && x.rate >= 0 ? `${x.rate}%` : "–"); const v = b.find((x) => x.member === r.member); return `${member(r.member).name}: ${pct(now)} (${pct(prev)})${v?.voted ? ` · votes like yours ${v.agreed}/${v.voted}` : ""}`; })].join("\n"));
    }
    case "vote": {
      const kind = cmd.mode;
      if (kind !== "compete" && !cmd.member) return send(t, chat, `Which member? e.g. /vote ${kind} writer …`);
      const fresh = await readBot();
      const members = kind === "compete" ? [...new Set([...pickSpeakers(cmd.topic, fresh.table).filter((x) => x !== "critic"), ...table(fresh.table).leads])].slice(0, 3) : undefined;
      await send(t, chat, "Vote started: answers, then blind team votes. A few minutes…");
      const r = await startRound({ kind, topic: cmd.topic, members, subject: cmd.member ?? undefined });
      if (!r.ok) return send(t, chat, r.error);
      for (const e of r.round.entries) await send(t, chat, `${e.label}\n${e.text}`);
      const tl = tallyOf(r.round);
      const votes = r.round.ballots.map((b) => `${member(b.voter).name} → ${b.pick}: ${b.why}`);
      return send(t, chat, [`Team: ${tl.rows.map((x) => `${x.label} ${x.votes} votes, ${x.avg}/10`).join(" · ")}`, ...votes, "", r.round.kind === "quiz" ? "Your verdict: /pick A and your comment" : "Your vote: /pick B because …"].join("\n"));
    }
    case "pick": {
      const w = await waitingRound();
      if (!w) return send(t, chat, "No vote is waiting. Start one with /vote …");
      const p = parsePick(cmd.text, w.entries.map((e) => e.label));
      if (!p) return send(t, chat, `Pick one of ${w.entries.map((e) => e.label).join(", ")}, e.g. /pick ${w.entries[0].label} because …`);
      const r = await ownerVote(w.id, p.pick, p.reason);
      if (!r.ok) return send(t, chat, r.error);
      return send(t, chat, [verdictLine(r.round), "", ...r.round.entries.map((e) => `${e.label} = ${entryName(e)}`), r.note ? `\n${r.note}` : ""].join("\n"));
    }
    case "say": {
      const fresh = await readBot();
      await call(t, "sendChatAction", { chat_id: chat, action: "typing" }).catch(() => undefined);
      const r = await tableTurn(fresh.table, cmd.text, {
        via: "phone",
        onMessage: async (msg: ChatMsg) => {
          if (msg.who === "owner") return;
          const ids = await send(t, chat, `${whoName(msg.who)}${msg.app ? ` · ${msg.app}` : ""}\n${msg.text}`);
          if (isMember(msg.who)) {
            const ref = { table: fresh.table, day: dayOf(msg.at), msgId: msg.id };
            remember(ids, ref);
            lastRef = ref;
          }
          await call(t, "sendChatAction", { chat_id: chat, action: "typing" }).catch(() => undefined);
        },
      });
      if (r.error) await send(t, chat, r.error);
      if (!r.saved) await send(t, chat, "Note: couldn't save this chat to the laptop folder.");
      return;
    }
  }
}
