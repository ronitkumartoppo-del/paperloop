import { test } from "node:test";
import assert from "node:assert/strict";
import { applyEdit, homeNumbers, packagesFields, parseRequest, planFrom, previewLines, stepsFor } from "./studio.ts";
import { DEFAULT_APP_ROUTES } from "../ai-apps/apps.ts";
import { newPackage } from "./package.ts";

test("understands a plain request", () => {
  const r = parseRequest("Make 3 Shorts on why salary disappears. Hindi voice. Use Grok for trends.");
  assert.equal(r.count, 3);
  assert.deepEqual(r.platforms, ["shorts"]);
  assert.equal(r.language, "Hindi");
  assert.equal(r.use.trends, "grok");
  assert.match(r.topic, /salary disappears/i);
  const r2 = parseRequest("two reels and pins about budget travel in Vietnam, 30 seconds, images with Antigravity, meme sound");
  assert.equal(r2.count, 2);
  assert.deepEqual(r2.platforms, ["reels", "pinterest"]);
  assert.equal(r2.seconds, 30);
  assert.equal(r2.use.images, "antigravity");
  assert.ok(r2.memeSound);
  assert.equal(parseRequest("gold vs SIP").count, 1);
  assert.equal(parseRequest("3 shorts about money mistakes in your 20s").seconds, null, "20s is an age, not a length");
  assert.equal(parseRequest("a 45-second short about tea").seconds, 45);
});

test("plan follows who-does-what and the request", () => {
  const p = planFrom(parseRequest("3 shorts about salary, use Gemini for the script, meme sound"), DEFAULT_APP_ROUTES);
  assert.equal(p.steps.find((s) => s.id === "script")?.who, "gemini");
  assert.equal(p.steps.find((s) => s.id === "trends")?.who, DEFAULT_APP_ROUTES.trends);
  const i = p.steps.findIndex((s) => s.id === "meme");
  assert.equal(p.steps[i - 1].id, "voice");
  assert.ok(p.steps.filter((s) => s.approve).length >= 3, "stops for the owner's OK");
});

test("follow-up messages edit the plan", () => {
  let p = planFrom(parseRequest("a short about rent vs buy"), DEFAULT_APP_ROUTES);
  let r = applyEdit(p, "Add a meme sound after the hook.");
  assert.ok(r.plan.steps.some((s) => s.id === "meme" && s.added));
  r = applyEdit(r.plan, "use ChatGPT for images");
  assert.equal(r.plan.steps.find((s) => s.id === "images")?.who, "codex");
  r = applyEdit(r.plan, "make it 5, in Hindi");
  assert.equal(r.plan.count, 5);
  assert.equal(r.plan.language, "Hindi");
  assert.match(r.plan.title, /^5 videos: /);
  r = applyEdit(r.plan, "skip trends");
  assert.ok(!r.plan.steps.some((s) => s.id === "trends"));
  assert.match(applyEdit(r.plan, "skip the script").reply, /can't be skipped/);
  assert.match(applyEdit(r.plan, "hello").reply, /didn't catch/);
  p = r.plan;
  const f = packagesFields(p);
  assert.equal(f.length, 5);
  assert.match(f[1].title, /2 of 5/);
  assert.match(f[0].pronunciation, /Hindi/);
  assert.match(f[0].sfx, /Meme/);
});

test("a package becomes 9 simple steps", () => {
  const p = newPackage({ title: "Salary disappears" });
  let rows = stepsFor(p);
  assert.equal(rows.length, 9);
  assert.equal(rows.find((r) => r.id === "research")?.state, "now");
  assert.equal(rows.filter((r) => r.state === "now").length, 1);
  const q = { ...p, why: "Comments ask this", script: "Your salary vanishes. Here's why.\n\nRent and EMI first.", factsChecked: false };
  rows = stepsFor(q);
  assert.equal(rows.find((r) => r.id === "facts")?.state, "you");
  assert.deepEqual(previewLines(p), ["Salary disappears"]);
  const n = homeNumbers([q, { ...p, status: "qc_passed" as const }], p.productionDate!);
  assert.equal(n.batchTotal, 2);
  assert.equal(n.readyToPost, 1);
  assert.ok(n.needsYou >= 1);
});
