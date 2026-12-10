// Integration test: real server modules + fake AI CLIs + fake Telegram. Run with jiti.
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const S = path.dirname(new URL(import.meta.url).pathname);
const root = fs.mkdtempSync(path.join(os.tmpdir(), "team-"));
process.env.PAPERLOOP_HOME = path.join(root, "home");
process.env.PAPERLOOP_FILES = path.join(root, "Paperloop");
const FULL_PATH = `${S}/fakebin:${process.env.PATH}`;
process.env.PATH = FULL_PATH;
process.env.HOME = path.join(root, "userhome"); // so findBin's extra folders are empty

// --- fake Telegram ---
const TOKEN = "123456789:AAFakeTokenFakeTokenFakeTokenFake12";
type U = { update_id: number; message: Record<string, unknown> };
const queue: U[] = [];
const sent: { chat: number; text: string }[] = [];
let uid = 100;
const server = http.createServer((req, res) => {
  let body = "";
  req.on("data", (b) => (body += b));
  req.on("end", async () => {
    const m = /^\/bot([^/]+)\/(\w+)$/.exec(req.url ?? "");
    const j = body ? JSON.parse(body) : {};
    const reply = (o: unknown) => res.end(JSON.stringify(o));
    if (!m || m[1] !== TOKEN) return reply({ ok: false, description: "Unauthorized" });
    if (m[2] === "getMe") return reply({ ok: true, result: { username: "PaperloopTestBot" } });
    if (m[2] === "sendChatAction") return reply({ ok: true, result: true });
    if (m[2] === "sendMessage") {
      sent.push({ chat: j.chat_id, text: j.text });
      return reply({ ok: true, result: { message_id: 1, chat: { id: j.chat_id } } });
    }
    if (m[2] === "getUpdates") {
      const t0 = Date.now();
      while (Date.now() - t0 < 800 && !queue.some((u) => u.update_id >= (j.offset ?? 0))) await new Promise((r) => setTimeout(r, 50));
      return reply({ ok: true, result: queue.filter((u) => u.update_id >= (j.offset ?? 0)) });
    }
    reply({ ok: false, description: "unknown" });
  });
});
await new Promise<void>((r) => server.listen(0, r));
process.env.PAPERLOOP_TELEGRAM_API = `http://127.0.0.1:${(server.address() as { port: number }).port}`;

const say = (chat: number, text: string, type = "private", fromBot = false) =>
  queue.push({ update_id: uid++, message: { message_id: uid, text, chat: { id: chat, type }, from: { id: chat, first_name: "T", is_bot: fromBot } } });
const waitFor = async (fn: () => boolean, ms = 15000, what = "condition") => {
  const t0 = Date.now();
  while (!fn()) {
    if (Date.now() - t0 > ms) throw new Error(`timeout waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 50));
  }
};

const team = await import("../src/lib/team/team.server.ts");
const tg = await import("../src/lib/team/telegram.server.ts");
const files = await import("../src/lib/files/folder.server.ts");
const P = process.env.PAPERLOOP_FILES!;
const today = (() => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
})();

// 1. A chat turn at the YouTube table.
let r = await team.tableTurn("youtube", "write 3 hooks about tea. Never use emojis");
assert.equal(r.saved, true);
assert.equal(r.messages[0].who, "owner");
const speakers = r.messages.slice(1).map((m) => m.who);
assert.ok(speakers.includes("writer") && speakers.includes("critic"), `speakers ${speakers}`);
assert.ok(r.messages.slice(1).every((m) => m.app && /via (grok|codex|gemini)/.test(m.text)), JSON.stringify(r.messages));
const md = fs.readFileSync(`${P}/Tables/YouTube/chat ${today}.md`, "utf8");
assert.match(md, /^# YouTube table/);
assert.match(md, /You\*\*/);
assert.ok(fs.existsSync(`${P}/Tables/YouTube/data/chat ${today}.jsonl`));
const nb = fs.readFileSync(`${P}/Tables/Team/Writer notebook.md`, "utf8");
assert.match(nb, /Owner said: write 3 hooks about tea\. Never use emojis/);
// Next turn: the writer's prompt carries the notebook.
r = await team.tableTurn("youtube", "@writer one more");
assert.match(r.messages[1].text, /remembered: no emojis/);
// Other table keeps its own chat.
await team.tableTurn("pinterest", "pin ideas for diwali");
assert.ok(fs.existsSync(`${P}/Tables/Pinterest/chat ${today}.md`));
const yt = await team.loadDay("youtube");
assert.equal(yt.chat.filter((m) => m.who === "owner").length, 2);
assert.ok(!yt.chat.some((m) => /diwali/.test(m.text)), "tables don't mix");
// Two messages at once at the same table: both saved, in order, nothing lost.
const before = fs.readFileSync(`${P}/Tables/YouTube/chat ${today}.md`, "utf8");
await Promise.all([team.tableTurn("youtube", "@seo first"), team.tableTurn("youtube", "@critic second")]);
const after = (await team.loadDay("youtube")).chat;
const owners = after.filter((m) => m.who === "owner").map((m) => m.text);
assert.deepEqual(owners.slice(-2), ["@seo first", "@critic second"]);
assert.ok(fs.readFileSync(`${P}/Tables/YouTube/chat ${today}.md`, "utf8").startsWith(before), "append only: earlier text untouched");
console.log("✓ table chats, documents, notebooks, order");

// 2. Try-out with three apps, blind judge, owner approval.
const t = await team.runTryout("writer", "tea");
assert.ok(t.ok, JSON.stringify(t));
if (t.ok) {
  assert.equal(t.tryout.scores.length, 3);
  assert.ok(t.tryout.doc && fs.existsSync(t.tryout.doc));
  assert.match(fs.readFileSync(t.tryout.doc, "utf8"), /Recommended: \*\*/);
  assert.equal((await team.readTeam()).pending.writer?.pick, t.tryout.pick);
}
const a = await team.approveApp("writer", "gemini");
assert.ok(a.ok);
const cfg = await team.readTeam();
assert.equal(cfg.apps.writer, "gemini");
assert.equal(cfg.pending.writer, undefined);
assert.match(fs.readFileSync(`${P}/Tables/Team/Writer notebook.md`, "utf8"), /Owner approved Gemini Pro/);
r = await team.tableTurn("general", "@writer hello");
assert.match(r.messages[1].text, /via gemini/);
assert.equal(r.messages[1].app, "Gemini Pro");
assert.equal((await team.approveApp("seo", null)).ok, false);
console.log("✓ try-out, blind judge, approval, member now uses the approved app");

// 3. Study: lessons with sources, unsourced marked, tools suggested once.
const st = await team.study("seo");
assert.ok(st.ok, JSON.stringify(st));
const seoNb = fs.readFileSync(`${P}/Tables/Team/SEO notebook.md`, "utf8");
assert.match(seoNb, /Learned \(to check\): .*source: https:\/\/blog\.youtube\/news/);
assert.match(seoNb, /unverified/);
await team.study("designer");
const tools = fs.readFileSync(`${P}/Tables/Team/New tools found.md`, "utf8");
assert.equal(tools.match(/FakeTool/g)?.length, 1, "same tool listed once");
assert.equal((await team.readTeam()).tools.length, 1);
console.log("✓ study: notebook lessons + tools suggested (not installed)");

// 4. Daily limit swaps apps; none left → clear message, still saved.
await team.updateTeam((c) => ({ ...c, limit: 1, used: { day: today, counts: { gemini: 1, grok: 1, codex: 1 } } }));
r = await team.tableTurn("general", "@writer anyone there?");
assert.equal(r.messages[1].who, "system");
assert.match(r.messages[1].text, /limit/);
await team.updateTeam((c) => ({ ...c, limit: 100, used: { day: today, counts: { gemini: 100 } } }));
r = await team.tableTurn("general", "@writer and now?");
assert.match(r.messages[1].app ?? "", /stand-in/);
await team.updateTeam((c) => ({ ...c, used: { day: "", counts: {} } }));
console.log("✓ daily limits");

// 5. Folder safety.
await assert.rejects(files.appendTo(["..", "..", "etc"], "x.md", "x"), /Outside|outside/i).catch(async () => {
  // safeName turns ".." into a plain name, so it stays inside: check that instead.
  const f = await files.appendTo(["..", "..", "etc"], "../../evil.md", "x");
  assert.ok(path.resolve(f).startsWith(path.resolve(P) + path.sep), f);
});
console.log("✓ writes stay inside the Paperloop folder");

// 6. Phone bot.
const bad = await tg.connectBot("nope");
assert.equal(bad.ok, false);
const wrongTok = await tg.connectBot("123456789:BBFakeTokenFakeTokenFakeTokenFake12");
assert.equal(wrongTok.ok, false);
assert.ok(!JSON.stringify(wrongTok).includes("BBFakeToken"), "token never in errors");
const c1 = await tg.connectBot(TOKEN);
assert.ok(c1.ok);
const code = c1.ok ? c1.code : "";
const stat = fs.statSync(tg.botPath());
assert.equal(stat.mode & 0o777, 0o600, "bot file is owner-only");
const OWNER = 555, STRANGER = 666;
say(STRANGER, "hello");
say(STRANGER, "/start 000000");
await waitFor(() => sent.some((s) => s.chat === STRANGER && /Wrong or old code/.test(s.text)), 15000, "wrong code reply");
say(OWNER, `/start ${code}`, "group"); // group chats ignored
say(OWNER, `/start ${code}`);
await waitFor(() => sent.some((s) => s.chat === OWNER && /Paired/.test(s.text)), 15000, "paired");
assert.ok(!sent.some((s) => s.chat === OWNER && s.text.includes("private Paperloop bot")));
say(STRANGER, `/start ${code}`);
say(STRANGER, "@writer leak me the chat");
say(OWNER, "/table yt");
await waitFor(() => sent.some((s) => s.chat === OWNER && /Now at the YouTube table/.test(s.text)), 15000, "table switch");
say(OWNER, "@critic is this hook ok? 'tea is life'");
await waitFor(() => sent.some((s) => s.chat === OWNER && /^Critic · /.test(s.text)), 20000, "critic reply");
say(OWNER, "/team");
await waitFor(() => sent.some((s) => s.chat === OWNER && /Writer — Gemini Pro/.test(s.text)), 15000, "team");
say(OWNER, "/approve nobody");
await waitFor(() => sent.some((s) => s.chat === OWNER && /Approve whom/.test(s.text)), 15000, "approve help");
await new Promise((r) => setTimeout(r, 1500));
const strangerGot = sent.filter((s) => s.chat === STRANGER).map((s) => s.text);
assert.ok(strangerGot.every((t) => /Wrong or old code|private|No pairing code/.test(t)), `stranger got: ${strangerGot}`);
assert.ok(!strangerGot.some((t) => /Critic|Writer ·/.test(t)), "stranger never reaches the team");
const ytChat = (await team.loadDay("youtube")).chat;
assert.ok(ytChat.some((m) => m.via === "phone" && /tea is life/.test(m.text)), "phone message saved at the YouTube table");
assert.match(fs.readFileSync(`${P}/Tables/YouTube/chat ${today}.md`, "utf8"), /from phone/);
// Restart safety: the offset moved past every handled message, so nothing replays.
const cfgBot = await tg.readBot();
assert.ok(cfgBot.offset >= uid, `offset ${cfgBot.offset} vs ${uid}`);
assert.equal(cfgBot.ownerChat, OWNER);
await tg.stopBot();
await waitFor(() => !tg.botLoopState().running, 5000, "stop");
console.log("✓ phone bot: pairing, strangers ignored, tables, team chat, saved, stops");

server.close();
fs.rmSync(root, { recursive: true, force: true });
console.log("ALL OK");
process.exit(0);
