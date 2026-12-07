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
