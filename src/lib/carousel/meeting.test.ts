import { test } from "node:test";
import assert from "node:assert/strict";
import { EMPTY_NOTES, handoffMarkdown, isGo, mergeNotes, notesMarkdown, parseCritic, parseTeam, teamPrompt, trimWords } from "./meeting.ts";

test("messages are short and only from real members", () => {
  const r = parseTeam({
    messages: [
      { who: "Strategist", text: "word ".repeat(40) },
      { who: "ceo", text: "I should not appear" },
      { who: "critic", text: "" },
      { who: "buyer", text: "Would pay $7 if it prints on A5." },
    ],
    sample: { kind: "weird", title: "Page 1", content: "Monday | Tuesday" },
    notes: { decided: ["A5 size"] },
  });
  assert.equal(r.messages.length, 2);
  assert.equal(r.messages[0].who, "strategist");
  assert.ok(r.messages[0].text.split(" ").length <= 26);
  assert.equal(r.sample?.kind, "text");
  assert.equal(trimWords("a b c", 2), "a b…");
});

test("notes: full lists replace, decided items leave 'open'", () => {
  const n = mergeNotes({ ...EMPTY_NOTES, open: ["A4 or A5?"], todo: ["cover"] }, { decided: ["A4 or A5?"], instructions: ["no prices"] });
  assert.deepEqual(n.open, []);
  assert.deepEqual(n.todo, ["cover"]);
  assert.deepEqual(n.instructions, ["no prices"]);
  assert.deepEqual(mergeNotes(n, { todo: [] }).todo, []);
});

test("go detection is plain words only", () => {
  for (const g of ["go", "Go!", "build it", "lets build", "ok go"]) assert.ok(isGo(g), g);
  for (const g of ["go with A5 instead", "don't go yet", "make it A5"]) assert.ok(!isGo(g), g);
});

test("critic verdict defaults to fix and prompts mention makers + handoff", () => {
  assert.equal(parseCritic({ verdict: "maybe", text: "Margins thin" }).verdict, "fix");
  const p = teamPrompt({ name: "Oven planner", type: "Printable", notes: "" }, [], EMPTY_NOTES, { go: true });
  assert.match(p.system, /handoff/);
  assert.match(p.system, /pdf: .*not ready yet/);
  assert.match(p.system, /OWNER said go/);
});

test("markdown files carry notes, samples and the spec", () => {
  const info = { name: "Oven planner", type: "Printable", notes: "" };
  const notes = { ...EMPTY_NOTES, decided: ["A5"], instructions: ["no prices"], todo: ["cover"] };
  const chat = [
    { who: "owner" as const, text: "go", at: 1 },
    { who: "builder" as const, text: "Spec ready", at: 2, sample: { kind: "handoff" as const, title: "Spec", content: "Make a 30-page A5 PDF" } },
  ];
  const md = notesMarkdown(info, notes, chat, new Date("2026-12-02T19:00:00Z"));
  assert.match(md, /## Decided\n- A5/);
  assert.match(md, /Make a 30-page A5 PDF/);
  const plan = handoffMarkdown(info, notes, chat);
  assert.match(plan, /- \[ \] cover/);
  assert.match(plan, /Never delete or overwrite/);
});
