// Integration: voting table, keep-or-undo, task loop, ratings, phone commands. Real server modules + fake AI CLIs + fake Telegram.
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const S = path.dirname(new URL(import.meta.url).pathname);
const root = fs.mkdtempSync(path.join(os.tmpdir(), "vote-"));
process.env.PAPERLOOP_HOME = path.join(root, "home");
process.env.PAPERLOOP_FILES = path.join(root, "Paperloop");
process.env.PATH = `${S}/fakebin:${process.env.PATH}`;
process.env.HOME = path.join(root, "userhome");

const TOKEN = "123456789:AAFakeTokenFakeTokenFakeTokenFake12";
const queue: { update_id: number; message: Record<string, unknown> }[] = [];
const sent: { id: number; text: string }[] = [];
let mid = 1000;
const server = http.createServer((req, res) => {
  let body = "";
  req.on("data", (b) => (body += b));
  req.on("end", async () => {
    const m = /^\/bot([^/]+)\/(\w+)$/.exec(req.url ?? "");
    const j = body ? JSON.parse(body) : {};
    const reply = (o: unknown) => res.end(JSON.stringify(o));
    if (!m || m[1] !== TOKEN) return reply({ ok: false, description: "Unauthorized" });
    if (m[2] === "getMe") return reply({ ok: true, result: { username: "T" } });
    if (m[2] === "sendChatAction") return reply({ ok: true, result: true });
    if (m[2] === "sendMessage") { const id = ++mid; sent.push({ id, text: j.text }); return reply({ ok: true, result: { message_id: id } }); }
    if (m[2] === "getUpdates") {
      const t0 = Date.now();
      while (Date.now() - t0 < 500 && !queue.some((u) => u.update_id >= (j.offset ?? 0))) await new Promise((r) => setTimeout(r, 40));
      return reply({ ok: true, result: queue.filter((u) => u.update_id >= (j.offset ?? 0)) });
    }
    reply({ ok: true, result: true });
  });
});
await new Promise<void>((r) => server.listen(8097, r));
process.env.PAPERLOOP_TELEGRAM_API = "http://127.0.0.1:8097";

const team = await import(new URL("../src/lib/team/team.server.ts", import.meta.url).pathname);
const imp = await import(new URL("../src/lib/team/improve.server.ts", import.meta.url).pathname);
const vote = await import(new URL("../src/lib/team/vote.server.ts", import.meta.url).pathname);
const tg = await import(new URL("../src/lib/team/telegram.server.ts", import.meta.url).pathname);

// 1. Task loop: round 1 fails the check, round 2 passes; checker on a different app.
const t = await team.tableTurn("youtube", "task: write 3 hooks for a budget video");
const msgs = t.messages.map((m) => `${m.who}|${m.app ?? ""}|${m.text.split("\n")[0]}`);
console.log(msgs.join("\n"));
assert.ok(msgs.some((m) => /^critic\|.*Round 1 check: ✗/.test(m)));
assert.ok(msgs.some((m) => /^critic\|.*Round 2 check: ✅/.test(m)));
assert.ok(msgs.some((m) => /Done in 2 rounds/.test(m)));
const worker = t.messages.find((m) => /^Round 1:/.test(m.text))!;
const check = t.messages.find((m) => m.who === "critic")!;
assert.notEqual(worker.app?.split(" ")[0], check.app?.split(" ")[0], "checker must be a different app");
assert.ok(t.messages.find((m) => /^Round 2:/.test(m.text))!.text.includes("fixed"), "feedback reached the worker");

// 2. Ratings (app) need a real member message.
assert.equal((await imp.rate({ table: "youtube", msgId: "nope", rating: "up" })).ok, false);
const sys = t.messages.find((m) => m.who === "system")!;
assert.equal((await imp.rate({ table: "youtube", msgId: sys.id, rating: "up" })).ok, false);
for (let i = 0; i < 3; i++) assert.ok((await imp.rate({ table: "youtube", msgId: worker.id, rating: "down", reason: `numbers please ${i}` })).ok);
// latest per message → only 1 counts; Improver needs 3.
assert.equal((await imp.improve(worker.who as "writer")).ok, false);
const t2 = await team.tableTurn("youtube", "@writer @seo give me one hook each");
for (const m of t2.messages.filter((m) => m.who !== "owner")) await imp.rate({ table: "youtube", msgId: m.id, rating: "up", reason: "numbers" });
await imp.rate({ table: "youtube", msgId: t2.messages.find((m) => m.who === "writer")!.id, rating: "up" });
const t3 = await team.tableTurn("youtube", "@writer another hook");
await imp.rate({ table: "youtube", msgId: t3.messages.find((m) => m.who === "writer")!.id, rating: "up", reason: "liked the number" });

// 3. Improver + keep-or-undo: team prefers NEW → proposal kept, waiting round created.
const p = await imp.improve("writer");
console.log("improve:", p.ok ? p.proposal.tested : p.error);
assert.ok(p.ok);
const rounds1 = await vote.listRounds();
assert.equal(rounds1[0].kind, "skill");
assert.equal(rounds1[0].status, "waiting");
// Owner votes for NEW on the voting table → skill v2 saved.
const newLabel = rounds1[0].entries.find((e) => e.variant === "new")!.label;
const ov = await vote.ownerVote(rounds1[0].id, newLabel, "numbers win");
assert.ok(ov.ok);
console.log("owner vote:", ov.ok && ov.note);
assert.equal((await imp.readSkill("writer")).version, 2);
assert.equal((await team.readTeam()).proposals.writer, undefined);
assert.equal((await vote.ownerVote(rounds1[0].id, newLabel, "again")).ok, false, "no double vote");

// 4. Keep-or-undo dropping: team prefers OLD → change dropped, owner never asked.
process.env.FAKE_PREFER = "old";
for (let i = 0; i < 3; i++) {
  const x = await team.tableTurn("blog", `@writer hook ${i}`);
  await imp.rate({ table: "blog", msgId: x.messages.find((m) => m.who === "writer")!.id, rating: "down", reason: "boring" });
}
const p2 = await imp.improve("writer");
console.log("improve 2:", p2.ok ? "kept?!" : p2.error);
assert.equal(p2.ok, false);
assert.match(p2.ok ? "" : p2.error, /preferred the current skill/);
assert.equal((await team.readTeam()).proposals.writer, undefined);
assert.ok((await team.readTeam()).rejected.writer?.some((r) => /blind test/.test(r)));
assert.equal((await imp.readSkill("writer")).version, 2);
delete process.env.FAKE_PREFER;

// 5. Compete + apps + quiz rounds.
const c = await vote.startRound({ kind: "compete", topic: "hook for air fryer", members: ["writer", "seo", "researcher"] });
assert.ok(c.ok);
if (c.ok) {
  for (const b of c.round.ballots) assert.ok(!c.round.entries.some((e) => e.member === b.voter && b.marks.some((m) => m.label === e.label)), "no self-scoring");
  assert.equal(c.round.ballots.length, 3);
}
const a = await vote.startRound({ kind: "apps", topic: "hook", subject: "writer" });
assert.ok(a.ok);
if (a.ok) {
  assert.equal(new Set(a.round.entries.map((e) => e.app)).size, 3, "all three apps");
  const ow = await vote.ownerVote(a.round.id, a.round.entries.find((e) => e.app === "gemini")!.label, "best");
  assert.ok(ow.ok);
  assert.equal((await team.readTeam()).pending.writer?.pick, "gemini", "app choice waits for OK");
  assert.equal((await team.readTeam()).apps.writer, undefined);
}
const q = await vote.startRound({ kind: "quiz", topic: "", subject: "seo" });
assert.ok(q.ok);
assert.equal((await vote.startRound({ kind: "compete", topic: "x", members: ["writer"] })).ok, false);
const nb = fs.readFileSync(path.join(root, "Paperloop/Tables/Team/Writer notebook.md"), "utf8");
assert.match(nb, /Owner said: Vote \(skill\)/);
assert.ok(fs.readdirSync(path.join(root, "Paperloop/Tables/Voting")).some((f) => f.endsWith(".md")));

// 6. Phone: pair, task, reply-rating, /vote + /pick, /scores, "no ..." not a rating unless reply.
const pair = await tg.connectBot(TOKEN);
assert.ok(pair.ok);
let u = 1;
const say = async (text: string, reply?: number) => {
  queue.push({ update_id: u++, message: { message_id: u, text, chat: { id: 42, type: "private" }, from: { id: 42, first_name: "O" }, ...(reply ? { reply_to_message: { message_id: reply } } : {}) } });
};
const until = async (re: RegExp, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const hit = sent.find((s) => re.test(s.text)); if (hit) return hit; await new Promise((r) => setTimeout(r, 100)); } throw new Error(`no message ${re}`); };
tg.ensureBot();
await say(`/start ${pair.ok ? pair.code : ""}`);
await until(/Paired/);
await say("@writer one hook please");
const wm = await until(/^Writer/);
const before = (await imp.readFeedback()).length;
await say("👍 love the number", wm.id);
await until(/Noted 👍 for Writer/);
assert.equal((await imp.readFeedback()).length, before + 1);
await say("/vote hook for a ₹999 air fryer");
await until(/Your vote: \/pick/, 30000);
await say("/pick A because shorter");
await until(/wins|Your verdict/);
await say("/scores");
await until(/👍 rate this week/);
console.log("phone ok;", sent.length, "messages");
await tg.forgetBot();
server.close();
console.log("ALL PASS");
process.exit(0);
