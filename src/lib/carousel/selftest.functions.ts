import { createServerFn } from "@tanstack/react-start";
import { generate, nimImage, parseAuth, scrubKeys, NAME, type Auth, type EngineId } from "./engines.ts";

export type Check = { id: string; label: string; ok: boolean; ms: number; detail: string; skipped?: boolean };

async function timed(fn: () => Promise<string>): Promise<{ ok: boolean; ms: number; detail: string }> {
  const t = Date.now();
  try {
    return { ok: true, ms: Date.now() - t, detail: await fn() };
  } catch (e) {
    return { ok: false, ms: Date.now() - t, detail: e instanceof Error ? e.message : String(e) };
  }
}

function only(auth: Auth, e: EngineId): Auth {
  return { ...auth, gemini: e === "gemini" ? auth.gemini : null, groq: e === "groq" ? auth.groq : null, nim: e === "nim" ? auth.nim : null, prefer: e };
}

async function reach(url: string): Promise<string> {
  const res = await fetch(url, { method: "GET", signal: AbortSignal.timeout(12_000), headers: { "user-agent": "PaperloopSelfTest/1.0" } });
  return `Reachable (HTTP ${res.status}).`;
}

function friendly(m: string): string {
  if (/fetch failed|ENOTFOUND|ECONNREFUSED|ECONNRESET|abort|timed? ?out/i.test(m)) return "Can't reach it from this computer (blocked or offline).";
  return m.slice(0, 240);
}

/** Checks every key and outside service Paperloop uses, one tiny call each. */
export const selfTest = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const o = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
    let auth: Auth | null = null;
    try {
      auth = parseAuth(o);
    } catch {
      auth = null;
    }
    return { auth, image: o.image === true };
  })
  .handler(async ({ data }): Promise<{ ok: true; checks: Check[] }> => {
    const auth = data.auth;
    const checks: Check[] = [];
    for (const e of ["gemini", "groq", "nim"] as EngineId[]) {
      const label = `${NAME[e]} key`;
      if (!auth || !auth[e]) {
        checks.push({ id: e, label, ok: false, ms: 0, detail: "No key added.", skipped: true });
        continue;
      }
      const r = await timed(async () => {
        const out = await generate(only(auth, e), { system: "Reply with the single word ready.", user: "ping", json: false });
        return `Works (${auth[e]!.model}): "${out.text.slice(0, 20)}"`;
      });
      checks.push({ id: e, label, ...r, detail: r.ok ? r.detail : friendly(scrubKeys(r.detail, auth)) });
    }
    if (data.image && auth?.nim) {
      const r = await timed(async () => {
        const url = await nimImage(auth.nim!.key, "a simple flat illustration of a teacup, no text", 768, 768, 1);
        return `Made a test image (${Math.round(url.length / 1365)} KB).`;
      });
      checks.push({ id: "image", label: "NVIDIA images", ...r, detail: r.ok ? r.detail : friendly(scrubKeys(r.detail, auth)) });
    } else checks.push({ id: "image", label: "NVIDIA images", ok: false, ms: 0, detail: auth?.nim ? "Skipped (tick 'include an image')." : "No NVIDIA key.", skipped: true });
    for (const [id, label, url] of [
      ["news", "News search (GDELT)", "https://api.gdeltproject.org/api/v2/doc/doc?query=test&mode=artlist&format=json&maxrecords=1"],
      ["web", "Reading web pages", "https://en.wikipedia.org/wiki/Special:Random"],
      ["suggest", "Google suggestions", "https://suggestqueries.google.com/complete/search?client=firefox&q=oven"],
    ] as const) {
      const r = await timed(() => reach(url));
      checks.push({ id, label, ...r, detail: r.ok ? r.detail : friendly(r.detail) });
    }
    return { ok: true, checks };
  });
