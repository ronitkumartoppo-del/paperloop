// The AI engines Paperloop can write with, and the rule for switching between them.
// Gemini: everything, including watching YouTube and web search.
// Groq:   text only (posts, scripts, carousels, plans). Used as backup or to share the load.

export type EngineId = "gemini" | "groq";
export type Prefer = "gemini" | "groq";

export type Auth = {
  gemini: { key: string; model: string } | null;
  groq: { key: string; model: string } | null;
  prefer: Prefer;
};

export type GenResult = { text: string; engine: EngineId; switched: boolean; note?: string };

export const GEMINI_MODELS = [
  { id: "gemini-3.5-flash-lite", label: "Flash Lite 3.5 — cheapest" },
  { id: "gemini-3.8-flash", label: "Flash 3.8" },
  { id: "gemini-3.6-flash", label: "Flash 3.6" },
  { id: "gemini-2.5-flash", label: "Flash 2.5" },
  { id: "gemini-flash-latest", label: "Flash latest alias" },
] as const;

export const GROQ_MODELS = [
  { id: "llama-3.3-70b-versatile", label: "Llama 3.3 70B — reliable JSON" },
  { id: "openai/gpt-oss-120b", label: "GPT-OSS 120B" },
  { id: "openai/gpt-oss-20b", label: "GPT-OSS 20B — fastest" },
] as const;

export class EngineError extends Error {
  readonly status: number;
  readonly engine: EngineId;
  constructor(message: string, status: number, engine: EngineId) {
    super(message);
    this.status = status;
    this.engine = engine;
  }
}

function keyOf(raw: unknown): string {
  const k = typeof raw === "string" ? raw.trim() : "";
  return k.length >= 10 && k.length <= 200 ? k : "";
}

export function pickGeminiModel(raw: unknown): string {
  const m = (typeof raw === "string" ? raw.trim() : "").replace(/^models\//, "");
  return /^gemini-[a-z0-9.-]{2,60}$/i.test(m) ? m : "gemini-3.5-flash-lite";
}

export function pickGroqModel(raw: unknown): string {
  const m = typeof raw === "string" ? raw.trim() : "";
  return /^[a-z0-9][a-z0-9._/-]{2,80}$/i.test(m) ? m : GROQ_MODELS[0].id;
}

/** Read the keys a request carries. At least one engine must be present. */
export function parseAuth(o: Record<string, unknown>): Auth {
  const gk = keyOf(o.apiKey);
  const qk = keyOf(o.groqKey);
  if (!gk && !qk) throw new Error("Add a Gemini or Groq key on the Brief tab first.");
  return {
    gemini: gk ? { key: gk, model: pickGeminiModel(o.model) } : null,
    groq: qk ? { key: qk, model: pickGroqModel(o.groqModel) } : null,
    prefer: o.prefer === "groq" ? "groq" : "gemini",
  };
}

/** Which engines to try, in order. Video and web search only work on Gemini. */
export function engineOrder(auth: Auth, needsGemini: boolean): EngineId[] {
  if (needsGemini) return auth.gemini ? ["gemini"] : [];
  const order: EngineId[] = auth.prefer === "groq" ? ["groq", "gemini"] : ["gemini", "groq"];
  return order.filter((e) => auth[e] !== null);
}

export function isLimit(e: unknown): boolean {
  if (e instanceof EngineError && e.status === 429) return true;
  const m = e instanceof Error ? e.message : String(e);
  return /quota|rate.?limit|resource.?exhausted|too many requests/i.test(m);
}

/** Hide every key from an error message before it goes back to the browser. */
export function scrubKeys(message: string, auth: Auth | null): string {
  let clean = message;
  for (const k of [auth?.gemini?.key, auth?.groq?.key]) if (k) clean = clean.split(k).join("key");
  return clean.replace(/\s+/g, " ").trim().slice(0, 380);
}

// --- Gemini ------------------------------------------------------------------

function textFromGemini(data: unknown): string {
  if (!data || typeof data !== "object") return "";
  const root = data as {
    error?: { message?: string };
    promptFeedback?: { blockReason?: string };
    candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
  };
  if (root.error?.message) throw new Error(root.error.message);
  if (root.promptFeedback?.blockReason) throw new Error(`Blocked: ${root.promptFeedback.blockReason}`);
  return (root.candidates?.[0]?.content?.parts ?? [])
    .filter((p) => p && typeof p.text === "string" && !p.thought)
    .map((p) => p.text as string)
    .join("\n")
    .trim();
}

export async function geminiGenerate(
  key: string,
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
      headers: { "content-type": "application/json", "x-goog-api-key": key },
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
    const msg =
      data && typeof data === "object" && "error" in data
        ? String((data as { error?: { message?: string } }).error?.message ?? raw)
        : raw;
    throw new EngineError(msg || `Gemini returned ${res.status}`, res.status, "gemini");
  }
  const text = textFromGemini(data);
  if (!text) throw new EngineError("Gemini returned an empty reply.", 502, "gemini");
  return text;
}

// --- Groq (OpenAI-compatible) -------------------------------------------------

export async function groqGenerate(key: string, model: string, system: string, user: string, jsonMode: boolean): Promise<string> {
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      temperature: 0.7,
      max_completion_tokens: 8192,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
    }),
    signal: AbortSignal.timeout(45_000),
  });
  const raw = await res.text();
  let data: { error?: { message?: string }; choices?: { message?: { content?: string } }[] } | null = null;
  try {
    data = JSON.parse(raw);
  } catch {
    data = null;
  }
  if (!res.ok) throw new EngineError(data?.error?.message ?? (raw || `Groq returned ${res.status}`), res.status, "groq");
  const text = data?.choices?.[0]?.message?.content?.trim() ?? "";
  if (!text) throw new EngineError("Groq returned an empty reply.", 502, "groq");
  return text;
}

// --- The switch ---------------------------------------------------------------

const NAME: Record<EngineId, string> = { gemini: "Gemini", groq: "Groq" };

/** Try engines in order; on any failure move to the next one. */
export async function generate(
  auth: Auth,
  req: { system: string; user: string; json: boolean; research?: boolean; videoUrl?: string },
): Promise<GenResult> {
  const needsGemini = Boolean(req.research || req.videoUrl);
  const order = engineOrder(auth, needsGemini);
  if (order.length === 0) {
    throw new Error(
      needsGemini
        ? "This step watches a video or searches the web, which only Gemini can do. Add a Gemini key."
        : "Add a Gemini or Groq key on the Brief tab first.",
    );
  }
  const failures: string[] = [];
  for (let i = 0; i < order.length; i++) {
    const engine = order[i];
    try {
      const text =
        engine === "gemini"
          ? await geminiGenerate(auth.gemini!.key, auth.gemini!.model, req.system, req.user, req.json, Boolean(req.research), req.videoUrl)
          : await groqGenerate(auth.groq!.key, auth.groq!.model, req.system, req.user, req.json);
      const note =
        i > 0 ? `${NAME[order[0]]} ${isLimitMsg(failures[0]) ? "hit its limit" : "failed"}, switched to ${NAME[engine]}.` : undefined;
      return { text, engine, switched: i > 0, note };
    } catch (e) {
      failures.push(`${NAME[engine]}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  throw new Error(failures.join(" · "));
}

function isLimitMsg(m: string | undefined): boolean {
  return /quota|rate.?limit|resource.?exhausted|too many requests|429/i.test(m ?? "");
}
