import { test } from "node:test";
import assert from "node:assert/strict";
import { mergeSuggestions, parseAmazon, parseReddit, parseSuggest, planQueries } from "./research.ts";
import { addLive, expandKeywords } from "./keywords.ts";

test("query plan: quick modifiers, deep adds alphabet soup, year stripped for modifiers", () => {
  const q = planQueries("Oven 2026", "quick");
  assert.ok(q.includes("oven 2026") && q.includes("oven vs") && q.includes("best oven"));
  const d = planQueries("oven", "deep");
  assert.ok(d.includes("oven a") && d.includes("oven z"));
  assert.equal(new Set(d).size, d.length);
  assert.deepEqual(planQueries("  ", "quick"), []);
});

test("parses Google/YouTube, Amazon and Reddit replies; ignores junk", () => {
  assert.deepEqual(parseSuggest(["oven", ["Oven Cleaner", "oven mitts", 3]]), ["oven cleaner", "oven mitts"]);
  assert.deepEqual(parseSuggest({ nope: 1 }), []);
  assert.deepEqual(parseAmazon({ suggestions: [{ value: "Oven Thermometer" }, { x: 1 }] }), ["oven thermometer"]);
  const r = parseReddit({
    data: {
      children: [
        { data: { title: "Why does my oven heat unevenly?", subreddit: "Cooking", num_comments: 40, permalink: "/r/Cooking/a" } },
        { data: { title: "Look at my bread", subreddit: "Breadit", num_comments: 900 } },
        { data: { title: "Best budget oven? need advice", subreddit: "BuyItForLife", num_comments: 120, permalink: "/r/BIFL/b" } },
        { data: { title: "nsfw question?", over_18: true, num_comments: 999 } },
      ],
    },
  });
  assert.deepEqual(r.map((x) => x.sub), ["BuyItForLife", "Cooking"], "questions only, most discussed first, no NSFW");
  assert.match(r[0].url, /^https:\/\/www\.reddit\.com\/r\/BIFL\/b$/);
});

test("merging: dedupe, drop the bare seed, multi-source phrases first; live picks become candidates", () => {
  const m = mergeSuggestions(
    [
      { source: "google", phrases: ["oven", "oven cleaner", "oven temperature chart"] },
      { source: "youtube", phrases: ["oven cleaner", "oven recipes"] },
    ],
    "oven",
  );
  assert.equal(m[0].phrase, "oven cleaner");
  assert.deepEqual(m[0].sources, ["google", "youtube"]);
  assert.ok(!m.some((x) => x.phrase === "oven"));
  const base = expandKeywords("oven 2026");
  const merged = addLive(base, ["oven temperature chart", "how to clean oven glass"], "oven 2026");
  const live = merged.filter((c) => c.angle === "live");
  assert.equal(live.length, 2);
  assert.ok(merged.length === base.length + 2);
});
