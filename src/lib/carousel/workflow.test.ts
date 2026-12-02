import { test } from "node:test";
import assert from "node:assert/strict";
import { BUILT_IN_FLOWS, DEFAULT_FLOW, cleanWorkflow, flowWarnings, insertBox, moveBox, newBox, removeBox, rulesBefore, updateBox, type Workflow } from "./workflow.ts";
import { keepMissing, runJob, type Calls } from "./run.ts";
import { planFromOptions } from "./brain.ts";
import { DEFAULT_BRIEF, DEFAULT_OPTIONS, type Posts } from "./types.ts";

test("edit the flowchart: insert, move, switch off, remove (Write can't be removed)", () => {
  let f: Workflow = DEFAULT_FLOW;
  const rule = { ...newBox("rule"), text: "Never mention prices" } as ReturnType<typeof newBox>;
  f = insertBox(f, 2, rule); // between Sources and Write
  assert.deepEqual(f.boxes.map((b) => (b.kind === "builtin" ? b.step : b.kind)), ["keywords", "sources", "rule", "write", "seo"]);
  assert.deepEqual(rulesBefore(f, 3), ["Never mention prices"]);
  assert.deepEqual(rulesBefore(f, 2), [], "a rule only applies below itself");
  f = moveBox(f, rule.id, -2);
  assert.equal(f.boxes[0].id, rule.id);
  f = updateBox(f, rule.id, { enabled: false });
  assert.deepEqual(rulesBefore(f, 4), [], "switched-off rule is ignored");
  assert.equal(removeBox(f, "builtin-write").boxes.length, f.boxes.length, "Write stays");
  assert.equal(removeBox(f, rule.id).boxes.length, f.boxes.length - 1);
});

test("warnings explain odd orders; cleaning keeps exactly one Write", () => {
  const odd = { ...DEFAULT_FLOW, boxes: [...DEFAULT_FLOW.boxes].reverse() };
  const w = flowWarnings(odd);
  assert.ok(w.some((x) => /Sources come after Write/.test(x)));
  assert.deepEqual(flowWarnings(DEFAULT_FLOW), []);
  const c = cleanWorkflow({ name: "x", boxes: [{ kind: "rule", text: "hi" }, { kind: "hack" }, { kind: "gate", threshold: 500, maxTries: 9 }] })!;
  assert.equal(c.boxes.filter((b) => b.kind === "builtin" && b.step === "write").length, 1);
  const gate = c.boxes.find((b) => b.kind === "gate")!;
  assert.equal(gate.kind === "gate" && gate.threshold, 100);
  assert.equal(gate.kind === "gate" && gate.maxTries, 3);
  for (const f of BUILT_IN_FLOWS) assert.ok(cleanWorkflow(f), f.name);
});

function fakes(opts: { articles?: number; weakPin?: boolean } = {}) {
  const seen: { posts: Record<string, unknown>[]; transform: Record<string, unknown>[] } = { posts: [], transform: [] };
  const goodPin = (kw: string) => ({ title: `${kw} guide`, description: "d", altText: `${kw} picture`, keywords: [kw] });
  const calls: Calls = {
    study: async () => ({ ok: false, error: "no" }),
    video: async () => ({ ok: false, error: "no" }),
    read: async () => ({ ok: false, error: "no" }),
    find: async () => ({ ok: true, articles: Array.from({ length: opts.articles ?? 0 }, (_, i) => ({ url: `https://n${i}.com`, title: "t", site: `n${i}.com`, byline: "", published: "", text: "x", truncated: false, words: 1 })) }),
    posts: async ({ data }) => {
      seen.posts.push(data);
      const plan = data.plan as { keywords?: Record<string, { primary: string }> };
      const kw = plan.keywords?.pinterest?.primary ?? "x";
      const posts: Posts = { checkBefore: "", pinterest: opts.weakPin ? { title: "Nice ideas", description: "", altText: "", keywords: [] } : goodPin(kw) };
      return { ok: true, posts, engine: "groq" };
    },
    carousel: async () => ({ ok: false, error: "not used" }),
    transform: async ({ data }) => {
      seen.transform.push(data);
      const kw = (data.keywords as Record<string, { primary: string }>)?.pinterest?.primary ?? "x";
      return { ok: true, posts: { checkBefore: "", pinterest: goodPin(kw) }, engine: "gemini" };
    },
  };
  return { calls, seen };
}

const quiet = { push() {}, finish() {} };
const plan = planFromOptions("oven 2026", { ...DEFAULT_OPTIONS, outputs: ["pinterest"], sources: "news" });
const base = { auth: {}, baseBrief: DEFAULT_BRIEF, log: quiet, track() {} };

test("rules above Write reach the writer; switched-off boxes are skipped", async () => {
  const { calls, seen } = fakes({ articles: 2 });
  let f = insertBox(DEFAULT_FLOW, 2, { ...newBox("rule"), text: "Never mention prices" } as never);
  f = insertBox(f, 0, { ...newBox("rule"), text: "Off rule", enabled: false } as never);
  const out = await runJob(plan, { ...base, calls, flow: f });
  assert.deepEqual((seen.posts[0].plan as { rules?: string[] }).rules, ["Never mention prices"]);
  assert.ok(out.variations[0].posts?.pinterest);
  assert.equal(out.variations[0].seo.length, 1);
});

test("SEO gate fixes a weak pin, then the re-check passes", async () => {
  const { calls, seen } = fakes({ articles: 1, weakPin: true });
  const careful = BUILT_IN_FLOWS.find((f) => f.id === "careful")!;
  const out = await runJob(plan, { ...base, calls, flow: careful });
  const modes = seen.transform.map((t) => t.mode);
  assert.ok(modes.includes("review"), "review ran");
  assert.ok(out.variations[0].seo[0].score >= 75, `score ${out.variations[0].seo[0].score}`);
});

test("gate with no sources can stop the job; a pause can stop it too", async () => {
  const { calls } = fakes({ articles: 0 });
  const stopFlow = insertBox(DEFAULT_FLOW, 2, { ...newBox("gate"), check: "noSources", action: "stop" } as never);
  const a = await runJob(plan, { ...base, calls, flow: stopFlow });
  assert.match(a.stoppedAt ?? "", /No sources/);
  assert.equal(a.variations.length, 0, "nothing was written");

  const approve = BUILT_IN_FLOWS.find((f) => f.id === "approve")!;
  const b = await runJob(plan, { ...base, calls, flow: approve, pause: async () => false });
  assert.match(b.stoppedAt ?? "", /stopped the job at a pause/);
  const c = await runJob(plan, { ...base, calls, flow: approve, pause: async () => true });
  assert.equal(c.stoppedAt, undefined);
  assert.ok(c.variations.length === 1);
});

test("a rewrite can't lose a post that existed before", () => {
  const before: Posts = { checkBefore: "x", pinterest: { title: "a", description: "", altText: "", keywords: [] }, thread: { tweets: ["t"] } };
  const after: Posts = { checkBefore: "", thread: { tweets: ["new"] } };
  const kept = keepMissing(before, after);
  assert.equal(kept.thread?.tweets[0], "new");
  assert.equal(kept.pinterest?.title, "a");
  assert.equal(kept.checkBefore, "x");
});
