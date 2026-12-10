// Private storage for account logins. Lives in a file on the machine running Paperloop (the laptop),
// outside the project folder, readable only by the owner. Secrets never go back to the browser.
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { readJson, updateJson } from "../files/json-store.server.ts";

export type StoredConnection = {
  id: string;
  platform: string;
  /** The owner's nickname, e.g. "Cooking channel". */
  name: string;
  /** Which login it is, e.g. the Gmail or handle, for the owner's eyes. */
  account: string;
  values: Record<string, string>;
  createdAt: number;
};

/** What the browser is allowed to see. */
export type PublicConnection = Omit<StoredConnection, "values">;

export function vaultPath(): string {
  const dir = process.env.PAPERLOOP_HOME || path.join(os.homedir(), ".paperloop");
  return path.join(dir, "connections.json");
}

const asList = (data: unknown): StoredConnection[] => (Array.isArray(data) ? (data as StoredConnection[]) : []);

async function readAll(): Promise<StoredConnection[]> {
  const r = await readJson(vaultPath());
  return r.state === "ok" ? asList(r.data) : [];
}

/** One change at a time; a damaged file is copied aside (connections.json.broken-…) before it is replaced. */
function changeAll(change: (list: StoredConnection[]) => StoredConnection[]): Promise<StoredConnection[]> {
  return updateJson(vaultPath(), asList, () => [], change);
}

export function toPublic(c: StoredConnection): PublicConnection {
  const { values: _secret, ...rest } = c;
  void _secret;
  return rest;
}

export async function listConnections(): Promise<StoredConnection[]> {
  return readAll();
}

export async function getConnection(id: string): Promise<StoredConnection | undefined> {
  return (await readAll()).find((c) => c.id === id);
}

export async function addConnection(c: Omit<StoredConnection, "id" | "createdAt">): Promise<StoredConnection> {
  const saved: StoredConnection = { ...c, id: randomUUID(), createdAt: Date.now() };
  await changeAll((list) => [...list, saved]);
  return saved;
}

export async function removeConnection(id: string): Promise<void> {
  await changeAll((list) => list.filter((c) => c.id !== id));
}
