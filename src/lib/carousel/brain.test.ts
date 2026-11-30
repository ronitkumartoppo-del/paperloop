import { test } from "node:test";
import assert from "node:assert/strict";
import { mergePlan, normalizePosts, planLocally, splitLinks } from "./brain.ts";

test("sorts YouTube links from article links", () => {
  const r = splitLinks("see https://youtu.be/abc123 and https://www.bbc.com/news/x. also https://www.youtube.com/watch?v=zz, ok");
  assert.deepEqual(r.youtube, ["https://youtu.be/abc123", "https://www.youtube.com/watch?v=zz"]);
  assert.deepEqual(r.articles, ["https://www.bbc.com/news/x"]);
});

test("guesses platforms from plain words", () => {
  assert.deepEqual(planLocally("pinterest pin and a reddit post about air fryers").outputs, ["pinterest", "reddit"]);
  assert.deepEqual(planLocally("write something about sleep").outputs, ["carousel", "pinterest", "thread"]);
  const yt = planLocally("make a carousel from https://youtu.be/abc");
  assert.deepEqual(yt.outputs, ["carousel"], "a pasted video is a source, not a request for a YouTube description");
  assert.equal(yt.findNews, false);
  assert.ok(planLocally("youtube description for my air fryer video").outputs.includes("youtube"));
  const fbi = planLocally("Pinterest pin and reddit post about the FBI data hack, calm tone");
  assert.equal(fbi.topic, "the FBI data hack");
  assert.match(fbi.tone, /^calm/);
  assert.equal(planLocally("affiliate pin for budget air fryers").affiliate, true);
});

test("the AI plan can't invent links or drop affiliate disclosure", () => {
  const local = planLocally("affiliate post about https://example.com/review");
  const merged = mergePlan(local, { topic: "Air fryers", outputs: ["blog", "nonsense"], affiliate: false, findNews: true, youtubeUrls: ["https://evil.example"] });
  assert.deepEqual(merged.outputs, ["blog"]);
  assert.equal(merged.affiliate, true);
  assert.equal(merged.findNews, false, "links were given, so no news search");
  assert.deepEqual(merged.youtubeUrls, []);
  assert.equal(mergePlan(local, "garbage"), local);
});

test("only asked-for, well-formed posts come back", () => {
  const posts = normalizePosts(
    {
      pinterest: { title: "Budget air fryers", description: "d", altText: "a", keywords: ["air fryer", 3] },
      thread: { tweets: ["x".repeat(400), ""] },
      reddit: { title: "r", body: "b", subreddits: ["/r/Cooking"] },
      blog: { title: "Best Air Fryers!", slug: "Best Air Fryers!!", metaDescription: "m", markdown: "## hi" },
    },
    ["pinterest", "thread", "blog"],
  );
  assert.deepEqual(posts.pinterest?.keywords, ["air fryer"]);
  assert.equal(posts.thread?.tweets.length, 1);
  assert.equal(posts.thread?.tweets[0].length, 280);
  assert.equal(posts.reddit, undefined, "reddit was not asked for");
  assert.equal(posts.blog?.slug, "best-air-fryers");
  assert.match(posts.checkBefore, /Read every post/);
});
