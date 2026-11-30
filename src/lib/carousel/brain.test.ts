import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BUILT_IN_RECIPES,
  cleanOptions,
  costHint,
  guessOptions,
  mergePlan,
  normalizePosts,
  normalizeReport,
  planFromOptions,
  planLocally,
  splitLinks,
  topicFrom,
} from "./brain.ts";
import { DEFAULT_OPTIONS, wantsNews } from "./types.ts";
import { TEMPLATES, templateFor } from "./templates.ts";

test("sorts YouTube links from article links", () => {
  const r = splitLinks("see https://youtu.be/abc123 and https://www.bbc.com/news/x. also https://www.youtube.com/watch?v=zz, ok");
  assert.deepEqual(r.youtube, ["https://youtu.be/abc123", "https://www.youtube.com/watch?v=zz"]);
  assert.deepEqual(r.articles, ["https://www.bbc.com/news/x"]);
});

test("guesses outputs, tone, language and affiliate from plain words", () => {
  assert.deepEqual(guessOptions("pinterest pin and a reddit post about air fryers").outputs, ["pinterest", "reddit"]);
  assert.deepEqual(guessOptions("write something about sleep").outputs, DEFAULT_OPTIONS.outputs);
  assert.deepEqual(guessOptions("shorts script about protein").outputs, ["shortScript"]);
  assert.deepEqual(guessOptions("ad script for my blender").outputs, ["adScript"]);
  assert.deepEqual(guessOptions("break down this video https://youtu.be/x").outputs, ["breakdown"]);
  const g = guessOptions("affiliate pin about air fryers, funny tone, in Hinglish");
  assert.equal(g.tone, "Funny");
  assert.equal(g.language, "Hinglish");
  assert.equal(g.affiliate, true);
  assert.equal(topicFrom("Pinterest pin and reddit post about the FBI data hack, calm tone"), "the FBI data hack");
});

test("you get exactly the platforms you name; 'all' means posts, not video", () => {
  assert.deepEqual(guessOptions("for budget air fryers I want X, insta, blog").outputs.sort(), ["blog", "carousel", "thread"]);
  const all = guessOptions("budget air fryers, all of it").outputs;
  assert.deepEqual([...all].sort(), ["blog", "carousel", "pinterest", "reddit", "thread"]);
  assert.ok(!all.includes("ytScript") && !all.includes("shortScript"), "no video scripts unless asked");
  const withVideo = guessOptions("all platforms plus a youtube script").outputs;
  assert.ok(withVideo.includes("ytScript") && withVideo.includes("blog"));
  assert.deepEqual(guessOptions("insta reel script about protein").outputs, ["shortScript"]);
  assert.ok(!BUILT_IN_RECIPES.some((r) => r.id === "everything"));
});

test("templates: defaults, choices and unknown ids", () => {
  assert.equal(templateFor("blog", undefined).name, "How-to guide");
  assert.equal(templateFor("blog", "roundup").name, "Product roundup (affiliate)");
  assert.equal(templateFor("blog", "nope").name, "How-to guide");
  assert.deepEqual(cleanOptions({ templates: { blog: "versus", thread: "fake", hack: "x" } }).templates, { blog: "versus" });
  for (const [kind, list] of Object.entries(TEMPLATES)) assert.ok(list.length >= 1, kind);
});

test("dropdowns decide whether news is searched", () => {
  const withLink = planFromOptions("carousel from https://youtu.be/abc", DEFAULT_OPTIONS);
  assert.equal(wantsNews(withLink), false, "auto + a link = no news search");
  assert.equal(wantsNews(planFromOptions("sleep tips", DEFAULT_OPTIONS)), true);
  assert.equal(wantsNews(planFromOptions("sleep tips", { ...DEFAULT_OPTIONS, sources: "none" })), false);
  assert.equal(wantsNews(planFromOptions("sleep tips", { ...DEFAULT_OPTIONS, articles: 0 })), false);
  assert.equal(wantsNews(planFromOptions("x https://bbc.com/a", { ...DEFAULT_OPTIONS, sources: "news" })), true);
});

test("the AI can't invent links, drop affiliate, or pick unknown values", () => {
  const local = planLocally("affiliate post about https://example.com/review");
  const merged = mergePlan(local, { topic: "Air fryers", outputs: ["blog", "nonsense"], tone: "angry", style: "listicle", affiliate: false, findNews: true, youtubeUrls: ["https://evil.example"] });
  assert.deepEqual(merged.outputs, ["blog"]);
  assert.equal(merged.affiliate, true);
  assert.equal(merged.tone, local.tone, "unknown tone ignored");
  assert.equal(merged.style, "Listicle");
  assert.equal(merged.sources, local.sources, "links were given, so no news search");
  assert.deepEqual(merged.youtubeUrls, []);
  assert.equal(mergePlan(local, "garbage"), local);
});

test("saved options are clamped to allowed values", () => {
  const o = cleanOptions({ outputs: ["blog", "hack"], articles: 99, daysBack: 5, factCheck: "maybe", length: "huge" });
  assert.deepEqual(o.outputs, ["blog"]);
  assert.equal(o.articles, 6);
  assert.equal(o.daysBack, 7);
  assert.equal(o.factCheck, "normal");
  assert.equal(o.length, "medium");
  assert.deepEqual(cleanOptions(null), DEFAULT_OPTIONS);
  for (const r of BUILT_IN_RECIPES) assert.deepEqual(cleanOptions(r.options), r.options, r.name);
});

test("cost hint: no sources is cheap, many articles is not", () => {
  assert.equal(costHint(planFromOptions("tips", { ...DEFAULT_OPTIONS, sources: "none", outputs: ["pinterest"] })).level, "low");
  assert.equal(costHint(planFromOptions("tips", { ...DEFAULT_OPTIONS, articles: 6 })).level, "high");
  const study = BUILT_IN_RECIPES.find((r) => r.id === "study-video")!.options;
  assert.equal(costHint(planFromOptions("https://youtu.be/x", study)).calls, 1, "breakdown only = one call");
});

test("only asked-for, well-formed posts and scripts come back", () => {
  const posts = normalizePosts(
    {
      pinterest: { title: "Budget air fryers", description: "d", altText: "a", keywords: ["air fryer", 3] },
      thread: { tweets: ["x".repeat(400), ""] },
      reddit: { title: "r", body: "b", subreddits: ["/r/Cooking"] },
      blog: { title: "Best Air Fryers!", slug: "Best Air Fryers!!", metaDescription: "m", markdown: "## hi" },
      shortScript: { hook: "Stop!", beats: [{ time: "0-3s", line: "Line", onScreen: "TEXT" }, "bad"], cta: "Follow", caption: "c" },
      adScript: { hookVariants: ["a", "b"], beats: [], cta: "Buy" },
    },
    ["pinterest", "thread", "blog", "shortScript", "adScript"],
  );
  assert.deepEqual(posts.pinterest?.keywords, ["air fryer"]);
  assert.equal(posts.thread?.tweets[0].length, 280);
  assert.equal(posts.reddit, undefined, "reddit was not asked for");
  assert.equal(posts.blog?.slug, "best-air-fryers");
  assert.equal(posts.shortScript?.beats.length, 1);
  assert.equal(posts.adScript, undefined, "an ad script with no beats is dropped");
});

test("breakdown report is cleaned, and an empty one is an error", () => {
  const r = normalizeReport({
    title: "How I edit",
    hook: { seconds: "0:00-0:05", text: "You're editing wrong", type: "bold claim", why: "challenges the viewer" },
    structure: [{ time: "0:05-1:00", section: "Problem", purpose: "shows the pain" }, null],
    keywords: [{ word: "edit", count: "12" }],
    ctas: ["Subscribe at 8:10"],
  });
  assert.equal(r.structure.length, 1);
  assert.equal(r.keywords[0].word, "edit");
  assert.throws(() => normalizeReport({ title: "x" }), /couldn't break down/);
});
