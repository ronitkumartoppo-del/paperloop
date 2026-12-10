import { createServerFn } from "@tanstack/react-start";
import { CONNECTORS } from "./connectors.server.ts";
import { platformInfo } from "./registry.ts";
import {
  addConnection,
  getConnection,
  listConnections,
  removeConnection,
  toPublic,
  type PublicConnection,
} from "./vault.server.ts";

type Fail = { ok: false; error: string };
function fail(e: unknown): Fail {
  const msg = e instanceof Error ? e.message : "Failed.";
  if (/fetch failed|ENOTFOUND|ECONNRESET|timed? ?out|aborted/i.test(msg)) {
    return { ok: false, error: "Couldn't reach the platform. Check your internet connection and try again." };
  }
  return { ok: false, error: msg.slice(0, 300) };
}

function obj(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== "object") throw new Error("Bad request");
  return input as Record<string, unknown>;
}

export const getConnections = createServerFn({ method: "GET" }).handler(
  async (): Promise<{ ok: true; connections: PublicConnection[] } | Fail> => {
    try {
      return { ok: true, connections: (await listConnections()).map(toPublic) };
    } catch (e) {
      return fail(e);
    }
  },
);

export const saveConnection = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const o = obj(input);
    const platform = String(o.platform ?? "");
    const info = platformInfo(platform);
    if (!info || !CONNECTORS[platform]) throw new Error("That platform can't be connected yet.");
    const raw = (o.values && typeof o.values === "object" ? o.values : {}) as Record<string, unknown>;
    const values: Record<string, string> = {};
    for (const f of info.fields) {
      const v = typeof raw[f.key] === "string" ? (raw[f.key] as string).trim() : "";
      if (!v || v.length > 500) throw new Error(`Fill in "${f.label}".`);
      values[f.key] = v;
    }
    const name = typeof o.name === "string" ? o.name.trim().slice(0, 60) : "";
    return { platform, values, name };
  })
  .handler(async ({ data }): Promise<{ ok: true; connection: PublicConnection } | Fail> => {
    try {
      // Only save logins that actually work.
      const account = await CONNECTORS[data.platform].check(data.values);
      const saved = await addConnection({
        platform: data.platform,
        name: data.name || account,
        account,
        values: data.values,
      });
      return { ok: true, connection: toPublic(saved) };
    } catch (e) {
      return fail(e);
    }
  });

export const deleteConnection = createServerFn({ method: "POST" })
  .validator((input: unknown) => ({ id: String(obj(input).id ?? "") }))
  .handler(async ({ data }): Promise<{ ok: true } | Fail> => {
    try {
      await removeConnection(data.id);
      return { ok: true };
    } catch (e) {
      return fail(e);
    }
  });

export const sendPost = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const o = obj(input);
    const text = typeof o.text === "string" ? o.text.trim() : "";
    if (!text) throw new Error("Nothing to post.");
    return { id: String(o.id ?? ""), text: text.slice(0, 20_000) };
  })
  .handler(async ({ data }): Promise<{ ok: true; parts: number; link?: string } | Fail> => {
    try {
      const c = await getConnection(data.id);
      if (!c) throw new Error("That connection is gone. Add it again.");
      const connector = CONNECTORS[c.platform];
      if (!connector) throw new Error("Posting to this platform isn't built yet.");
      return { ok: true, ...(await connector.post(c.values, data.text)) };
    } catch (e) {
      return fail(e);
    }
  });

// --- Phone in the browser (same Wi-Fi): the secret link that lets a device in ---------------------

export const lanLinkFn = createServerFn({ method: "POST" })
  .validator((d: { renew?: boolean } | undefined) => ({ renew: d?.renew === true }))
  .handler(async ({ data }) => {
    const { lanAddresses, lanKey, newLanKey } = await import("./lan.server.ts");
    const key = data.renew ? await newLanKey() : await lanKey();
    const port = process.env.PORT || "8080";
    return { ok: true as const, links: lanAddresses().map((ip) => `http://${ip}:${port}/?key=${key}`) };
  });
