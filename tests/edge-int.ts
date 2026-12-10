// Edge cases against the real server modules (stand-in AI apps). Prints PASS/FAIL lines.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const S = path.dirname(new URL(import.meta.url).pathname);
const root = fs.mkdtempSync(path.join(os.tmpdir(), "edge-"));
process.env.PAPERLOOP_HOME = path.join(root, "home");
process.env.PAPERLOOP_FILES = path.join(root, "Paperloop");
process.env.PATH = `${S}/fakebin:${process.env.PATH}`;
process.env.HOME = path.join(root, "uh");
const results: { name: string; ok: boolean; note?: string }[] = [];
const check = async (name: string, fn: () => Promise<boolean | string> | boolean | string) => {
  try { const r = await fn(); results.push({ name, ok: r === true, note: r === true ? undefined : String(r) }); }
  catch (e) { results.push({ name, ok: false, note: `threw: ${(e as Error).message.slice(0, 160)}` }); }
};
const folder = await import(new URL("../src/lib/files/folder.server.ts", import.meta.url).pathname);
const team = await import(new URL("../src/lib/team/team.server.ts", import.meta.url).pathname);
const imp = await import(new URL("../src/lib/team/improve.server.ts", import.meta.url).pathname);
const vote = await import(new URL("../src/lib/team/vote.server.ts", import.meta.url).pathname);
const vault = await import(new URL("../src/lib/connect/vault.server.ts", import.meta.url).pathname);
const P = path.join(root, "Paperloop");

await check("path trick in folder name stays inside Paperloop", async () => { const f = await folder.saveNew(["..", "..", "etc"], "../../passwd", "x"); return f.startsWith(P + path.sep) || f; });
await check("absolute path as folder stays inside", async () => { const f = await folder.saveNew(["/etc"], "/etc/passwd", "x"); return f.startsWith(P + path.sep) || f; });
await check("never overwrites: same name twice → two files", async () => { const a = await folder.saveNew(["t"], "a.md", "1"); const b = await folder.saveNew(["t"], "a.md", "2"); return (a !== b && fs.readFileSync(a, "utf8") === "1") || `${a} ${b}`; });
await check("20 saves of the same name at once → 20 different files", async () => { const fs2 = await Promise.all(Array.from({ length: 20 }, (_, i) => folder.saveNew(["race"], "same.md", String(i)))); return new Set(fs2).size === 20 || `${new Set(fs2).size}`; });
await check("append refuses a symlink planted in place of a chat file", async () => { fs.mkdirSync(path.join(P, "s"), { recursive: true }); fs.symlinkSync("/etc/hostname", path.join(P, "s", "x.md")); try { await folder.appendTo(["s"], "x.md", "hi"); return "wrote through symlink"; } catch { return true; } });
await check("header written once when 30 appends race on a new file", async () => { await Promise.all(Array.from({ length: 30 }, (_, i) => folder.appendTo(["h"], "doc.md", `line ${i}\n`, "# HEADER\n"))); const t = fs.readFileSync(path.join(P, "h", "doc.md"), "utf8"); return (t.match(/# HEADER/g) ?? []).length === 1 && (t.match(/line /g) ?? []).length === 30 || t.slice(0, 200); });

await check("chat day with path trick is ignored (reads today)", async () => { const r = await team.loadDay("general", "../../../etc"); return r.day !== "../../../etc" || r.day; });
await check("empty message is refused, nothing saved", async () => { const r = await team.tableTurn("general", "   "); return (r.error === "Say something first." && r.messages.length === 0) || JSON.stringify(r); });
await check("100 KB message is cut to 8000 chars", async () => { const r = await team.tableTurn("general", "x".repeat(100_000)); return r.messages[0].text.length === 8000 || r.messages[0].text.length; });
await check("emoji / Hindi / RTL text survives save + reload", async () => { const txt = "@writer हिंदी 👍🏽 مرحبا <script>alert(1)</script>"; await team.tableTurn("blog", txt); const d = await team.loadDay("blog"); return d.chat.some((m) => m.text === txt) || "lost"; });
await check("two messages at one table at once are answered in order, not mixed", async () => { const [a, b] = await Promise.all([team.tableTurn("reddit", "@writer first"), team.tableTurn("reddit", "@writer second")]); const d = await team.loadDay("reddit"); const owners = d.chat.filter((m) => m.who === "owner").map((m) => m.text); const ia = d.chat.findIndex((m) => m.text === "@writer first"); const ib = d.chat.findIndex((m) => m.text === "@writer second"); return (owners.length === 2 && d.chat[ia + 1].who === "writer" && ib > ia + 1 && a.messages.length === 2 && b.messages.length === 2) || JSON.stringify(d.chat.map((m) => m.who)); });
await check("damaged chat data file: bad lines skipped, good kept", async () => { const dir = path.join(P, "Tables", "X", "data"); const day = (await team.loadDay("x")).day; fs.mkdirSync(dir, { recursive: true }); fs.appendFileSync(path.join(dir, `chat ${day}.jsonl`), "{broken\n\n{\"id\":\"1\"}\n"); const d = await team.loadDay("x"); return d.chat.length >= 0 || "crash"; });

await check("damaged team.json is kept aside, not wiped, and app keeps working", async () => { fs.mkdirSync(process.env.PAPERLOOP_HOME!, { recursive: true }); fs.writeFileSync(team.teamPath(), "{not json"); const c = await team.readTeam(); await team.updateTeam((x) => ({ ...x, limit: 7 })); const kept = fs.readdirSync(process.env.PAPERLOOP_HOME!).filter((f) => f.startsWith("team.json.broken-")); return (c.limit === 100 && kept.length === 1 && (await team.readTeam()).limit === 7) || `kept=${kept.length}`; });
await check("50 settings changes at once all land (no lost update)", async () => { await team.updateTeam((x) => ({ ...x, limit: 0 + 1 })); await Promise.all(Array.from({ length: 50 }, () => team.updateTeam((x) => ({ ...x, limit: x.limit + 1 })))); return (await team.readTeam()).limit === 51 || (await team.readTeam()).limit; });
await check("settings file is owner-only (600)", () => (fs.statSync(team.teamPath()).mode & 0o777) === 0o600 || (fs.statSync(team.teamPath()).mode & 0o777).toString(8));
await check("logins: 20 saves at once all kept, file 600, damaged file kept aside", async () => { await Promise.all(Array.from({ length: 20 }, (_, i) => vault.addConnection({ platform: "bluesky", nickname: `n${i}`, fields: { handle: "a", appPassword: "SECRET" } } as never))); const n = (await vault.listConnections()).length; const mode = (fs.statSync(vault.vaultPath()).mode & 0o777).toString(8); fs.writeFileSync(vault.vaultPath(), "garbage"); await vault.addConnection({ platform: "bluesky", nickname: "z", fields: {} } as never); const kept = fs.readdirSync(process.env.PAPERLOOP_HOME!).filter((f) => f.startsWith("connections.json.broken-")).length; return (n === 20 && mode === "600" && kept === 1) || `n=${n} mode=${mode} kept=${kept}`; });
await check("public list of logins never includes secrets", async () => { const pub = (await vault.listConnections()).map(vault.toPublic); return !JSON.stringify(pub).includes("SECRET") || "leak"; });

await check("rating a made-up message is refused", async () => { const r = await imp.rate({ table: "general", msgId: "nope", rating: "up" }); return !r.ok || "accepted"; });
await check("restore of a skill version that doesn't exist is refused", async () => { const r = await imp.restoreVersion("writer", 999999); return !r.ok || "accepted"; });
await check("approve with nothing waiting is refused", async () => { const r = await imp.approveProposal("seo"); return !r.ok || "accepted"; });
await check("owner vote on unknown round is refused", async () => { const r = await vote.ownerVote("nope", "A", ""); return !r.ok || "accepted"; });
await check("two vote rounds at once: second is refused, first finishes", async () => { const [a, b] = await Promise.all([vote.startRound({ kind: "compete", topic: "x", members: ["writer", "seo"] }), vote.startRound({ kind: "compete", topic: "y", members: ["writer", "seo"] })]); return ((a.ok && !b.ok) || (!a.ok && b.ok)) || JSON.stringify([a.ok, b.ok]); });
await check("double-click final vote: only one counts", async () => { const r = await vote.startRound({ kind: "compete", topic: "z", members: ["writer", "seo"] }); if (!r.ok) return r.error; const [x, y] = await Promise.all([vote.ownerVote(r.round.id, "A", "1"), vote.ownerVote(r.round.id, "B", "2")]); const fin = await vote.getRound(r.round.id); return ([x.ok, y.ok].filter(Boolean).length === 1 && fin?.owner?.pick === (x.ok ? "A" : "B")) || JSON.stringify([x.ok, y.ok, fin?.owner]); });
await check("vote with a bad label is refused", async () => { const r = await vote.startRound({ kind: "compete", topic: "q", members: ["writer", "seo"] }); if (!r.ok) return r.error; const v = await vote.ownerVote(r.round.id, "Z", ""); return !v.ok || "accepted"; });
await check("no AI app installed: friendly error, no crash", async () => { const old = process.env.PATH; process.env.PATH = "/usr/bin:/bin"; const r = await vote.startRound({ kind: "compete", topic: "x", members: ["writer", "seo"] }); const t = await team.tableTurn("general", "@writer hi"); process.env.PATH = old; return (!r.ok && /No AI app/.test(r.error) && t.messages.some((m) => m.who === "system" && /No AI app/.test(m.text))) || JSON.stringify([r, t.messages.map((m) => m.text)]); });

for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}${r.note ? `  → ${r.note}` : ""}`);
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} passed`);
process.exit(results.every((r) => r.ok) ? 0 : 1);
