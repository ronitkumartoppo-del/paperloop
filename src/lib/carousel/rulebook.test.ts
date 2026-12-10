import { test } from "node:test";
import assert from "node:assert/strict";
import { assetRules, channelById, isChannel, rulebookLines, writerRules } from "./rulebook.ts";

test("writer rules carry truth, story, persona and the channel card", () => {
  const r = writerRules("blackout");
  assert.match(r, /BLACKOUT GDP/);
  assert.match(r, /No source, no claim/);
  assert.match(r, /'but' or 'therefore'/);
  assert.match(r, /anti-hero/);
  assert.match(r, /never use that character's name/);
  assert.match(r, /Never at victims/);
  assert.match(r, /approximate/);
});

test("each channel has its own mood", () => {
  assert.match(writerRules("crazylegal"), /Quirky, bright/);
  assert.match(writerRules("blackout"), /dark ambient/);
  assert.doesNotMatch(writerRules("none"), /CHANNEL:/);
});

test("asset rules: laptop folder, no Drive, evidence only", () => {
  const a = assetRules("blackout", "BGDP-002");
  assert.match(a, /Paperloop\/YouTube\/BLACKOUT GDP\/BGDP-002/);
  assert.match(a, /Do NOT upload assets to Google Drive/);
  assert.match(a, /No filler stock clips/);
});

test("rules fed only when they fit the job", () => {
  assert.deepEqual(rulebookLines("none", ["pinterest"]), []);
  assert.equal(rulebookLines("none", ["ytScript"]).length, 1);
  assert.equal(rulebookLines("blackout", ["thread"]).length, 1);
  assert.equal(rulebookLines(undefined, ["breakdown"]).length, 0);
  assert.equal(isChannel("blackout"), true);
  assert.equal(isChannel("x"), false);
  assert.equal(channelById("x").id, "none");
});

test("motion and sound craft reach the writer", () => {
  const r = writerRules("none");
  assert.match(r, /eased moves/);
  assert.match(r, /-14 LUFS/);
  assert.match(r, /J\/L cuts/);
  assert.match(r, /never copy their edits/);
});

test("creator techniques reach the writer", () => {
  const r = writerRules("none");
  assert.match(r, /captions pop 90-105-100%/);
  assert.match(r, /45 degrees off-axis/);
  assert.match(r, /story first, ambience next, music last/);
});
