// The platforms Paperloop can actually post to today. Each one: check the login, then post.
import { chunkText } from "./registry.ts";

export type Connector = {
  /** Checks the values work. Returns a readable account label (e.g. the channel title). */
  check: (values: Record<string, string>) => Promise<string>;
  /** Posts text. Returns a link to the post when the platform gives one. */
  post: (values: Record<string, string>, text: string) => Promise<{ parts: number; link?: string }>;
};

async function json(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    return { message: text.slice(0, 200) };
  }
}

const timeout = () => AbortSignal.timeout(20_000);

// --- Telegram ---------------------------------------------------------------

const TG_TOKEN = /^\d{5,15}:[A-Za-z0-9_-]{30,60}$/;

async function tg(token: string, method: string, body: Record<string, unknown>) {
  if (!TG_TOKEN.test(token)) throw new Error("That bot token doesn't look right. Copy it again from @BotFather.");
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: timeout(),
  });
  const data = await json(res);
  if (!data.ok) throw new Error(`Telegram: ${String(data.description ?? "request failed")}`);
  return data.result as Record<string, unknown>;
}

const telegram: Connector = {
  async check(v) {
    const chat = await tg(v.token, "getChat", { chat_id: v.chat });
    return String(chat.title ?? chat.username ?? v.chat);
  },
  async post(v, text) {
    const parts = chunkText(text, 4000);
    let link: string | undefined;
    for (const part of parts) {
      const msg = await tg(v.token, "sendMessage", { chat_id: v.chat, text: part, disable_web_page_preview: false });
      const chat = msg.chat as { username?: string } | undefined;
      if (!link && chat?.username) link = `https://t.me/${chat.username}/${String(msg.message_id)}`;
    }
    return { parts: parts.length, link };
  },
};

// --- Bluesky ----------------------------------------------------------------

const BSKY = "https://bsky.social/xrpc";

async function bskySession(v: Record<string, string>) {
  const res = await fetch(`${BSKY}/com.atproto.server.createSession`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ identifier: v.handle.replace(/^@/, ""), password: v.password }),
    signal: timeout(),
  });
  const data = await json(res);
  if (!res.ok) throw new Error(`Bluesky: ${String(data.message ?? "login failed")}. Use an app password.`);
  return { did: String(data.did), jwt: String(data.accessJwt), handle: String(data.handle) };
}

type Ref = { uri: string; cid: string };

const bluesky: Connector = {
  async check(v) {
    return `@${(await bskySession(v)).handle}`;
  },
  async post(v, text) {
    const s = await bskySession(v);
    const parts = chunkText(text, 290);
    let root: Ref | undefined;
    let parent: Ref | undefined;
    for (const part of parts) {
      const record: Record<string, unknown> = {
        $type: "app.bsky.feed.post",
        text: part,
        createdAt: new Date().toISOString(),
      };
      if (root && parent) record.reply = { root, parent };
      const res = await fetch(`${BSKY}/com.atproto.repo.createRecord`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${s.jwt}` },
        body: JSON.stringify({ repo: s.did, collection: "app.bsky.feed.post", record }),
        signal: timeout(),
      });
      const data = await json(res);
      if (!res.ok) throw new Error(`Bluesky: ${String(data.message ?? "post failed")}`);
      const ref = { uri: String(data.uri), cid: String(data.cid) };
      root ??= ref;
      parent = ref;
    }
    const id = root?.uri.split("/").pop();
    return { parts: parts.length, link: id ? `https://bsky.app/profile/${s.handle}/post/${id}` : undefined };
  },
};

// --- Discord ----------------------------------------------------------------

export function checkWebhookUrl(raw: string): string {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    throw new Error("That isn't a link. Copy the webhook URL from Discord again.");
  }
  const okHost = ["discord.com", "discordapp.com", "ptb.discord.com", "canary.discord.com"].includes(u.hostname);
  if (u.protocol !== "https:" || !okHost || !/^\/api\/webhooks\/\d+\/[\w-]+\/?$/.test(u.pathname)) {
    throw new Error("That isn't a Discord webhook link. It starts with https://discord.com/api/webhooks/");
  }
  return `https://discord.com${u.pathname.replace(/\/$/, "")}`;
}

const discord: Connector = {
  async check(v) {
    const res = await fetch(checkWebhookUrl(v.webhook), { signal: timeout() });
    const data = await json(res);
    if (!res.ok) throw new Error(`Discord: ${String(data.message ?? "webhook not found")}`);
    return `#${String(data.name ?? "webhook")}`;
  },
  async post(v, text) {
    const parts = chunkText(text, 1900);
    for (const part of parts) {
      const res = await fetch(checkWebhookUrl(v.webhook), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ content: part, allowed_mentions: { parse: [] } }),
        signal: timeout(),
      });
      if (!res.ok) throw new Error(`Discord: ${String((await json(res)).message ?? res.status)}`);
    }
    return { parts: parts.length };
  },
};

export const CONNECTORS: Record<string, Connector> = { telegram, bluesky, discord };
