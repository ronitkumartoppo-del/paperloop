// The owner's laptop folder. Writes only inside the base folder and never deletes or overwrites.
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { freeName, safeName, safeRelDir } from "./paths";
import { serialized } from "./json-store.server";

export function baseFolder(): string {
  return process.env.PAPERLOOP_FILES || path.join(os.homedir(), "Documents", "Paperloop");
}

function inside(rel: string[]): string {
  const base = path.resolve(baseFolder());
  const dir = path.resolve(base, safeRelDir(rel));
  if (dir !== base && !dir.startsWith(base + path.sep)) throw new Error("Outside the Paperloop folder.");
  return dir;
}

/** Saves a new file; if the name exists it becomes name-2 etc. Returns the path written. */
export async function saveNew(rel: string[], name: string, data: string | Buffer): Promise<string> {
  const dir = inside(rel);
  await fs.mkdir(dir, { recursive: true });
  const taken = new Set(await fs.readdir(dir).catch(() => [] as string[]));
  // Exclusive create: if another save took the name a moment ago, mark it taken and try the next free one.
  for (let i = 0; i < 1000; i++) {
    const file = path.join(dir, freeName(path.basename(name), taken));
    try {
      await fs.writeFile(file, data, { flag: "wx" });
      return file;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
      taken.add(path.basename(file));
    }
  }
  throw new Error("Couldn't find a free file name.");
}

export async function listDir(rel: string[]): Promise<string[]> {
  return fs.readdir(inside(rel)).catch(() => []);
}

export async function readText(rel: string[], name: string): Promise<string | null> {
  return fs.readFile(path.join(inside(rel), path.basename(name)), "utf8").catch(() => null);
}

/** Adds text to the end of a file (creates it if missing). Never truncates or rewrites what's there. */
export async function appendTo(rel: string[], name: string, text: string, header = ""): Promise<string> {
  const dir = inside(rel);
  await fs.mkdir(dir, { recursive: true });
  const file = path.join(dir, path.basename(safeName(name)));
  // One append at a time per file, so a new document gets its header exactly once.
  return serialized(file, async () => {
    const st = await fs.lstat(file).catch(() => null);
    if (st && !st.isFile()) throw new Error("Not a normal file; won't write there.");
    await fs.appendFile(file, (st ? "" : header) + text, { flag: "a" });
    return file;
  });
}
