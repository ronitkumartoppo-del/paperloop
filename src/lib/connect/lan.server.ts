// The secret for letting other devices in: ~/.paperloop/lan-key.json (owner-only file). New key = every device is out.
import os from "node:os";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { readJson, updateJson } from "../files/json-store.server.ts";
import { KEY_RE } from "./lan.ts";

export function lanKeyPath(): string {
  return path.join(process.env.PAPERLOOP_HOME || path.join(os.homedir(), ".paperloop"), "lan-key.json");
}

const fresh = () => randomBytes(24).toString("hex");
const clean = (raw: unknown) => {
  const k = String((raw as { key?: unknown } | null)?.key ?? "");
  return { key: KEY_RE.test(k) ? k : "" };
};

let cached: string | null = null;

export async function lanKey(): Promise<string> {
  if (cached) return cached;
  const r = await readJson(lanKeyPath());
  const k = r.state === "ok" ? clean(r.data).key : "";
  if (k) return (cached = k);
  const saved = await updateJson(lanKeyPath(), clean, () => ({ key: "" }), (c) => (c.key ? c : { key: fresh() }));
  return (cached = saved.key);
}

export async function newLanKey(): Promise<string> {
  const saved = await updateJson(lanKeyPath(), clean, () => ({ key: "" }), () => ({ key: fresh() }));
  return (cached = saved.key);
}

/** This laptop's Wi-Fi / network addresses (IPv4, not internal). */
export function lanAddresses(): string[] {
  return Object.values(os.networkInterfaces())
    .flat()
    .filter((n): n is os.NetworkInterfaceInfo => Boolean(n && n.family === "IPv4" && !n.internal))
    .map((n) => n.address);
}
