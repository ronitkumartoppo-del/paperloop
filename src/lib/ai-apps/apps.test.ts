import { test } from "node:test";
import assert from "node:assert/strict";
import {
  antigravityCard,
  chooseApp,
  cleanOutput,
  cleanRoutes,
  codexImagePrompt,
  commandFor,
  DEFAULT_APP_ROUTES,
  explainFailure,
  safeEnv,
  trendsPrompt,
} from "./apps.ts";
import { parseResearchAnswer } from "../files/handoff.ts";

test("routes: bad values fall back to the defaults", () => {
  const r = cleanRoutes({ trends: "gemini", write: "claude", research: 5 });
  assert.equal(r.trends, "gemini");
  assert.equal(r.write, DEFAULT_APP_ROUTES.write);
  assert.equal(r.research, DEFAULT_APP_ROUTES.research);
});

test("chooses the chosen app, else the installed one with most room", () => {
  const routes = { ...DEFAULT_APP_ROUTES, trends: "grok" as const };
  assert.equal(chooseApp("trends", routes, ["grok", "codex", "gemini"], {}, 25), "grok");
  // grok used up → the app with the most room left
  assert.equal(chooseApp("trends", routes, ["grok", "codex", "gemini"], { grok: 25, chatgpt: 3, gemini: 10 }, 25), "codex");
  // grok not installed
  assert.equal(chooseApp("trends", routes, ["gemini"], {}, 25), "gemini");
  assert.equal(chooseApp("trends", routes, [], {}, 25), null);
  assert.equal(chooseApp("trends", routes, ["grok", "gemini"], { grok: 25, gemini: 25 }, 25), null);
});

test("the question never goes on a shell command line", () => {
  const g = commandFor("grok");
  assert.equal(g.via, "arg"); // native binary, no shell: argument is safe
  const gShell = commandFor("grok", { shellOnly: true });
  assert.equal(gShell.via, "file");
  assert.ok(!gShell.args.join(" ").includes("{"), "fixed words only");
  const c = commandFor("codex");
  assert.equal(c.via, "stdin");
  assert.ok(c.args.includes("read-only"));
  assert.ok(commandFor("codex", { image: true }).args.includes("workspace-write"));
  const m = commandFor("gemini");
  assert.equal(m.via, "stdin");
  assert.ok(!m.args.includes("--yolo"), "Gemini may not run commands on its own");
});

test("cleans tool output and explains failures", () => {
  assert.equal(cleanOutput("\x1b[32mHello\x1b[0m\n<think>hmm</think>\nLoaded cached credentials.\nWorld\r\n"), "Hello\n\nWorld");
  assert.match(explainFailure("grok", 1, "Error: not authenticated", false), /isn't signed in/);
  assert.match(explainFailure("gemini", 1, "429 quota exceeded", false), /limit/);
  assert.match(explainFailure("codex", null, "", true), /took too long/);
  assert.match(explainFailure("codex", 2, "boom\nbad flag", false), /code 2.*bad flag/);
});

test("keys are not passed on, so the subscription is used", () => {
  const e = safeEnv({ PATH: "/bin", HOME: "/h", XAI_API_KEY: "x", OPENAI_API_KEY: "o", GEMINI_API_KEY: "g", PAPERLOOP_TELEGRAM_TOKEN: "t", LANG: "en", MISSING: undefined });
  assert.deepEqual(Object.keys(e).sort(), ["HOME", "LANG", "PATH"]);
});

test("image prompt, job card and trends prompt", () => {
  const p = codexImagePrompt("A calm desk", 1080, 1920, "pin-1");
  assert.match(p, /\$imagegen/);
  assert.match(p, /9:16/);
  assert.match(p, /pin-1\.png/);
  assert.match(p, /No text/);
  const card = antigravityCard({ title: "Pin", prompt: "A calm desk", width: 1000, height: 1500, fileBase: "pin-1" });
  assert.match(card, /Status: TODO/);
  assert.match(card, /done\/pin-1\.png/);
  assert.match(card, /Do not change or delete any other file/);
  const t = trendsPrompt("budget travel", []);
  assert.match(t, /TRENDS:[\s\S]*KEYWORDS:[\s\S]*QUESTIONS:/);
  // the answer format is the one Paperloop already reads
  const r = parseResearchAnswer("TRENDS:\n- Cheap flights to Vietnam (x.com)\nKEYWORDS:\n- budget trip vietnam\nQUESTIONS:\n- Is Vietnam cheap in 2026?");
  assert.equal(r.trends.length, 1);
  assert.equal(r.keywords[0], "budget trip vietnam");
  assert.equal(r.questions.length, 1);
});
