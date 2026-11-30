import { createServerFn } from "@tanstack/react-start";
import { normalizeDeck } from "@/lib/carousel/compose";
import { buildSystemPrompt, buildUserPrompt } from "@/lib/carousel/prompt";
import type { Brief, Deck, MemoryRow } from "@/lib/carousel/types";
import { generate, parseAuth, scrubKeys, type Auth, type EngineId } from "@/lib/carousel/engines";

export type GeminiOk =
  | { ok: true; kind: "pong"; engines: EngineId[] }
  | { ok: true; kind: "deck"; deck: Deck; engine: EngineId; note?: string };
export type GeminiResult = GeminiOk | { ok: false; error: string };

type GenInput = {
  auth: Auth;
  mode: "ping" | "compose";
  research: boolean;
  brief?: Brief;
  memory?: MemoryRow[];
};

export function extractJson(text: string): unknown {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, "").trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(trimmed.slice(start, end + 1));
    throw new Error("The AI replied, but not in the expected format. Try again.");
  }
}

export const runGemini = createServerFn({ method: "POST" })
  .validator((input: unknown): GenInput => {
    if (!input || typeof input !== "object") throw new Error("Bad request");
    const o = input as Record<string, unknown>;
    const auth = parseAuth(o);
    const mode = o.mode === "ping" ? "ping" : "compose";
    return {
      auth,
      mode,
      research: Boolean(o.research),
      brief: o.brief as Brief | undefined,
      memory: Array.isArray(o.memory) ? (o.memory as MemoryRow[]).slice(0, 8) : [],
    };
  })
  .handler(async ({ data }): Promise<GeminiResult> => {
    const { auth } = data;
    try {
      if (data.mode === "ping") {
        // Check every key that was given, so the owner knows both work.
        const engines: EngineId[] = [];
        if (auth.gemini) {
          await generate({ ...auth, groq: null, nim: null, prefer: "gemini" }, { system: "Reply with the single word ready.", user: "ping", json: false });
          engines.push("gemini");
        }
        if (auth.groq) {
          await generate({ ...auth, gemini: null, nim: null, prefer: "groq", roles: { ...auth.roles } }, { system: "Reply with the single word ready.", user: "ping", json: false });
          engines.push("groq");
        }
        if (auth.nim) {
          await generate({ ...auth, gemini: null, groq: null, prefer: "nim" }, { system: "Reply with the single word ready.", user: "ping", json: false });
          engines.push("nim");
        }
        return { ok: true, kind: "pong", engines };
      }
      if (!data.brief || typeof data.brief.topic !== "string" || data.brief.topic.trim().length < 4) {
        return { ok: false, error: "Add a headline or question first." };
      }
      const system = buildSystemPrompt();
      const user = buildUserPrompt(data.brief, data.memory ?? [], data.research);
      let out;
      if (data.research && auth.gemini) {
        try {
          out = await generate(auth, { system, user, json: false, research: true });
        } catch {
          out = await generate(auth, { system, user, json: true, role: "write" });
        }
      } else {
        out = await generate(auth, { system, user, json: true, role: "write" });
      }
      const deck = normalizeDeck(extractJson(out.text), data.brief.slideCount);
      return { ok: true, kind: "deck", deck, engine: out.engine, note: out.note };
    } catch (error) {
      const message = error instanceof Error ? error.message : "The AI request failed.";
      return { ok: false, error: scrubKeys(message, auth) };
    }
  });
