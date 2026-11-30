import { createServerFn } from "@tanstack/react-start";
import { normalizeDeck } from "@/lib/carousel/compose";
import { buildSystemPrompt, buildUserPrompt } from "@/lib/carousel/prompt";
import { MODELS, type Brief, type Deck, type MemoryRow } from "@/lib/carousel/types";

export type GeminiOk = { ok: true; kind: "pong" } | { ok: true; kind: "deck"; deck: Deck };
export type GeminiResult = GeminiOk | { ok: false; error: string };

type GenInput = {
  apiKey: string;
  model: string;
  mode: "ping" | "compose";
  research: boolean;
  brief?: Brief;
  memory?: MemoryRow[];
};

const ALLOWED = new Set<string>(MODELS.map((m) => m.id));

export function pickModel(raw: unknown): string {
  const requested = (typeof raw === "string" ? raw.trim() : "").replace(/^models\//, "");
  return ALLOWED.has(requested) || /^gemini-[a-z0-9.-]{2,60}$/i.test(requested) ? requested : "gemini-3.5-flash-lite";
}

export function pickKey(raw: unknown): string {
  const apiKey = typeof raw === "string" ? raw.trim() : "";
  if (apiKey.length < 10 || apiKey.length > 200) throw new Error("Paste a Gemini API key first.");
  return apiKey;
}

export function scrub(message: string, key: string): string {
  const clean = key ? message.split(key).join("key") : message;
  return clean.replace(/\s+/g, " ").trim().slice(0, 380);
}

export function extractJson(text: string): unknown {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, "").trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(trimmed.slice(start, end + 1));
    throw new Error("Gemini replied, but not with a carousel. Try again.");
  }
}

function textFromGenerate(data: unknown): string {
  if (!data || typeof data !== "object") return "";
  const root = data as {
    error?: { message?: string };
    promptFeedback?: { blockReason?: string };
    candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
  };
  if (root.error?.message) throw new Error(root.error.message);
  if (root.promptFeedback?.blockReason) {
    throw new Error(`Blocked: ${root.promptFeedback.blockReason}`);
  }
  const parts = root.candidates?.[0]?.content?.parts ?? [];
  return parts
    .filter((p) => p && typeof p.text === "string" && !p.thought)
    .map((p) => p.text as string)
    .join("\n")
    .trim();
}

export async function generateContent(
  apiKey: string,
  model: string,
  system: string,
  user: string,
  jsonMode: boolean,
  research: boolean,
  videoUrl?: string,
): Promise<string> {
  const parts: Record<string, unknown>[] = videoUrl ? [{ fileData: { fileUri: videoUrl } }] : [];
  parts.push({ text: user });
  const body: Record<string, unknown> = {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts }],
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 8192,
      ...(jsonMode ? { responseMimeType: "application/json" } : {}),
    },
  };
  if (research) body.tools = [{ google_search: {} }];

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(45_000),
    },
  );
  const raw = await res.text();
  let data: unknown = null;
  try {
    data = JSON.parse(raw);
  } catch {
    data = null;
  }
  if (!res.ok) {
    const message =
      data && typeof data === "object" && "error" in data
        ? String((data as { error?: { message?: string } }).error?.message ?? raw)
        : raw;
    throw new Error(message || `Gemini returned ${res.status}`);
  }
  const text = textFromGenerate(data);
  if (!text) throw new Error("Gemini returned an empty reply.");
  return text;
}

export const runGemini = createServerFn({ method: "POST" })
  .validator((input: unknown): GenInput => {
    if (!input || typeof input !== "object") throw new Error("Bad request");
    const o = input as Partial<GenInput>;
    const apiKey = typeof o.apiKey === "string" ? o.apiKey.trim() : "";
    if (apiKey.length < 10 || apiKey.length > 200) throw new Error("Paste a Gemini API key first.");
    const requestedRaw = typeof o.model === "string" ? o.model.trim() : "";
    const requested = requestedRaw.replace(/^models\//, "");
    const model = ALLOWED.has(requested) || /^gemini-[a-z0-9.\-]{2,60}$/i.test(requested)
      ? requested
      : "gemini-3.5-flash-lite";
    const mode = o.mode === "ping" ? "ping" : "compose";
    return {
      apiKey,
      model,
      mode,
      research: Boolean(o.research),
      brief: o.brief,
      memory: Array.isArray(o.memory) ? o.memory.slice(0, 8) : [],
    };
  })
  .handler(async ({ data }): Promise<GeminiResult> => {
    try {
      if (data.mode === "ping") {
        await generateContent(
          data.apiKey,
          data.model,
          "Reply with the single word ready.",
          "ping",
          false,
          false,
        );
        return { ok: true, kind: "pong" };
      }
      if (!data.brief || typeof data.brief.topic !== "string" || data.brief.topic.trim().length < 4) {
        return { ok: false, error: "Add a headline or question first." };
      }
      const system = buildSystemPrompt();
      const user = buildUserPrompt(data.brief, data.memory ?? [], data.research);
      let text = "";
      if (data.research) {
        try {
          text = await generateContent(data.apiKey, data.model, system, user, false, true);
        } catch {
          text = await generateContent(data.apiKey, data.model, system, user, true, false);
        }
      } else {
        try {
          text = await generateContent(data.apiKey, data.model, system, user, true, false);
        } catch {
          text = await generateContent(data.apiKey, data.model, system, user, false, false);
        }
      }
      const deck = normalizeDeck(extractJson(text), data.brief.slideCount);
      return { ok: true, kind: "deck", deck };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Gemini request failed.";
      return { ok: false, error: scrub(message, data.apiKey) };
    }
  });
