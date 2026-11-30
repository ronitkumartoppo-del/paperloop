import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { engineOrder, fluxSize, generate, isLimit, parseAuth, parseSources, scrubKeys, EngineError, DEFAULT_ROLES } from "./engines.ts";
import { aiImagePrompt, buildBriefs } from "./brief.ts";
import { pickForPlatform, expandKeywords } from "./keywords.ts";
import { planFromOptions } from "./brain.ts";
import { DEFAULT_OPTIONS } from "./types.ts";

const G = "AIzaFAKEgeminiKEY123";
const Q = "gsk_FAKEgroqKEY456789";
const real = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = real;
});

type Plan = { gemini: number | "ok"; groq: number | "ok"; nim?: number | "ok" };
function fake(plan: Plan) {
  const calls: string[] = [];
  globalThis.fetch = (async (url: string | URL) => {
    const u = String(url);
    const who = u.includes("generativelanguage") ? "gemini" : u.includes("groq.com") ? "groq" : u.includes("nvidia.com") ? "nim" : "other";
    calls.push(who);
    const outcome = plan[who as keyof Plan];
    if (outcome !== "ok") {
      return new Response(JSON.stringify({ error: { message: outcome === 429 ? "Resource has been exhausted (e.g. check quota)." : "Server error" } }), { status: outcome as number });
    }
    const body = who === "gemini"
      ? { candidates: [{ content: { parts: [{ text: '{"from":"gemini"}' }] } }] }
      : { choices: [{ message: { content: `<think>hmm</think>{"from":"${who}"}` } }] };
    return new Response(JSON.stringify(body), { status: 200 });
  }) as typeof fetch;
  return calls;
}

const req = { system: "s", user: "u", json: true };

test("needs at least one key; reads both", () => {
  assert.throws(() => parseAuth({}), /Gemini, Groq or NVIDIA key/);
  const a = parseAuth({ apiKey: G, groqKey: Q, prefer: "groq", model: "gemini-2.5-flash", groqModel: "bad model!" });
  assert.equal(a.gemini?.model, "gemini-2.5-flash");
  assert.equal(a.groq?.model, "llama-3.3-70b-versatile", "bad model name falls back");
  assert.equal(a.prefer, "groq");
});

test("order: preferred first, video/search only on Gemini", () => {
  const both = parseAuth({ apiKey: G, groqKey: Q });
  assert.deepEqual(engineOrder(both, false), ["gemini", "groq"]);
  assert.deepEqual(engineOrder({ ...both, prefer: "groq" }, false), ["groq", "gemini"]);
  assert.deepEqual(engineOrder(both, true), ["gemini"]);
  assert.deepEqual(engineOrder(parseAuth({ groqKey: Q }), true), []);
});

test("Gemini hits its limit → Groq takes over and says so", async () => {
  const calls = fake({ gemini: 429, groq: "ok" });
  const out = await generate(parseAuth({ apiKey: G, groqKey: Q }), req);
  assert.equal(out.engine, "groq");
  assert.equal(out.switched, true);
  assert.match(out.note ?? "", /Gemini hit its limit, switched to Groq/);
  assert.deepEqual(calls, ["gemini", "groq"]);
});

test("no switch when the first engine works", async () => {
  const calls = fake({ gemini: "ok", groq: "ok" });
  const out = await generate(parseAuth({ apiKey: G, groqKey: Q, prefer: "groq" }), req);
  assert.equal(out.engine, "groq");
  assert.equal(out.switched, false);
  assert.deepEqual(calls, ["groq"]);
});

test("video jobs never go to Groq", async () => {
  fake({ gemini: 429, groq: "ok" });
  await assert.rejects(generate(parseAuth({ apiKey: G, groqKey: Q }), { ...req, videoUrl: "https://youtu.be/x" }), /Gemini:.*exhausted/);
  await assert.rejects(generate(parseAuth({ groqKey: Q }), { ...req, videoUrl: "https://youtu.be/x" }), /only Gemini can do/);
});

test("both fail → one clear message, keys hidden", async () => {
  fake({ gemini: 500, groq: 429 });
  const auth = parseAuth({ apiKey: G, groqKey: Q });
  const err = await generate(auth, req).then(() => null, (e: Error) => e);
  assert.match(err!.message, /Gemini: Server error · Groq: .*exhausted/);
  assert.equal(scrubKeys(`bad key ${G} and ${Q}`, auth), "bad key key and key");
  assert.equal(isLimit(new EngineError("x", 429, "groq")), true);
});

const N = "nvapi-FAKEnimKEY0001";

test("each job goes to its own engine first, then the backups", () => {
  const all = parseAuth({ apiKey: G, groqKey: Q, nimKey: N });
  assert.deepEqual(DEFAULT_ROLES, { write: "groq", longWrite: "nim", keywords: "groq", understand: "gemini" });
  assert.deepEqual(engineOrder(all, false, "write"), ["groq", "gemini", "nim"]);
  assert.deepEqual(engineOrder(all, false, "longWrite"), ["nim", "groq", "gemini"]);
  assert.deepEqual(engineOrder(all, false, "understand"), ["gemini", "groq", "nim"]);
  assert.deepEqual(engineOrder(all, true, "write"), ["gemini"], "video stays on Gemini");
  const custom = parseAuth({ apiKey: G, groqKey: Q, nimKey: N, roles: { write: "nim", longWrite: "bogus" } });
  assert.equal(custom.roles.write, "nim");
  assert.equal(custom.roles.longWrite, "nim", "unknown engine falls back to default");
  assert.deepEqual(engineOrder(parseAuth({ nimKey: N }), false, "write"), ["nim"], "one key alone still works");
});

test("long writing goes to NVIDIA; if NVIDIA is at its limit, Groq takes over (and thinking tags are removed)", async () => {
  const calls = fake({ gemini: "ok", groq: "ok", nim: 429 });
  const out = await generate(parseAuth({ apiKey: G, groqKey: Q, nimKey: N }), { ...req, role: "longWrite" });
  assert.equal(out.engine, "groq");
  assert.match(out.note ?? "", /NVIDIA hit its limit, switched to Groq/);
  assert.equal(out.text, '{"from":"groq"}');
  assert.deepEqual(calls, ["nim", "groq"]);
});

test("FLUX sizes keep the platform shape", () => {
  const pin = fluxSize(1000, 1500);
  assert.ok(Math.abs(pin.width / pin.height - 2 / 3) < 0.01, JSON.stringify(pin));
  const yt = fluxSize(1280, 720);
  assert.ok(Math.abs(yt.width / yt.height - 16 / 9) < 0.1, JSON.stringify(yt));
  for (const s of [pin, yt, fluxSize(1080, 1350), fluxSize(1080, 1920)]) assert.ok(s.width % 64 === 0 && s.height % 64 === 0);
});

test("web search sources are read from the answer", () => {
  const s = parseSources("Ovens got smarter (Reuters).\nSOURCE: https://www.reuters.com/x.\nSOURCE: https://bbc.co.uk/y\nSOURCE: https://www.reuters.com/x");
  assert.deepEqual(s.map((x) => x.title), ["reuters.com", "bbc.co.uk"]);
});

test("AI image prompts ask for no text (Paperloop draws the headline)", () => {
  const plan = planFromOptions("oven 2026", { ...DEFAULT_OPTIONS, outputs: ["pinterest"] });
  const c = expandKeywords("oven 2026");
  const [b] = buildBriefs(plan, (p, v) => pickForPlatform(c, p, v), 1);
  const p = aiImagePrompt(b.image!);
  assert.match(p, /no text, letters/i);
  assert.ok(!p.includes(b.image!.text_on_image[0]), "headline text is not sent to the image model");
  assert.match(p, /2:3/);
});
