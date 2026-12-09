import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_TEAM,
  TABLES,
  chooseTeamApp,
  chunk,
  cleanReply,
  cleanTeam,
  codeOk,
  countUse,
  daysFrom,
  findTable,
  memberPrompt,
  mentioned,
  mergeTools,
  msgMarkdown,
  ownerLesson,
  parseCommand,
  parseJsonl,
  parseJudge,
  parseStudy,
  pickSpeakers,
  tryoutMarkdown,
  type ChatMsg,
} from "./team.ts";

test("who answers: named members, then craft words, then the table's leads", () => {
  assert.deepEqual(pickSpeakers("@critic is this hook ok?", "youtube"), ["critic"]);
  assert.deepEqual(pickSpeakers("Writer, try again shorter", "pinterest"), ["writer"]);
  assert.deepEqual(pickSpeakers("ask the fact-checker about this", "general"), ["factchecker"]);
  assert.deepEqual(pickSpeakers("what keywords should I target", "youtube"), ["seo"]);
  assert.deepEqual(pickSpeakers("hmm, thoughts?", "factory"), ["producer", "writer"]);
  // Asking to make something brings the Critic in.
  assert.ok(pickSpeakers("write 5 hooks about tea", "youtube").includes("critic"));
  assert.ok(pickSpeakers("write 5 hooks about tea", "youtube").length <= 3);
  // "writers" in a sentence is not a mention.
  assert.deepEqual(mentioned("good writers are rare"), []);
});

test("owner feedback becomes a lesson; chit-chat doesn't", () => {
  assert.ok(ownerLesson("Never use emojis in hooks"));
  assert.ok(ownerLesson("I don't like this style, too salesy"));
  assert.equal(ownerLesson("ok"), null);
  assert.equal(ownerLesson("what about tea?"), null);
});

test("tables found by name, alias or number", () => {
  assert.equal(findTable("yt"), "youtube");
  assert.equal(findTable("1"), TABLES[0].id);
  assert.equal(findTable("On the table"), "ideas");
  assert.equal(findTable("pin"), "pinterest");
  assert.equal(findTable("99"), null);
  assert.equal(findTable("zzz"), null);
});

test("documents: markdown can't fake headings; machine copy survives broken lines", () => {
  const m: ChatMsg = { id: "1", at: Date.UTC(2026, 11, 9, 9, 5), who: "writer", text: "# not a heading\nline", app: "Grok" };
  const md = msgMarkdown(m);
  assert.match(md, /Writer \(Grok\)/);
  assert.match(md, /\\# not a heading/);
  const lines = [JSON.stringify(m), "{broken", JSON.stringify({ who: "hacker", text: "x" }), JSON.stringify({ ...m, id: "2", who: "owner", via: "phone" })].join("\n");
  const back = parseJsonl(lines);
  assert.equal(back.length, 2);
  assert.equal(back[1].via, "phone");
  assert.deepEqual(daysFrom(["chat 2026-12-08.jsonl", "chat 2026-12-09.jsonl", "chat 2026-12-09.md", "x.jsonl"]), ["2026-12-09", "2026-12-08"]);
});

test("member prompt carries craft, notebook and chat; reply cleaned", () => {
  const p = memberPrompt({ id: "writer", tableId: "youtube", chat: [{ id: "1", at: 1, who: "owner", text: "hooks about tea" }], notebook: "- Owner said: no emojis", others: ["writer", "critic"] });
  assert.match(p, /You are Writer/);
  assert.match(p, /no emojis/);
  assert.match(p, /OWNER: hooks about tea/);
  assert.match(p, /Critic/);
  assert.equal(cleanReply("Writer: Here you go", "writer"), "Here you go");
  assert.equal(cleanReply('"Short and sweet"', "writer"), "Short and sweet");
});

test("blind judge maps labels back to apps; bad picks fall back to best score", () => {
  const map = { A: "gemini", B: "grok" } as const;
  const r = parseJudge({ scores: [{ label: "A", score: 6, why: "ok" }, { label: "b", score: 9, why: "sharp" }], pick: "Z", why: "" }, map);
  assert.equal(r?.pick, "grok");
  assert.equal(r?.scores.length, 2);
  assert.equal(parseJudge({ scores: [] }, map), null);
  const md = tryoutMarkdown({ member: "writer", topic: "tea", task: "do it", at: 0, answers: [{ app: "grok", label: "B", text: "x" }], failed: [{ app: "codex", error: "not installed" }], result: r });
  assert.match(md, /Recommended: \*\*Grok\*\*/);
  assert.match(md, /didn't answer/);
});

test("study keeps https sources only, never .onion; tools de-duplicated", () => {
  const s = parseStudy(
    {
      lessons: [{ tip: "Shorts under 40s keep more viewers this month", source: "https://blog.youtube/x" }, { tip: "bad source lesson here", source: "http://x.onion/" }, { tip: "x" }],
      tools: [{ name: "Tool", url: "https://github.com/a/b", what: "w", risk: "r" }, { name: "Dark", url: "https://abc.onion/" }, { name: "NoUrl" }],
    },
    "writer",
    5,
  );
  assert.equal(s.lessons.length, 2);
  assert.equal(s.lessons[1].source, undefined);
  assert.equal(s.tools.length, 1);
  const merged = mergeTools(s.tools, [{ ...s.tools[0], url: "https://github.com/a/b/" }]);
  assert.equal(merged.length, 1);
});

test("team settings: cleaned, limits per day, swap when an app is missing", () => {
  const c = cleanTeam({ apps: { writer: "grok", seo: "evil" }, limit: 2, tools: [{ url: "javascript:alert(1)", by: "writer" }] });
  assert.equal(c.apps.writer, "grok");
  assert.equal(c.apps.seo, undefined);
  assert.equal(c.tools.length, 0);
  assert.deepEqual(chooseTeamApp(c, "writer", ["grok", "gemini"], "2026-12-09"), { app: "grok", swapped: false });
  let d = countUse(countUse(c, "grok", "2026-12-09"), "grok", "2026-12-09");
  assert.deepEqual(chooseTeamApp(d, "writer", ["grok", "gemini"], "2026-12-09"), { app: "gemini", swapped: true });
  // A new day resets the count.
  assert.deepEqual(chooseTeamApp(d, "writer", ["grok"], "2026-12-10"), { app: "grok", swapped: false });
  d = countUse(d, "gemini", "2026-12-09");
  d = countUse(d, "gemini", "2026-12-09");
  assert.equal(chooseTeamApp(d, "writer", ["grok", "gemini"], "2026-12-09"), null);
  assert.equal(chooseTeamApp(DEFAULT_TEAM, "writer", [], "2026-12-09"), null);
});

test("phone commands and pairing", () => {
  assert.deepEqual(parseCommand("/start 123456"), { kind: "pair", code: "123456" });
  assert.deepEqual(parseCommand("/start"), { kind: "help" });
  assert.deepEqual(parseCommand("/table yt"), { kind: "table", table: "youtube", raw: "yt" });
  assert.deepEqual(parseCommand("/approve writer chatgpt"), { kind: "approve", member: "writer", app: "codex" });
  assert.deepEqual(parseCommand("/tryout seo budget planners"), { kind: "tryout", member: "seo", topic: "budget planners" });
  assert.deepEqual(parseCommand("/team@PaperloopBot"), { kind: "team" });
  assert.deepEqual(parseCommand("hello team"), { kind: "say", text: "hello team" });
  assert.ok(codeOk({ code: "123456", expires: 10 }, "123456", 5));
  assert.ok(!codeOk({ code: "123456", expires: 10 }, "123456", 11));
  assert.ok(!codeOk({ code: "123456", expires: 10 }, "654321", 5));
  assert.ok(!codeOk(null, "123456", 5));
  const parts = chunk("a".repeat(5000) + "\n" + "b".repeat(100));
  assert.ok(parts.every((p) => p.length <= 3900));
  assert.equal(parts.join("").replace(/\s/g, "").length, 5100);
});
