import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyIntent, classifyType, expandKeywords, forumLinks, kgr, pickForPlatform, planKeywords, toHashtag } from "./keywords.ts";
import { buildBriefs, cleanBrief } from "./brief.ts";
import { checkBlog, checkPin, mentions, seoReports } from "./seo.ts";
import { DEFAULT_OPTIONS } from "./types.ts";
import { planFromOptions } from "./brain.ts";
import { LAYOUTS, COLORS } from "../prompts/handraw.ts";

const cands = expandKeywords("oven 2026", { year: 2026, affiliate: true });

test("'oven 2026' expands into every angle, no dangling fragments, best first", () => {
  assert.ok(cands.length >= 60, `got ${cands.length}`);
  const angles = new Set(cands.map((c) => c.angle));
  for (const a of ["numbers", "question", "adjective", "audience", "negative", "comparison", "format", "freshness", "pain"]) assert.ok(angles.has(a as never), a);
  assert.ok(!cands.some((c) => /\b(vs|for|with|to)$/.test(c.phrase)), "no 'oven vs' fragments");
  assert.ok(cands.some((c) => c.phrase === "best oven 2026"));
  assert.ok(cands[0].score >= cands[cands.length - 1].score);
  assert.equal(new Set(cands.map((c) => c.phrase)).size, cands.length, "no duplicates");
});

test("intent and type follow the research", () => {
  assert.equal(classifyIntent("best oven for small kitchens"), "commercial");
  assert.equal(classifyIntent("oven coupon"), "transactional");
  assert.equal(classifyIntent("how to clean an oven"), "informational");
  assert.equal(classifyType("oven"), "head");
  assert.equal(classifyType("why is my oven not heating"), "pain-point");
  assert.equal(classifyType("oven buying checklist"), "format");
  assert.equal(classifyType("best oven 2026"), "seasonal");
});

test("each platform gets its own keyword set", () => {
  const plan = planKeywords("oven 2026", ["pinterest", "carousel", "thread", "blog"], cands);
  const pin = plan.byPlatform.pinterest!, ig = plan.byPlatform.carousel!, x = plan.byPlatform.thread!, blog = plan.byPlatform.blog!;
  assert.ok(pin.secondary.length >= 5 && pin.hashtags.length === 0, "pins: phrases, no hashtags");
  assert.ok(ig.hashtags.length >= 3 && ig.hashtags.length <= 5, "insta: 3-5 hashtags");
  assert.ok(x.hashtags.length <= 2, "X: max 2 hashtags");
  assert.ok(blog.questions.length >= 3, "blog: FAQ questions");
  assert.ok(ig.primary.split(" ").length <= 5, "insta primary is short");
  assert.notEqual(pin.primary, "oven", "never a head term");
  assert.equal(toHashtag("best oven 2026"), "#bestoven2026");
});

test("variations lead with different keywords so they don't compete", () => {
  const a = pickForPlatform(cands, "pinterest", 0).primary;
  const b = pickForPlatform(cands, "pinterest", 1).primary;
  const c = pickForPlatform(cands, "pinterest", 2).primary;
  assert.equal(new Set([a, b, c]).size, 3, `${a} | ${b} | ${c}`);
});

test("research §4 extras: formats, seasons/life events, forum links", () => {
  for (const p of ["oven calculator", "oven spreadsheet", "best oven for christmas 2026", "best oven for a new home 2026", "oven wedding gift 2026"])
    assert.ok(cands.some((c) => c.phrase === p), p);
  assert.equal(classifyType("oven calculator"), "format");
  const links = forumLinks("best oven 2026");
  assert.ok(links[0].url.includes(encodeURIComponent("site:reddit.com best oven 2026")));
});

test("KGR maths", () => {
  assert.equal(kgr(20, 200).verdict, "Golden: write it now.");
  assert.equal(kgr(150, 200).verdict, "Possible: rank in time.");
  assert.match(kgr(10, 900).verdict, /doesn't apply/);
  assert.equal(kgr(1, 0).ratio, null);
});

test("briefs: one per output per variation, with a sized image prompt from a real layout", () => {
  const plan = planFromOptions("oven 2026", { ...DEFAULT_OPTIONS, outputs: ["pinterest", "carousel", "thread", "breakdown"] });
  const briefs = buildBriefs(plan, (p, v) => pickForPlatform(cands, p, v), 3);
  assert.equal(briefs.length, 9, "3 platforms × 3 variations, breakdown skipped");
  const pin = briefs.find((b) => b.id === "pinterest-v2")!;
  assert.deepEqual(pin.image!.size, { width: 1000, height: 1500, ratio: "2:3" });
  assert.ok(LAYOUTS.some((l) => l.id === pin.image!.layout.id));
  assert.ok(COLORS.some((c) => c.name === pin.image!.color_theme));
  assert.match(pin.image!.filename, /^[a-z0-9-]+-pinterest-v2\.png$/);
  assert.ok(pin.image!.prompt.includes("1000x1500"));
  const layoutsUsed = new Set(briefs.filter((b) => b.platform === "pinterest").map((b) => b.image!.layout.id));
  assert.equal(layoutsUsed.size, 3, "variations use different layouts");
  const edited = cleanBrief({ keywords: { primary: "best wall oven 2026" }, angle: "for renters", hack: true }, pin);
  assert.equal(edited.keywords.primary, "best wall oven 2026");
  assert.equal(edited.angle, "for renters");
  assert.equal((edited as Record<string, unknown>).hack, undefined);
});

test("SEO check catches a weak pin and passes a good blog", () => {
  assert.ok(mentions("The Best Ovens of 2026", "best oven 2026"), "plural tolerant");
  const kw = { primary: "best oven for small kitchens", secondary: ["compact oven", "countertop oven 2026"], hashtags: [], questions: [] };
  const weak = checkPin({ title: "Cooking ideas #kitchen", description: "Nice stuff.", altText: "a picture", keywords: [] }, kw);
  assert.ok(weak.filter((c) => !c.ok).length >= 3);
  const blog = checkBlog(
    {
      title: "Best Oven for Small Kitchens (2026)",
      slug: "best-oven-for-small-kitchens",
      metaDescription: "Looking for the best oven for small kitchens? We compare compact and countertop ovens.",
      markdown: "Finding the best oven for small kitchens is easier than it looks.\n\n## Compact oven picks\ntext\n## Countertop oven 2026 options\ntext\n## How we chose\ntext\n## Is a countertop oven worth it?\nYes, for most small kitchens.",
    },
    kw,
  );
  assert.ok(blog.every((c) => c.ok), JSON.stringify(blog.filter((c) => !c.ok)));
  const reports = seoReports({ checkBefore: "", pinterest: { title: "x", description: "", altText: "", keywords: [] } }, null, { pinterest: kw });
  assert.equal(reports.length, 1);
  assert.ok(reports[0].score < 50);
});
