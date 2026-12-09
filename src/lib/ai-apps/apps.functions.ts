import { createServerFn } from "@tanstack/react-start";
import { promises as fs } from "node:fs";
import path from "node:path";
import { baseFolder, saveNew } from "../files/folder.server";
import { IMAGE_EXT, mimeOf, pickNewest, type FileInfo } from "../files/handoff";
import { safeName, safeRelDir, stamped } from "../files/paths";
import { ANTIGRAVITY_DIR, ANTIGRAVITY_DONE, APP_IDS, antigravityCard, codexImagePrompt, type AppId } from "./apps";
import { appStatus, askApp, imageDir } from "./run.server";

const asApp = (v: unknown): AppId => (APP_IDS.includes(v as AppId) ? (v as AppId) : "gemini");
const clampSide = (n: unknown) => Math.max(256, Math.min(4096, Math.round(Number(n) || 1080)));

/** Which of your AI apps are installed on this computer. */
export const getAppStatus = createServerFn({ method: "POST" }).handler(async () => {
  const list = await Promise.all(APP_IDS.map((a) => appStatus(a)));
  return { ok: true as const, apps: list, folder: baseFolder(), platform: process.platform };
});

/** Ask one app one question (runs its official command-line tool on this computer). */
export const askAppFn = createServerFn({ method: "POST" })
  .validator((d: { app: AppId; prompt: string; label?: string }) => ({
    app: asApp(d?.app),
    prompt: String(d?.prompt ?? "").slice(0, 60_000),
    label: String(d?.label ?? "ask").slice(0, 40),
  }))
  .handler(async ({ data }) => {
    if (!data.prompt.trim()) return { ok: false as const, app: data.app, error: "Nothing to ask." };
    return askApp(data.app, data.prompt, { label: data.label });
  });

async function images(dir: string): Promise<FileInfo[]> {
  const out: FileInfo[] = [];
  for (const name of await fs.readdir(dir).catch(() => [] as string[])) {
    if (!IMAGE_EXT.test(name)) continue;
    const st = await fs.stat(path.join(dir, name)).catch(() => null);
    if (st?.isFile()) out.push({ name, mtimeMs: st.mtimeMs, size: st.size });
  }
  return out;
}

async function asDataUrl(dir: string, f: FileInfo) {
  const buf = await fs.readFile(path.join(dir, f.name));
  return { name: f.name, dataUrl: `data:${mimeOf(f.name)};base64,${buf.toString("base64")}` };
}

/** Codex makes one picture on your ChatGPT plan ($imagegen), in its own new folder. */
export const appImage = createServerFn({ method: "POST" })
  .validator((d: { prompt: string; width: number; height: number; name: string }) => ({
    prompt: String(d?.prompt ?? "").slice(0, 3000),
    width: clampSide(d?.width),
    height: clampSide(d?.height),
    name: safeName(String(d?.name ?? "image").replace(/\.[a-z0-9]+$/i, ""), "image").replace(/\s+/g, "-"),
  }))
  .handler(async ({ data }) => {
    let dir: string;
    try {
      dir = await imageDir(data.name);
    } catch (e) {
      return { ok: false as const, error: `Couldn't prepare a folder in ${baseFolder()}: ${e instanceof Error ? e.message : "unknown"}` };
    }
    const since = Date.now() - 2000;
    const r = await askApp("codex", codexImagePrompt(data.prompt, data.width, data.height, data.name), { image: true, cwd: dir, timeoutMs: 6 * 60_000 });
    const f = pickNewest(await images(dir), since);
    if (!f) return { ok: false as const, error: r.ok ? `Codex answered but saved no picture (it said: ${r.text.slice(0, 160)}). Image making may not be on your plan yet; use “Make in ChatGPT”.` : r.error };
    return { ok: true as const, found: await asDataUrl(dir, f), folder: dir };
  });

/** Leave a job card for Antigravity in Paperloop/Jobs/Antigravity/. */
export const saveAntigravityJob = createServerFn({ method: "POST" })
  .validator((d: { title: string; prompt: string; width: number; height: number; name: string }) => ({
    title: String(d?.title ?? "image").slice(0, 120),
    prompt: String(d?.prompt ?? "").slice(0, 3000),
    width: clampSide(d?.width),
    height: clampSide(d?.height),
    name: safeName(String(d?.name ?? "image").replace(/\.[a-z0-9]+$/i, ""), "image").replace(/\s+/g, "-"),
  }))
  .handler(async ({ data }) => {
    const fileBase = stamped(data.name);
    try {
      const file = await saveNew(ANTIGRAVITY_DIR, `${fileBase}.md`, antigravityCard({ ...data, fileBase }));
      return { ok: true as const, file, fileBase, doneFolder: path.join(baseFolder(), safeRelDir(ANTIGRAVITY_DONE)) };
    } catch (e) {
      return { ok: false as const, error: `Couldn't save to ${baseFolder()}: ${e instanceof Error ? e.message : "unknown"}` };
    }
  });

/** Has Antigravity finished? Looks (read-only) in Jobs/Antigravity/done/ for the job's picture. */
export const checkAntigravity = createServerFn({ method: "POST" })
  .validator((d: { fileBase: string }) => ({ fileBase: safeName(String(d?.fileBase ?? ""), "") }))
  .handler(async ({ data }) => {
    const dir = path.join(path.resolve(baseFolder()), safeRelDir(ANTIGRAVITY_DONE));
    const all = await images(dir);
    const mine = all.filter((f) => data.fileBase && f.name.startsWith(data.fileBase));
    const f = pickNewest(mine, 0);
    if (!f) return { ok: true as const, found: null };
    return { ok: true as const, found: await asDataUrl(dir, f) };
  });
