// The AI engines Paperloop can write with, and the rule for switching between them.
// Gemini: everything text, plus watching YouTube. The only engine for video jobs.
// Groq:   fast text (posts, threads, captions, short scripts, keywords) + live web search on gpt-oss models.
// NIM:    NVIDIA's hosted models: long text, and images (FLUX).
// Each JOB (role) has its own engine; the others back it up.

export type EngineId = "gemini" | "groq" | "nim";
export type Prefer = EngineId;
export type Role = "write" | "longWrite" | "keywords" | "understand";

export const ROLES: { id: Role; label: string; note: string }[] = [
  { id: "write", label: "Posts & captions", note: "carousel, pins, X, Reddit, short scripts" },
  { id: "longWrite", label: "Long writing", note: "blog posts, YouTube scripts" },
  { id: "keywords", label: "Keyword sharpening", note: "one call per topic" },
  { id: "understand", label: "Reading & planning", note: "plans; videos always use Gemini" },
];

export const DEFAULT_ROLES: Record<Role, EngineId> = { write: "groq", longWrite: "nim", keywords: "groq", understand: "gemini" };

export type Auth = {
  gemini: { key: string; model: string } | null;
  groq: { key: string; model: string } | null;
  nim: { key: string; model: string } | null;
  prefer: Prefer;
  roles: Record<Role, EngineId>;
};

export type GenResult = { text: string; engine: EngineId; switched: boolean; note?: string };

export const NIM_MODELS = [
  { id: "meta/llama-3.3-70b-instruct", label: "Llama 3.3 70B" },
  { id: "nvidia/llama-3.3-nemotron-super-49b-v1", label: "Nemotron Super 49B" },
  { id: "qwen/qwen2.5-coder-32b-instruct", label: "Qwen 2.5 Coder 32B" },
] as const;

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

export function pickNimModel(raw: unknown): string {
  const m = typeof raw === "string" ? raw.trim() : "";
  return /^[a-z0-9][a-z0-9._/-]{2,90}$/i.test(m) ? m : NIM_MODELS[0].id;
}

const ENGINE_IDS: EngineId[] = ["gemini", "groq", "nim"];
const asEngine = (v: unknown, d: EngineId): EngineId => (ENGINE_IDS.includes(v as EngineId) ? (v as EngineId) : d);

export function cleanRoles(raw: unknown): Record<Role, EngineId> {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    write: asEngine(o.write, DEFAULT_ROLES.write),
    longWrite: asEngine(o.longWrite, DEFAULT_ROLES.longWrite),
    keywords: asEngine(o.keywords, DEFAULT_ROLES.keywords),
    understand: asEngine(o.understand, DEFAULT_ROLES.understand),
  };
}

/** Read the keys a request carries. At least one engine must be present. */
export function parseAuth(o: Record<string, unknown>): Auth {
  const gk = keyOf(o.apiKey);
  const qk = keyOf(o.groqKey);
  const nk = keyOf(o.nimKey);
  if (!gk && !qk && !nk) throw new Error("Add a Gemini, Groq or NVIDIA key on the Brief tab first.");
  return {
    gemini: gk ? { key: gk, model: pickGeminiModel(o.model) } : null,
    groq: qk ? { key: qk, model: pickGroqModel(o.groqModel) } : null,
    nim: nk ? { key: nk, model: pickNimModel(o.nimModel) } : null,
    prefer: asEngine(o.prefer, "gemini"),
    roles: cleanRoles(o.roles),
  };
}

/** Which engines to try, in order: the job's own engine first, then the others. Video/search: Gemini only. */
export function engineOrder(auth: Auth, needsGemini: boolean, role?: Role): EngineId[] {
  if (needsGemini) return auth.gemini ? ["gemini"] : [];
  const first = role ? auth.roles[role] : auth.prefer;
  const backups: EngineId[] = first === "nim" ? ["groq", "gemini"] : first === "groq" ? ["gemini", "nim"] : ["groq", "nim"];
  return [first, ...backups].filter((e, i, a) => auth[e] !== null && a.indexOf(e) === i);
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
  image?: { mime: string; data: string },
): Promise<string> {
  const parts: Record<string, unknown>[] = videoUrl ? [{ fileData: { fileUri: videoUrl } }] : [];
  if (image) parts.push({ inlineData: { mimeType: image.mime, data: image.data } });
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
  return openAiCompatible("groq", "https://api.groq.com/openai/v1/chat/completions", key, model, system, user, jsonMode);
}

export async function nimGenerate(key: string, model: string, system: string, user: string, jsonMode: boolean): Promise<string> {
  return openAiCompatible("nim", "https://integrate.api.nvidia.com/v1/chat/completions", key, model, system, user, jsonMode);
}

async function openAiCompatible(
  engine: "groq" | "nim",
  url: string,
  key: string,
  model: string,
  system: string,
  user: string,
  jsonMode: boolean,
): Promise<string> {
  const res = await fetch(url, {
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
  if (!res.ok) throw new EngineError(data?.error?.message ?? (raw || `${NAME[engine]} returned ${res.status}`), res.status, engine);
  const text = (data?.choices?.[0]?.message?.content ?? "").replace(/<think>[\s\S]*?<\/think>/g, "").trim();
  if (!text) throw new EngineError(`${NAME[engine]} returned an empty reply.`, 502, engine);
  return text;
}

// --- The switch ---------------------------------------------------------------

export const NAME: Record<EngineId, string> = { gemini: "Gemini", groq: "Groq", nim: "NVIDIA" };

/** Try engines in order; on any failure move to the next one. */
export async function generate(
  auth: Auth,
  req: { system: string; user: string; json: boolean; research?: boolean; videoUrl?: string; role?: Role; /** Picture for Gemini only; other engines get the text alone. */ image?: { mime: string; data: string } },
): Promise<GenResult> {
  const needsGemini = Boolean(req.research || req.videoUrl);
  const order = engineOrder(auth, needsGemini, req.role);
  if (order.length === 0) {
    throw new Error(
      needsGemini
        ? "This step watches a video or searches the web, which only Gemini can do. Add a Gemini key."
        : "Add a Gemini, Groq or NVIDIA key on the Brief tab first.",
    );
  }
  const failures: string[] = [];
  for (let i = 0; i < order.length; i++) {
    const engine = order[i];
    try {
      const text =
        engine === "gemini"
          ? await geminiGenerate(auth.gemini!.key, auth.gemini!.model, req.system, req.user, req.json, Boolean(req.research), req.videoUrl, req.image)
          : engine === "groq"
            ? await groqGenerate(auth.groq!.key, auth.groq!.model, req.system, req.user, req.json)
            : await nimGenerate(auth.nim!.key, auth.nim!.model, req.system, req.user, req.json);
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

// --- Images (NVIDIA NIM, FLUX.1-schnell) ---------------------------------------

/** FLUX on NIM wants sides that are multiples of 64 within a range; pick the closest shape to the target ratio. */
export function fluxSize(width: number, height: number): { width: number; height: number } {
  const sides = [768, 832, 896, 960, 1024, 1088, 1152, 1216, 1280, 1344];
  const want = width / height;
  let best = { width: 1024, height: 1024, err: Infinity };
  for (const w of sides) for (const h of sides) {
    const err = Math.abs(w / h - want) + (w * h > 1344 * 768 ? 0.0001 : 0); // prefer under ~1MP
    if (err < best.err - 1e-9) best = { width: w, height: h, err };
  }
  return { width: best.width, height: best.height };
}

/** Make one image from a text prompt. Returns a base64 data URL (no text is drawn by the model; Paperloop overlays it). */
export async function nimImage(key: string, prompt: string, width: number, height: number, seed = 0): Promise<string> {
  const size = fluxSize(width, height);
  const res = await fetch("https://ai.api.nvidia.com/v1/genai/black-forest-labs/flux.1-schnell", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({ prompt: prompt.slice(0, 2000), width: size.width, height: size.height, steps: 4, seed }),
    signal: AbortSignal.timeout(90_000),
  });
  const raw = await res.text();
  let data: { artifacts?: { base64?: string; finishReason?: string }[]; detail?: string; title?: string } | null = null;
  try {
    data = JSON.parse(raw);
  } catch {
    data = null;
  }
  if (!res.ok) throw new EngineError(data?.detail ?? data?.title ?? (raw.slice(0, 200) || `NVIDIA returned ${res.status}`), res.status, "nim");
  const art = data?.artifacts?.[0];
  if (art?.finishReason && /filter|content/i.test(art.finishReason)) throw new EngineError("NVIDIA's safety filter blocked this image. Change the prompt.", 400, "nim");
  if (!art?.base64) throw new EngineError("NVIDIA returned no image.", 502, "nim");
  return `data:image/jpeg;base64,${art.base64}`;
}

// --- Live web search (Groq gpt-oss browser search) -----------------------------

/** Ask Groq's gpt-oss model to search the web. Used when the free news index finds nothing. */
export async function groqWebSearch(key: string, query: string): Promise<{ text: string; sources: { title: string; url: string }[] }> {
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: "openai/gpt-oss-120b",
      temperature: 0.3,
      max_completion_tokens: 4096,
      tools: [{ type: "browser_search" }],
      messages: [
        {
          role: "system",
          content:
            "Search the web for recent, reliable coverage. Report only what sources say, name each outlet, mark anything unconfirmed. End with a list of the source URLs, one per line, starting with 'SOURCE: '.",
        },
        { role: "user", content: `Latest coverage and key facts about: ${query}` },
      ],
    }),
    signal: AbortSignal.timeout(60_000),
  });
  const raw = await res.text();
  let data: { error?: { message?: string }; choices?: { message?: { content?: string } }[] } | null = null;
  try {
    data = JSON.parse(raw);
  } catch {
    data = null;
  }
  if (!res.ok) throw new EngineError(data?.error?.message ?? `Groq search returned ${res.status}`, res.status, "groq");
  const text = (data?.choices?.[0]?.message?.content ?? "").trim();
  if (!text) throw new EngineError("Groq search returned nothing.", 502, "groq");
  return { text: text.replace(/^SOURCE: .*$/gm, "").trim(), sources: parseSources(text) };
}

export function parseSources(text: string): { title: string; url: string }[] {
  const urls = [...new Set((text.match(/https?:\/\/[^\s)\]>"']+/g) ?? []).map((u) => u.replace(/[.,;]+$/, "")))];
  return urls.slice(0, 8).map((url) => {
    let title = url;
    try {
      title = new URL(url).hostname.replace(/^www\./, "");
    } catch {
      /* keep url */
    }
    return { title, url };
  });
}
