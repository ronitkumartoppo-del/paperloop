import { test } from "node:test";
import assert from "node:assert/strict";
import { batchFor, cleanPackages, isLocked, jobSheet, lock, lockChecks, missing, moveTo, newPackage, scenesFromScript, totalSeconds, unlockToEdit, type VideoPackage } from "./package.ts";

const ready = (): VideoPackage => {
  let p = newPackage({ title: "Why your salary vanishes", productionDate: "2026-12-10" }, 0);
  p = { ...p, why: "Outlier 8x on two creators; 30 comments about running out of money by the 20th.", painPoints: ["Money gone by the 20th"], factsChecked: true, script: "Your salary is gone by the 20th. Here's why.\n\nEMIs eat it first. Then small spends.\n\nTrack one week and see.", finalHook: "Your salary is gone by the 20th.", template: "Kinetic typography" };
  p = (moveTo((moveTo(p, "approved") as { pkg: VideoPackage }).pkg, "script_ready") as { pkg: VideoPackage }).pkg;
  p.scenes = scenesFromScript(p.script).map((s) => ({ ...s, visual: "Big text on calendar", imagePrompt: "calendar with coins, no text" }));
  p.voiceText = p.script;
  return p;
};

test("script becomes timed scenes", () => {
  const sc = scenesFromScript("One two three four five. Six seven.\n\nEight nine ten.");
  assert.equal(sc.length, 2);
  assert.equal(sc[0].at, 0);
  assert.equal(sc[1].at, sc[0].dur);
  assert.ok(totalSeconds(sc) > 0);
});

test("a new package lists everything missing", () => {
  const p = newPackage({ title: "x" });
  assert.equal(missing(p).length, 8);
  const r = lock(p);
  assert.equal(r.ok, false);
});

test("lock only when complete, keeps a frozen version", () => {
  const p = ready();
  assert.deepEqual(missing(p), []);
  const r = lock(p, 50);
  assert.ok(r.ok);
  const locked = (r as { pkg: VideoPackage }).pkg;
  assert.equal(locked.status, "package_locked");
  assert.equal(locked.version, 1);
  assert.equal(locked.versions.length, 1);
  assert.ok(isLocked(locked));
  const edit = unlockToEdit(locked, 60);
  assert.equal(edit.status, "script_ready");
  assert.equal(edit.versions.length, 1, "locked copy kept");
  const again = lock({ ...edit, finalHook: "New hook" }, 70);
  assert.ok(again.ok);
  assert.equal((again as { pkg: VideoPackage }).pkg.version, 2);
});

test("too long a video can't be locked", () => {
  const p = ready();
  p.scenes = [{ at: 0, dur: 70, narration: "x", visual: "y", imagePrompt: "z" }];
  const c = lockChecks(p).find((x) => x.id === "exec")!;
  assert.equal(c.ok, false);
  assert.match(c.fix, /cut 11s/);
});

test("job steps: failed check goes back to one step, not the start", () => {
  let p = (lock(ready()) as { pkg: VideoPackage }).pkg;
  for (const s of ["assets_ready", "voice_ready", "rendering", "rendered", "qc_failed"] as const) p = (moveTo(p, s, s === "qc_failed" ? "Captions overlap at 12s" : undefined) as { pkg: VideoPackage }).pkg;
  assert.equal(p.problem, "Captions overlap at 12s");
  assert.equal(moveTo(p, "researched").ok, false);
  const back = moveTo(p, "rendering");
  assert.ok(back.ok);
  assert.equal(moveTo(ready(), "package_locked").ok, false, "only Lock can lock");
});

test("tomorrow's batch and the job sheet", () => {
  const a = (lock(ready()) as { pkg: VideoPackage }).pkg;
  const b = newPackage({ title: "half done", productionDate: "2026-12-10" });
  const batch = batchFor([a, b], "2026-12-10");
  assert.equal(batch.ready.length, 1);
  assert.equal(batch.notReady[0].missing.length, 8);
  const sheet = JSON.parse(jobSheet(a));
  assert.equal(sheet.kind, "paperloop.video-package");
  assert.equal(sheet.scenes.length, a.scenes.length);
});

test("saved packages are cleaned", () => {
  const [p] = cleanPackages([{ id: "p", title: "t", status: "package_locked", version: 0, template: "Made up", target: 500, scenes: [{ dur: 999, narration: 5 }] }]);
  assert.equal(p.status, "script_ready", "can't claim locked without a version");
  assert.equal(p.template, "");
  assert.equal(p.target, 59);
  assert.equal(p.scenes[0].dur, 60);
  assert.equal(p.hooks.length, 3);
});
