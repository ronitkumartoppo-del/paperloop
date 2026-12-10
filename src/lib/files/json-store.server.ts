// Small JSON settings files (~/.paperloop/*.json): safe read-change-write.
// - One change at a time per file (no lost updates when two saves happen together).
// - Written to a unique temp file, then swapped in (a crash never leaves half a file).
// - If the file on disk can't be read as JSON, it is copied to "<name>.broken-<time>" BEFORE anything new is written,
//   so a damaged file never silently wipes saved logins or settings.
import { promises as fs, constants } from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";

const locks = new Map<string, Promise<unknown>>();

/** Runs fn after every earlier fn for the same key has finished. */
export function serialized<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const before = locks.get(key) ?? Promise.resolve();
  const next = before.catch(() => undefined).then(fn);
  const tail = next.catch(() => undefined);
  locks.set(key, tail);
  void tail.then(() => {
    if (locks.get(key) === tail) locks.delete(key);
  });
  return next;
}

export type JsonRead = { state: "ok"; data: unknown } | { state: "missing" } | { state: "broken"; error: string };

export async function readJson(file: string): Promise<JsonRead> {
  let text: string;
  try {
    text = await fs.readFile(file, "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return { state: "missing" };
    return { state: "broken", error: (e as Error).message };
  }
  try {
    return { state: "ok", data: JSON.parse(text) };
  } catch (e) {
    return { state: "broken", error: (e as Error).message };
  }
}

/** Copies a damaged file aside (never overwrites an earlier copy). Returns the copy's path. */
export async function keepBroken(file: string): Promise<string | null> {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  for (let i = 0; i < 50; i++) {
    const copy = `${file}.broken-${stamp}${i ? `-${i}` : ""}`;
    try {
      await fs.copyFile(file, copy, constants.COPYFILE_EXCL);
      await fs.chmod(copy, 0o600).catch(() => undefined);
      return copy;
    } catch (e) {
      const code = (e as NodeJS.ErrnoException).code;
      if (code === "ENOENT") return null;
      if (code !== "EEXIST") throw e;
    }
  }
  throw new Error(`Couldn't keep a copy of the damaged file ${path.basename(file)}; not overwriting it.`);
}

export async function writeJsonAtomic(file: string, data: unknown): Promise<void> {
  await fs.mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  const tmp = `${file}.${process.pid}.${randomBytes(6).toString("hex")}.tmp`;
  try {
    await fs.writeFile(tmp, JSON.stringify(data, null, 2), { mode: 0o600, flag: "wx" });
    await fs.rename(tmp, file);
  } catch (e) {
    await fs.unlink(tmp).catch(() => undefined);
    throw e;
  }
}

/**
 * Read → change → write, one at a time per file. `clean` turns whatever is on disk into a valid value
 * (`fallback` when missing or damaged; a damaged file is copied aside first).
 */
export function updateJson<T>(file: string, clean: (raw: unknown) => T, fallback: () => T, change: (current: T) => T | Promise<T>): Promise<T> {
  return serialized(file, async () => {
    const r = await readJson(file);
    if (r.state === "broken") await keepBroken(file);
    const current = r.state === "ok" ? clean(r.data) : fallback();
    const next = await change(current);
    await writeJsonAtomic(file, next);
    return next;
  });
}
