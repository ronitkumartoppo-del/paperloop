import { createServerFn } from "@tanstack/react-start";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { mimeOf, pickNewest, type FileInfo } from "./handoff";
import { saveNew } from "./folder.server";
import { safeName } from "./paths";

function downloadsDir(): string {
  return process.env.PAPERLOOP_DOWNLOADS || path.join(os.homedir(), "Downloads");
}

/** Looks (read-only) in the Downloads folder for a picture saved after `since`. */
export const checkDownloads = createServerFn({ method: "POST" })
  .validator((d: { since: number }) => ({ since: Number(d?.since) || Date.now() }))
  .handler(async ({ data }) => {
    const dir = downloadsDir();
    let names: string[];
    try {
      names = await fs.readdir(dir);
    } catch {
      return { ok: false as const, error: `Can't read ${dir}. This works on the laptop, not in a cloud session.` };
    }
    const infos: FileInfo[] = [];
    for (const name of names) {
      const st = await fs.stat(path.join(dir, name)).catch(() => null);
      if (st?.isFile()) infos.push({ name, mtimeMs: st.mtimeMs, size: st.size });
    }
    const f = pickNewest(infos, data.since);
    if (!f) return { ok: true as const, found: null };
    const buf = await fs.readFile(path.join(dir, f.name));
    return { ok: true as const, found: { name: f.name, dataUrl: `data:${mimeOf(f.name)};base64,${buf.toString("base64")}` } };
  });

/** Saves a finished image into Paperloop/Images/<platform>/ as a new file (never overwrites). */
export const saveImageFile = createServerFn({ method: "POST" })
  .validator((d: { folder: string; name: string; dataUrl: string }) => ({
    folder: String(d.folder ?? "Images"),
    name: String(d.name ?? "image.png"),
    dataUrl: String(d.dataUrl ?? ""),
  }))
  .handler(async ({ data }) => {
    const m = /^data:image\/(png|jpeg|webp);base64,(.+)$/.exec(data.dataUrl);
    if (!m || data.dataUrl.length > 40_000_000) return { ok: false as const, error: "Not an image." };
    const ext = m[1] === "jpeg" ? "jpg" : m[1];
    const base = safeName(data.name.replace(/\.[a-z0-9]+$/i, ""), "image");
    try {
      const file = await saveNew(["Images", data.folder], `${base}.${ext}`, Buffer.from(m[2], "base64"));
      return { ok: true as const, file };
    } catch (e) {
      return { ok: false as const, error: `Couldn't save: ${e instanceof Error ? e.message : "unknown"}` };
    }
  });
