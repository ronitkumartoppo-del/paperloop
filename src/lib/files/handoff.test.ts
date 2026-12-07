import { test } from "node:test";
import assert from "node:assert/strict";
import { handoffPrompt, pickNewest } from "./handoff.ts";

test("prompt asks for the right shape and no text", () => {
  const p = handoffPrompt("A cozy kitchen", 1000, 1500);
  assert.match(p, /Aspect ratio 2:3, portrait/);
  assert.match(p, /no text/);
  assert.match(handoffPrompt("x", 1080, 1080), /1:1, square/);
});

test("picks newest finished image after the start time", () => {
  const f = [
    { name: "old.png", mtimeMs: 50, size: 10 },
    { name: "new.png", mtimeMs: 200, size: 10 },
    { name: "newer.jpg.crdownload", mtimeMs: 300, size: 10 },
    { name: "notes.pdf", mtimeMs: 400, size: 10 },
    { name: "mid.webp", mtimeMs: 150, size: 10 },
  ];
  assert.equal(pickNewest(f, 100)?.name, "new.png");
  assert.equal(pickNewest(f, 250), null);
});

import { bump, parseResearchAnswer, researchPrompt, roomiest, useToday } from "./handoff.ts";

test("daily counter resets each day and spreads work", () => {
  const d1 = new Date(2026, 11, 7, 10);
  let u = bump(undefined, "chatgpt", d1);
  u = bump(u, "chatgpt", d1);
  u = bump(u, "grok", d1);
  assert.equal(u.chatgpt, 2);
  assert.equal(roomiest(u, 25, d1), "gemini");
  assert.equal(useToday(u, new Date(2026, 11, 8, 9)).chatgpt, 0);
  const full = { day: u.day, chatgpt: 25, grok: 25, gemini: 25 };
  assert.equal(roomiest(full, 25, d1), null);
});

test("reads a pasted research answer", () => {
  assert.match(researchPrompt("oven 2026", ["Pinterest"]), /KEYWORDS:[\s\S]*QUESTIONS:/);
  const r = parseResearchAnswer(`**KEYWORDS:**\n- best oven 2026\n2. "convection vs air fryer"\n- is a steam oven worth it?\n\nQUESTIONS:\n* Why does my oven heat unevenly?\nTRENDS:\n- Steam ovens getting cheaper (theverge.com)\n- x`);
  assert.deepEqual(r.keywords, ["best oven 2026", "convection vs air fryer"]);
  assert.deepEqual(r.questions, ["is a steam oven worth it?", "Why does my oven heat unevenly?"]);
  assert.equal(r.trends.length, 1);
});
