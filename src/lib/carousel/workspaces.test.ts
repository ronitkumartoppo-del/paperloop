import { test } from "node:test";
import assert from "node:assert/strict";
import {
  OUTPUT_HOME,
  WORKSPACES,
  amazonTagLink,
  cleanWork,
  packKdpKeywords,
  productVerdict,
  redditCheck,
  scoreTitle,
  splitThread,
  upcomingMoments,
  utmLink,
  workReport,
  type WorkItem,
} from "./workspaces.ts";
import { ALL_PLATFORMS } from "./brain.ts";

test("every output has a home workspace", () => {
  for (const p of ALL_PLATFORMS) assert.ok(WORKSPACES.some((w) => w.id === OUTPUT_HOME[p]), p);
});

test("YouTube title score rewards keyword early, good length, number, power word", () => {
  const good = scoreTitle("Best Oven 2026: 7 Mistakes to Avoid Before You Buy", "best oven 2026");
  const bad = scoreTitle("MY NEW VIDEO TODAY!!!", "best oven 2026");
  assert.ok(good.score >= 80, JSON.stringify(good));
  assert.ok(bad.score < 40, JSON.stringify(bad));
  assert.ok(bad.notes.some((n) => /keyword/.test(n)));
});

test("Pinterest seasons: start pinning ~45 days before, flag when late", () => {
  const m = upcomingMoments(new Date("2026-11-01T00:00:00Z"), 120);
  const xmas = m.find((x) => x.name === "Christmas")!;
  assert.equal(xmas.date, "2026-12-25");
  assert.equal(xmas.startBy, "2026-11-10");
  assert.equal(xmas.late, false);
  const bf = m.find((x) => x.name === "Black Friday")!;
  assert.equal(bf.late, true, "Black Friday start date already passed on Nov 1");
  assert.ok(m[0].daysLeft <= m[m.length - 1].daysLeft);
});

test("links: UTM tags and Amazon tags, refusing bad input", () => {
  const u = utmLink("https://shop.example.com/p?id=4", "Pinterest", "Oven 2026", "pin v2");
  assert.match(u, /id=4/);
  assert.match(u, /utm_source=pinterest/);
  assert.match(u, /utm_campaign=oven-2026/);
  assert.match(u, /utm_content=pin-v2/);
  assert.equal(utmLink("javascript:alert(1)", "x", "y"), "");
  assert.match(amazonTagLink("https://www.amazon.com/dp/B0TEST?th=1", "mytag-20"), /tag=mytag-20/);
  assert.equal(amazonTagLink("https://evil.com/dp/x", "mytag-20"), "");
  assert.equal(amazonTagLink("https://www.amazon.in/dp/x", "bad tag!"), "");
});

test("X thread splitter keeps every part under 280 and numbers them", () => {
  const long = Array.from({ length: 30 }, (_, i) => `Sentence number ${i} about ovens and how to pick one.`).join(" ");
  const parts = splitThread(long);
  assert.ok(parts.length > 2);
  for (const p of parts) assert.ok(p.length <= 280, `${p.length}`);
  assert.match(parts[0], / 1\/\d+$/);
  assert.deepEqual(splitThread("short one."), ["short one."]);
});

test("Reddit check flags promotion, many links, short bodies", () => {
  const bad = redditCheck("BEST OVEN EVER", "check out my link https://amzn.to/x https://bit.ly/y use my code #oven");
  assert.equal(bad.ok, false);
  assert.ok(bad.issues.length >= 4, bad.issues.join(" | "));
  const good = redditCheck("What I learned comparing 5 countertop ovens", Array.from({ length: 60 }, () => "useful detail").join(" "));
  assert.equal(good.ok, true, good.issues.join(" | "));
});

test("KDP keywords: 7 boxes, max 50 chars, no title words or duplicates", () => {
  const boxes = packKdpKeywords(
    ["gratitude journal for women", "daily gratitude prompts", "mindfulness diary", "self care gift", "gratitude journal for women", "best kindle book", "five minute journal", "positivity planner", "thankful notebook"],
    "Gratitude Journal",
  );
  assert.equal(boxes.length, 7);
  for (const b of boxes) assert.ok(b.length <= 50, b);
  const all = boxes.join(" ");
  assert.ok(!/\bgratitude\b|\bjournal\b/.test(all), "title words removed");
  assert.ok(!/\bkindle\b|\bbest\b/.test(all), "banned words removed");
  assert.match(all, /mindfulness diary/);
});

test("product scorecard verdicts", () => {
  assert.equal(productVerdict({ demand: 9, competition: 3, effort: 3, price: 7, fit: 9 }).verdict, "Build it");
  assert.equal(productVerdict({ demand: 2, competition: 1, effort: 1, price: 10, fit: 10 }).verdict, "Skip");
  const mid = productVerdict({ demand: 7, competition: 8, effort: 5, price: 5, fit: 6 });
  assert.equal(mid.verdict, "Change the angle");
  assert.match(mid.why, /niche it down/);
});

test("work report counts what was made, by kind and day", () => {
  const now = Date.parse("2026-12-02T12:00:00Z");
  const item = (kind: string, daysAgo: number, status: WorkItem["status"] = "draft", seo?: number): WorkItem => ({
    id: `${kind}${daysAgo}`, ws: "pinterest", kind, title: "t", body: "", createdAt: now - daysAgo * 86_400_000, status, seo,
  });
  const r = workReport([item("Pin", 0, "posted", 90), item("Pin", 1, "draft", 70), item("Board plan", 3), item("Pin", 40)], now);
  assert.equal(r.total, 3, "40 days ago is outside the 30-day report");
  assert.equal(r.week, 3);
  assert.deepEqual(r.byKind[0], ["Pin", 2]);
  assert.equal(r.posted, 1);
  assert.equal(r.avgSeo, 80);
  assert.equal(r.perDay.length, 30);
  assert.equal(r.perDay[29].made, 1);
  assert.equal(cleanWork({ id: "a", ws: "nope" }), null);
  assert.equal(cleanWork({ id: "a", ws: "blog", status: "weird" })?.status, "draft");
});

test("Bluesky and Snapchat checks", async () => {
  const { blueskyCheck, snapCheck } = await import("./workspaces.ts");
  assert.ok(blueskyCheck("Hello world").ok);
  assert.ok(!blueskyCheck("x".repeat(301)).ok);
  assert.match(blueskyCheck("Great deal https://amzn.to/abc").notes.join(), /disclosure/);
  assert.ok(blueskyCheck("Great deal https://amzn.to/abc #ad").ok);
  assert.deepEqual(snapCheck({ seconds: 25, hookSeconds: 1, brandDeal: true, labelled: true, caption: "hi" }), []);
  assert.equal(snapCheck({ seconds: 90, hookSeconds: 4, brandDeal: true, labelled: false, caption: "" }).length, 3);
});

test("Tumblr check keeps links rare and disclosed", async () => {
  const { tumblrCheck } = await import("./workspaces.ts");
  assert.deepEqual(tumblrCheck({ text: "Cozy reading corner ideas for small rooms", tags: ["cozy"], recentWithLinks: 0, recentTotal: 9 }), []);
  assert.ok(tumblrCheck({ text: "https://amzn.to/x", tags: ["x"], recentWithLinks: 0, recentTotal: 9 }).some((n) => /spam/.test(n)));
  assert.ok(tumblrCheck({ text: "A long useful tip about plants and light. affiliate link https://amzn.to/x", tags: ["p"], recentWithLinks: 3, recentTotal: 5 }).some((n) => /1 in 5/.test(n)));
  assert.ok(tumblrCheck({ text: "hi", tags: [], recentWithLinks: 0, recentTotal: 0 }).some((n) => /tags/.test(n)));
});
