import { createServerFn } from "@tanstack/react-start";
import { groqWebSearch, nimImage, scrubKeys } from "./engines.ts";
import type { Article } from "./types.ts";

type Fail = { ok: false; error: string };

function key(raw: unknown, name: string): string {
  const k = typeof raw === "string" ? raw.trim() : "";
  if (k.length < 10 || k.length > 200) throw new Error(`Add your ${name} key on the Brief tab first.`);
  return k;
}

const friendly = (e: unknown, k: string): string => {
  const m = e instanceof Error ? e.message : "Failed.";
  if (/fetch failed|ENOTFOUND|ECONNRESET|abort|timed? ?out/i.test(m)) return "Couldn't reach the service. Check your connection and try again.";
  return scrubKeys(m, { gemini: null, groq: { key: k, model: "" }, nim: { key: k, model: "" }, prefer: "gemini", roles: { write: "groq", longWrite: "nim", keywords: "groq", understand: "gemini" } });
};

/** Turn an image prompt into a picture with NVIDIA NIM (FLUX). The model draws no text; Paperloop adds the headline. */
export const makeImage = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const o = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
    const prompt = typeof o.prompt === "string" ? o.prompt.trim() : "";
    if (prompt.length < 10) throw new Error("The image prompt is empty.");
    const n = (v: unknown, d: number) => (typeof v === "number" && v >= 256 && v <= 4096 ? Math.round(v) : d);
    return { nimKey: key(o.nimKey, "NVIDIA"), prompt: prompt.slice(0, 2000), width: n(o.width, 1024), height: n(o.height, 1024), seed: typeof o.seed === "number" ? Math.abs(Math.round(o.seed)) % 2147483647 : 0 };
  })
  .handler(async ({ data }): Promise<{ ok: true; dataUrl: string } | Fail> => {
    try {
      return { ok: true, dataUrl: await nimImage(data.nimKey, data.prompt, data.width, data.height, data.seed) };
    } catch (e) {
      return { ok: false, error: friendly(e, data.nimKey) };
    }
  });

/** Live web news through Groq's browser search, as one source "article" with its links. */
export const webNews = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const o = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
    const topic = typeof o.topic === "string" ? o.topic.trim().slice(0, 200) : "";
    if (topic.length < 3) throw new Error("Add a topic first.");
    return { groqKey: key(o.groqKey, "Groq"), topic };
  })
  .handler(async ({ data }): Promise<{ ok: true; article: Article; sources: { title: string; url: string }[] } | Fail> => {
    try {
      const r = await groqWebSearch(data.groqKey, data.topic);
      const text = [r.text, "", "Sources:", ...r.sources.map((s) => `- ${s.title}: ${s.url}`)].join("\n").slice(0, 8000);
      return {
        ok: true,
        sources: r.sources,
        article: {
          url: r.sources[0]?.url ?? "https://groq.com",
          title: `Live web search: ${data.topic}`,
          site: r.sources.length ? `Web (${r.sources.map((s) => s.title).slice(0, 3).join(", ")})` : "Web search",
          byline: "via Groq browser search",
          published: new Date().toISOString(),
          text,
          truncated: false,
          words: text.split(/\s+/).length,
        },
      };
    } catch (e) {
      return { ok: false, error: friendly(e, data.groqKey) };
    }
  });
