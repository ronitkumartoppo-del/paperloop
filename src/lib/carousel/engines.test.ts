import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { engineOrder, generate, isLimit, parseAuth, scrubKeys, EngineError } from "./engines.ts";

const G = "AIzaFAKEgeminiKEY123";
const Q = "gsk_FAKEgroqKEY456789";
const real = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = real;
});

type Plan = { gemini: number | "ok"; groq: number | "ok" };
function fake(plan: Plan) {
  const calls: string[] = [];
  globalThis.fetch = (async (url: string | URL) => {
    const u = String(url);
    const who = u.includes("generativelanguage") ? "gemini" : u.includes("groq.com") ? "groq" : "other";
    calls.push(who);
    const outcome = plan[who as keyof Plan];
    if (outcome !== "ok") {
      return new Response(JSON.stringify({ error: { message: outcome === 429 ? "Resource has been exhausted (e.g. check quota)." : "Server error" } }), { status: outcome as number });
    }
    const body = who === "gemini"
      ? { candidates: [{ content: { parts: [{ text: '{"from":"gemini"}' }] } }] }
      : { choices: [{ message: { content: '{"from":"groq"}' } }] };
    return new Response(JSON.stringify(body), { status: 200 });
  }) as typeof fetch;
  return calls;
}

const req = { system: "s", user: "u", json: true };

test("needs at least one key; reads both", () => {
  assert.throws(() => parseAuth({}), /Gemini or Groq key/);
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
