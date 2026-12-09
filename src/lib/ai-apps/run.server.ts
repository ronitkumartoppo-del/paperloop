// Runs your AI apps' official command-line tools on the laptop. Server only.
// Safety: the question goes on standard input or in a file (never into a shell line), each run works inside its own new
// folder under Paperloop/AI apps/, API keys are not passed on (so your subscription is used), and every run has a time limit.
import { spawn } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { baseFolder } from "../files/folder.server";
import { safeName, stamped } from "../files/paths";
import { APPS, PROMPT_FILE, cleanOutput, commandFor, explainFailure, safeEnv, type AppId } from "./apps";

const WIN = process.platform === "win32";

/** Where the tool lives, or null. Looks on PATH plus the usual install folders. */
export async function findBin(app: AppId): Promise<string | null> {
  const name = APPS[app].bin;
  const home = os.homedir();
  const dirs = [
    ...(process.env.PATH ?? "").split(path.delimiter),
    path.join(home, ".grok", "bin"),
    path.join(home, ".local", "bin"),
    WIN ? path.join(process.env.APPDATA ?? path.join(home, "AppData", "Roaming"), "npm") : "/usr/local/bin",
    WIN ? path.join(process.env.LOCALAPPDATA ?? path.join(home, "AppData", "Local"), "Programs", "grok") : "/opt/homebrew/bin",
  ].filter(Boolean);
  const exts = WIN ? [".exe", ".cmd", ".bat", ""] : [""];
  for (const d of dirs) {
    for (const e of exts) {
      const p = path.join(d, name + e);
      const st = await fs.stat(p).catch(() => null);
      if (st?.isFile()) return p;
    }
  }
  return null;
}

const needsShell = (bin: string) => WIN && /\.(cmd|bat)$/i.test(bin);

type Raw = { code: number | null; stdout: string; stderr: string; timedOut: boolean };

function run(bin: string, args: string[], opts: { cwd: string; stdin?: string; timeoutMs: number }): Promise<Raw> {
  return new Promise((resolve) => {
    const shell = needsShell(bin);
    // With a shell, only fixed words are on the line (the question is on stdin / in a file), so nothing can be injected.
    const child = shell
      ? spawn(`"${bin}"`, args.map((a) => (/^[\w./:=-]+$/.test(a) ? a : `"${a.replace(/"/g, "")}"`)), { cwd: opts.cwd, env: safeEnv(process.env), shell: true, windowsHide: true })
      : spawn(bin, args, { cwd: opts.cwd, env: safeEnv(process.env), windowsHide: true });
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    const cap = 2_000_000;
    child.stdout?.on("data", (b: Buffer) => {
      if (stdout.length < cap) stdout += b.toString("utf8");
    });
    child.stderr?.on("data", (b: Buffer) => {
      if (stderr.length < cap) stderr += b.toString("utf8");
    });
    const timer = setTimeout(() => {
      timedOut = true;
      // On Windows a shell wrapper hides the real process: stop the whole tree.
      if (WIN && child.pid) spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { windowsHide: true }).on("error", () => child.kill());
      else child.kill("SIGTERM");
    }, opts.timeoutMs);
    child.on("error", (e) => {
      clearTimeout(timer);
      resolve({ code: -1, stdout, stderr: stderr + String(e.message), timedOut });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr, timedOut });
    });
    if (opts.stdin !== undefined) child.stdin?.end(opts.stdin);
    else child.stdin?.end();
  });
}

/** A new, empty folder for one run: Paperloop/AI apps/<app>/<time-stamp>/ (kept as a record; never reused). */
async function workDir(app: AppId, label: string): Promise<string> {
  const root = path.join(path.resolve(baseFolder()), "AI apps", app);
  await fs.mkdir(root, { recursive: true });
  for (let i = 0; i < 50; i++) {
    const dir = path.join(root, stamped(`${safeName(label, "job")}${i ? `-${i + 1}` : ""}`));
    try {
      await fs.mkdir(dir); // fails if it exists: never reuse a folder
      return dir;
    } catch {
      /* try the next name */
    }
  }
  throw new Error("Couldn't make a work folder.");
}

export type AppAnswer = { ok: true; text: string; app: AppId; ms: number; folder: string } | { ok: false; error: string; app: AppId };

/** Ask one app one question. */
export async function askApp(app: AppId, prompt: string, opts: { label?: string; timeoutMs?: number; image?: boolean; cwd?: string } = {}): Promise<AppAnswer> {
  const bin = await findBin(app);
  if (!bin) return { ok: false, app, error: `${APPS[app].name} isn't installed on this computer. Install: ${WIN ? APPS[app].install.windows : APPS[app].install.mac}` };
  const started = Date.now();
  let dir: string;
  try {
    dir = opts.cwd ?? (await workDir(app, opts.label ?? "ask"));
  } catch (e) {
    return { ok: false, app, error: `Couldn't prepare a work folder in ${baseFolder()}: ${e instanceof Error ? e.message : "unknown"}` };
  }
  const cmd = commandFor(app, { shellOnly: needsShell(bin), image: opts.image });
  const text = prompt.slice(0, 60_000);
  // Keep a copy of the question next to the answer (also what "file" mode reads).
  await fs.writeFile(path.join(dir, PROMPT_FILE), text, { flag: "wx" }).catch(() => undefined);
  const args = cmd.via === "arg" ? [...cmd.args, text.slice(0, 24_000)] : cmd.args;
  const r = await run(bin, args, { cwd: dir, stdin: cmd.via === "stdin" ? text : undefined, timeoutMs: opts.timeoutMs ?? 4 * 60_000 });
  let answer = "";
  if (cmd.lastMessageFile) answer = cleanOutput(await fs.readFile(path.join(dir, cmd.lastMessageFile), "utf8").catch(() => ""));
  if (!answer) answer = cleanOutput(r.stdout);
  if (r.timedOut || (r.code !== 0 && !answer)) return { ok: false, app, error: explainFailure(app, r.code, r.stderr || r.stdout, r.timedOut) };
  if (!answer) return { ok: false, app, error: `${APPS[app].name} replied with nothing.` };
  await fs.writeFile(path.join(dir, "reply.md"), answer, { flag: "wx" }).catch(() => undefined);
  return { ok: true, app, text: answer, ms: Date.now() - started, folder: dir };
}

/** Is it installed, and which version (a quick, harmless --version call). */
export async function appStatus(app: AppId): Promise<{ app: AppId; installed: boolean; path?: string; version?: string }> {
  const bin = await findBin(app);
  if (!bin) return { app, installed: false };
  const r = await run(bin, ["--version"], { cwd: os.tmpdir(), timeoutMs: 15_000 });
  const version = cleanOutput(r.stdout || r.stderr).split("\n")[0]?.slice(0, 80);
  return { app, installed: true, path: bin, version };
}

/** New run folder for an image job (Codex writes its picture there). */
export async function imageDir(label: string): Promise<string> {
  return workDir("codex", `image ${label}`);
}
