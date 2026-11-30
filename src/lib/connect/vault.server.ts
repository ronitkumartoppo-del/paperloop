// Private storage for account logins. Lives in a file on the machine running Paperloop (the laptop),
// outside the project folder, readable only by the owner. Secrets never go back to the browser.
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";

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

async function readAll(): Promise<StoredConnection[]> {
  try {
    const data = JSON.parse(await fs.readFile(vaultPath(), "utf8"));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

async function writeAll(list: StoredConnection[]): Promise<void> {
  const file = vaultPath();
  await fs.mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(list, null, 2), { mode: 0o600 });
  await fs.rename(tmp, file);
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
  const list = await readAll();
  const saved: StoredConnection = { ...c, id: randomUUID(), createdAt: Date.now() };
  await writeAll([...list, saved]);
  return saved;
}

export async function removeConnection(id: string): Promise<void> {
  await writeAll((await readAll()).filter((c) => c.id !== id));
}
