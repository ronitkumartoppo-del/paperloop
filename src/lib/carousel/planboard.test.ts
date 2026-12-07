import { test } from "node:test";
import assert from "node:assert/strict";
import { somedaySpot, cleanLinks, cleanPlans, linkedGroup, matchMoment, mondayOnOrAfter, stampText, suggestAll, suggestStart, toggleLink, type PlanNote } from "./planboard.ts";

const now = new Date("2026-12-07T10:00:00Z"); // a Monday
const note = (id: string, text: string, extra: Partial<PlanNote> = {}): PlanNote => ({ id, text, color: "yellow", x: 0, y: 0, rot: 0, createdAt: 1, ...extra });

test("seasonal ideas start 45 days before the moment", () => {
  assert.equal(matchMoment("Valentine gift guide for bakers"), "Valentine's Day");
  const s = suggestStart(note("a", "Valentine's dinner recipes pin series"), [], [], [], now);
  assert.equal(s.date, "2027-01-04"); // Feb 14 2027 - 45 days = Dec 31 2026 → next Monday
  assert.match(s.why, /45 days/);
});

test("late seasonal idea says start now", () => {
  const s = suggestStart(note("a", "Christmas cookie printable"), [], [], [], now);
  assert.equal(s.date, "2026-12-14");
  assert.match(s.why, /start now/);
});

test("ideas joined by string go in the same week", () => {
  const a = note("a", "Oven pin", { start: "2027-02-01" });
  const b = note("b", "Meal planner product");
  const c = note("c", "Air fryer carousel");
  const links = [{ a: "a", b: "c" }, { a: "c", b: "b" }];
  assert.deepEqual([...linkedGroup("b", links)].sort(), ["a", "b", "c"]);
  const s = suggestStart(b, [a, b, c], links, [], now);
  assert.equal(s.date, "2027-02-01");
  assert.match(s.why, /Oven pin/);
});

test("plain ideas go to the quietest week and spread out", () => {
  const work = [{ date: "2026-12-14" }, { date: "2026-12-15" }];
  const out = suggestAll([note("a", "Blog about knives"), note("b", "Spice rack video"), note("c", "Pantry checklist")], [], work, now);
  const dates = out.map((n) => n.suggest!.date);
  assert.ok(!dates.includes("2026-12-14"), "busy week skipped");
  assert.equal(new Set(dates).size, 3, "spread over different weeks");
});

test("new notes never land on another note", () => {
  const first = somedaySpot([]);
  const second = somedaySpot([first]);
  assert.notDeepEqual([first.x, first.y], [second.x, second.y]);
  const third = somedaySpot([second]);
  assert.deepEqual([third.x, third.y], [first.x, first.y], "a freed spot is reused");
});

test("helpers", () => {
  assert.equal(mondayOnOrAfter(new Date("2026-12-09T00:00:00Z")).toISOString().slice(0, 10), "2026-12-14");
  assert.equal(stampText("2027-01-05"), "START 5 JAN");
  assert.deepEqual(toggleLink(toggleLink([], "a", "b"), "b", "a"), []);
  const p = cleanPlans([{ id: "x", text: "hi", x: 99999, y: -5, color: "neon", start: "bad" }]);
  assert.equal(p[0].color, "yellow");
  assert.equal(p[0].start, undefined);
  assert.ok(p[0].x <= 1600 && p[0].y === 0);
  assert.equal(cleanLinks([{ a: "x", b: "gone" }], p).length, 0);
});
