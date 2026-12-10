// Stand-in for grok / codex / gemini: answers like the real tools would (for testing Paperloop's runner).
import fs from "node:fs";
const who = process.argv[2]; const args = process.argv.slice(3);
if (args.includes("--version")) { console.log(`${who} 0.0.0-fake`); process.exit(0); }
const stdin = await new Promise((r) => { let s = ""; if (process.stdin.isTTY) return r(""); process.stdin.on("data", (b) => (s += b)); process.stdin.on("end", () => r(s)); });
const pi = args.indexOf("-p");
const q = who === "grok" ? args[pi + 1] ?? "" : stdin;
fs.appendFileSync(process.env.FAKE_LOG ?? "/dev/null", JSON.stringify({ who, args: who === "grok" ? args.slice(0, 1) : args, cwd: process.cwd(), keys: Object.keys(process.env).filter((k) => /API_KEY/.test(k)), q: q.slice(0, 80) }) + "\n");
let out;
if (/Paperloop can reach me/.test(q)) out = "OK, Paperloop can reach me.";
else if (/TRENDS:/.test(q) && /last 48 hours/.test(q)) out = "TRENDS:\n- UPI fee rumours (x.com)\n- Gold hitting new high (moneycontrol.com)\nKEYWORDS:\n- upi charges 2026\n- gold sip vs etf\nQUESTIONS:\n- Will UPI become paid?\n- Is gold too expensive now?";
else if (/KEYWORDS:/.test(q)) out = "KEYWORDS:\n- best budget planner india\n- 50 30 20 rule salary\nQUESTIONS:\n- Why does my salary disappear by the 15th?\nTRENDS:\n- No-spend challenges trending (reddit.com)";
else if (/audience comments/.test(q)) out = "```json\n" + JSON.stringify({ painPoints: [{ point: "Salary runs out mid-month", quote: "my salary disappears", count: "3" }], questions: ["How to start an SIP?"], mood: "worried but hopeful", angles: ["Where my salary went in 30 days"] }) + "\n```";
else if (/\$imagegen/.test(q)) { const m = /as (\S+)\.png/.exec(q); fs.writeFileSync(`${m[1]}.png`, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64")); out = `${m[1]}.png`; }
else if (/blind try-out/.test(q)) out = "```json\n" + JSON.stringify({ scores: [{ label: "A", score: 6, why: "fine" }, { label: "B", score: 9, why: "sharpest hooks" }, { label: "C", score: 4, why: "too long" }], pick: "B", why: "B followed the task and the hooks are punchy." }) + "\n```";
else if (/Study your craft/.test(q)) out = JSON.stringify({ lessons: [{ tip: `${who} lesson: hooks under 8 words hold more viewers`, source: "https://blog.youtube/news" }, { tip: "unsourced tip about pacing", source: "" }], tools: [{ name: "FakeTool", url: "https://github.com/example/faketool", what: "makes captions", risk: "unreviewed code" }] });
else if (/BLIND round/.test(q)) { const labels = [...q.matchAll(/ANSWER ([A-F]):\n([^\n]*)/g)]; const n = (m) => Number((/^R(\d+)/.exec(m[2]) ?? [0, 0])[1]); const sorted = [...labels].sort((a, b) => (process.env.FAKE_PREFER === "old" ? n(a) - n(b) : n(b) - n(a))); const best = sorted[0]; out = JSON.stringify({ marks: labels.map((m) => ({ label: m[1], score: m === best ? 9 : 5, why: m === best ? "sharper" : "flat" })), pick: best[1], why: "it is sharper" }); }
else if (/You are the Improver/.test(q)) { const cur = (/CURRENT SKILL:\n([\s\S]*?)\n\nOWNER FEEDBACK/.exec(q) ?? [])[1] ?? "# X skill"; out = JSON.stringify({ change: "Start hooks with a number", why: "You liked hooks with numbers twice.", evidence: ["👍 numbers"], skill: cur + "\n- Start hooks with a number. Why: owner liked it.\n" }); }
else if (/You are the Critic on a small creator team/.test(q)) { const r1 = /Round 1 of/.test(q); out = JSON.stringify(r1 ? { pass: false, score: 5, problems: ["too long"], feedback: "cut to 3 lines" } : { pass: true, score: 9, problems: [], feedback: "" }); }
else if (/THE JOB:|TASK:\n/.test(q)) { out = `R${(q.match(/- Start hooks with a number/g) ?? []).length} answer from ${who}${/LAST ATTEMPT/.test(q) ? " (fixed: cut to 3 lines)" : ""}`; }
else if (/next message only/.test(q)) { const m = /You are ([\w-]+),/.exec(q); out = `${m ? m[1] : "?"} via ${who}: here is my take on it. ${/YOUR NOTEBOOK[\s\S]*Never use emojis[\s\S]*CHAT SO FAR/.test(q) ? "(remembered: no emojis)" : ""}`; }
else if (/Answer directly\. No preamble\./.test(q)) out = `${who} try-out answer: 1. Hook one 2. Hook two`;
else out = "{}";
const lm = args.indexOf("--output-last-message");
if (who === "codex" && lm >= 0) { fs.writeFileSync(args[lm + 1], out); console.error("codex progress…"); } else console.log(out);
