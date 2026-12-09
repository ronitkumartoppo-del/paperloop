import { test } from "node:test";
import assert from "node:assert/strict";
import { checkProposal, latestPerMessage, latestVersion, lineDiff, parseFeedback, parseRating, scoreboard, skillName, startingSkill } from "./improve.ts";
import { ballotPrompt, finalise, parseMarks, parsePick, parseRounds, roundLessons, tally, verdictLine, visibleTo, voteBoard, votersFor, type Round } from "./vote.ts";
import { MAX_ROUNDS, checkerApp, endLine, parseCheck, taskFrom, workPrompt, workerApp } from "./loop.ts";
import { parseCommand } from "./team.ts";

test("skill versions and starting skill", () => {
  assert.equal(latestVersion([skillName("writer", 1), skillName("writer", 3), skillName("seo", 9), "junk.md"], "writer"), 3);
  assert.equal(latestVersion([], "writer"), 0);
  assert.match(startingSkill("writer"), /^# Writer skill/);
});

test("ratings: parse, latest per message wins, scoreboard", () => {
  assert.deepEqual(parseRating("👎 too long"), { rating: "down", reason: "too long" });
  assert.deepEqual(parseRating("+1"), { rating: "up", reason: "" });
  assert.equal(parseRating("make it shorter"), null);
  assert.equal(parseRating("nobody asked"), null);
  const now = Date.now();
  const fb = parseFeedback([
    JSON.stringify({ at: now - 10, msgId: "a", table: "general", member: "writer", rating: "down", reason: "", excerpt: "x" }),
    JSON.stringify({ at: now, msgId: "a", table: "general", member: "writer", rating: "up", reason: "", excerpt: "x" }),
    JSON.stringify({ at: now, msgId: "b", table: "nope", member: "writer", rating: "up" }),
    "garbage",
  ].join("\n"));
  assert.equal(fb.length, 2);
  assert.equal(latestPerMessage(fb).length, 1);
  const row = scoreboard(fb, ["writer"], now)[0];
  assert.equal(row.weeks[row.weeks.length - 1].rate, 100);
});

test("proposal checks refuse bad edits", () => {
  const cur = "# Writer skill\n\n- be short\n";
  assert.equal(checkProposal({ change: "" }, "writer", cur, 1, 0).ok, false);
  assert.equal(checkProposal({ change: "x", skill: cur }, "writer", cur, 1, 0).ok, false);
  assert.equal(checkProposal({ change: "x", skill: "no title\n- be short\n- more" }, "writer", cur, 1, 0).ok, false);
  assert.equal(checkProposal({ change: "x", skill: cur + "x".repeat(5000) }, "writer", cur, 1, 0).ok, false);
  const ok = checkProposal({ change: "add numbers", why: "owner liked them", skill: cur + "- start hooks with a number\n" }, "writer", cur, 1, 5);
  assert.equal(ok.ok, true);
  assert.deepEqual(lineDiff(cur, cur + "- new\n"), { removed: [], added: ["- new"] });
});

const round = (o: Partial<Round> = {}): Round => ({
  id: "r1",
  at: 1,
  kind: "compete",
  topic: "t",
  task: "Write a hook",
  entries: [
    { label: "A", member: "writer", text: "hook A", by: "Grok" },
    { label: "B", member: "seo", text: "hook B", by: "Gemini Pro" },
    { label: "C", member: "researcher", text: "hook C", by: "Grok" },
  ],
  failed: [],
  ballots: [
    { voter: "writer", marks: [{ label: "B", score: 8, why: "" }, { label: "C", score: 5, why: "" }], pick: "B", why: "", by: "Grok" },
    { voter: "seo", marks: [{ label: "A", score: 7, why: "" }, { label: "C", score: 6, why: "" }], pick: "A", why: "", by: "Gemini" },
    { voter: "researcher", marks: [{ label: "A", score: 6, why: "" }, { label: "B", score: 9, why: "" }], pick: "B", why: "", by: "Grok" },
  ],
  status: "waiting",
  ...o,
});

test("voting: nobody scores their own entry; voters for single-member rounds exclude the subject", () => {
  const r = round();
  assert.deepEqual(visibleTo("writer", "compete", r.entries).map((e) => e.label), ["B", "C"]);
  assert.equal(visibleTo("writer", "apps", r.entries).length, 3);
  assert.ok(!votersFor("apps", ["critic"], "critic").includes("critic"));
  assert.equal(votersFor("skill", ["writer"], "writer").length, 4);
  assert.match(ballotPrompt("critic", "job", [{ label: "A", text: "x" }]), /BLIND/);
});

test("voting: marks parsing ignores unknown or duplicate labels, pick falls back to top score", () => {
  const p = parseMarks({ marks: [{ label: "a", score: 12, why: "w" }, { label: "A", score: 1 }, { label: "Z", score: 9 }, { label: "B", score: 4 }], pick: "Z" }, ["A", "B"]);
  assert.deepEqual(p?.marks.map((m) => [m.label, m.score]), [["A", 10], ["B", 4]]);
  assert.equal(p?.pick, "A");
  assert.equal(parseMarks({ marks: [] }, ["A"]), null);
  assert.equal(parseMarks("nonsense", ["A"]), null);
});

test("voting: tally, owner's final vote, lessons and board", () => {
  const r = round();
  const t = tally(r);
  assert.equal(t.teamPick, "B");
  assert.equal(t.rows.find((x) => x.label === "B")?.votes, 2);
  assert.equal(finalise(r, "Q", "", 2).ok, false);
  const f = finalise(r, "a", "shorter", 2);
  assert.ok(f.ok);
  if (!f.ok) return;
  assert.equal(f.round.owner?.pick, "A");
  assert.equal(finalise(f.round, "B", "", 3).ok, false, "can't vote twice");
  assert.match(verdictLine(f.round), /Writer wins.*team picked B.*overruled.*shorter/);
  const lessons = roundLessons(f.round);
  assert.ok(lessons.some((l) => l.member === "writer" && /Won/.test(l.text)));
  assert.ok(lessons.some((l) => l.member === "seo" && /Lost/.test(l.text)));
  const b = voteBoard([f.round]);
  assert.equal(b.find((x) => x.member === "writer")?.won, 1);
  assert.equal(b.find((x) => x.member === "seo")?.agreed, 1);
  assert.equal(b.find((x) => x.member === "writer")?.agreed, 0);
});

test("voting: rounds file keeps the latest copy and drops junk", () => {
  const r = round();
  const f = finalise(r, "B", "", 5);
  assert.ok(f.ok);
  const text = [JSON.stringify(r), "junk", JSON.stringify({ id: "x", kind: "bogus" }), JSON.stringify(f.ok ? f.round : r)].join("\n");
  const list = parseRounds(text);
  assert.equal(list.length, 1);
  assert.equal(list[0].status, "done");
  assert.equal(list[0].ballots.length, 3);
});

test("voting: owner's pick from words", () => {
  assert.deepEqual(parsePick("b because it names the price", ["A", "B"]), { pick: "B", reason: "it names the price" });
  assert.deepEqual(parsePick("A", ["A"]), { pick: "A", reason: "" });
  assert.equal(parsePick("C nice", ["A", "B"]), null);
  assert.equal(parsePick("about this", ["A", "B"]), null);
});

test("task loop: start words, prompts, check parsing, app choice", () => {
  assert.equal(taskFrom("task: write 5 hooks"), "write 5 hooks");
  assert.equal(taskFrom("/task write"), "write");
  assert.equal(taskFrom("tasks are boring"), null);
  assert.equal(taskFrom("task:"), null);
  const first = workPrompt("writer", "job", "", "", []);
  assert.doesNotMatch(first, /LAST ATTEMPT/);
  const second = workPrompt("writer", "job", "", "", [{ round: 1, output: "v1", by: "Grok", pass: false, score: 5, problems: ["too long"], feedback: "cut it" }]);
  assert.match(second, /too long/);
  assert.match(second, /cut it/);
  assert.equal(parseCheck(null).pass, false);
  assert.equal(parseCheck({ pass: true, score: 6 }).pass, false, "pass needs 8+");
  assert.equal(parseCheck({ pass: true, score: 9 }).pass, true);
  assert.equal(workerApp("grok", 2, 1, ["grok", "codex"]), "grok");
  assert.equal(workerApp("grok", MAX_ROUNDS, 2, ["grok", "codex"]), "codex");
  assert.equal(checkerApp("grok", "grok", ["grok", "gemini"]), "gemini");
  assert.equal(checkerApp("grok", "codex", ["grok", "codex"]), "codex");
  assert.equal(checkerApp("grok", "codex", ["grok"]), "grok");
  assert.match(endLine([{ round: 2, output: "", by: "", pass: true, score: 9, problems: [], feedback: "" }]), /Done in 2 rounds/);
  assert.match(endLine([{ round: 3, output: "", by: "", pass: false, score: 5, problems: [], feedback: "" }]), /Your call/);
});

test("phone commands for votes, tasks and skills", () => {
  assert.deepEqual(parseCommand("/vote hooks for air fryer"), { kind: "vote", mode: "compete", member: null, topic: "hooks for air fryer" });
  assert.deepEqual(parseCommand("/vote apps writer hook"), { kind: "vote", mode: "apps", member: "writer", topic: "hook" });
  assert.deepEqual(parseCommand("/pick B short"), { kind: "pick", text: "B short" });
  assert.deepEqual(parseCommand("/task write 3 hooks"), { kind: "say", text: "task: write 3 hooks" });
  assert.deepEqual(parseCommand("/no writer too salesy"), { kind: "no", member: "writer", reason: "too salesy" });
});
