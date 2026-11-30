import { test } from "node:test";
import assert from "node:assert/strict";
import { buildQuery, pickCandidates } from "./news.functions.ts";
import { normalizeDeck } from "./compose.ts";
import { buildUserPrompt } from "./prompt.ts";
import { DEFAULT_BRIEF, type Article } from "./types.ts";

test("headline becomes a short keyword search", () => {
  assert.equal(buildQuery("The FBI crime intelligence center was reportedly hacked again"), "fbi crime intelligence center hacked");
  assert.equal(buildQuery("Why is it?"), "");
});

test("keeps one article per website", () => {
  const raw = {
    articles: [
      { url: "https://www.bbc.com/a", domain: "bbc.com", title: "A" },
      { url: "https://bbc.com/b", domain: "bbc.com", title: "B" },
      { url: "https://reuters.com/c", domain: "reuters.com", title: "C" },
      { url: "javascript:alert(1)", domain: "evil.com" },
      { url: "https://apnews.com/d", title: "D" },
    ],
  };
  const out = pickCandidates(raw, 10);
  assert.deepEqual(out.map((c) => c.domain), ["bbc.com", "reuters.com", "apnews.com"]);
  assert.equal(pickCandidates(raw, 2).length, 2);
  assert.deepEqual(pickCandidates("garbage", 5), []);
});

test("facts table is read and an 'agreed' fact needs two outlets", () => {
  const deck = normalizeDeck(
    {
      slides: [1, 2, 3, 4].map((n) => ({ title: `Slide ${n}`, kicker: "k", body: "b" })),
      caption: "cap",
      facts: [
        { claim: "Hack confirmed Tuesday", sources: ["Reuters", "BBC"], status: "agreed" },
        { claim: "2 million records", sources: ["Blog"], status: "agreed" },
        { claim: "Attacker unknown vs named", sources: ["A", "B"], status: "conflict" },
        { claim: "", sources: [] },
      ],
    },
    7,
  );
  assert.deepEqual(deck.facts?.map((f) => f.status), ["agreed", "single", "conflict"]);
});

test("every source article goes into the prompt, split fairly", () => {
  const art = (site: string, len: number): Article => ({
    url: `https://${site}/x`, title: site, site, byline: "", published: "", text: site.toUpperCase().repeat(len), truncated: false, words: 1,
  });
  const brief = { ...DEFAULT_BRIEF, topic: "Test topic", sources: [art("one.com", 20000), art("two.com", 10)] };
  const prompt = buildUserPrompt(brief, [], false);
  assert.match(prompt, /ARTICLE 1 \| one\.com/);
  assert.match(prompt, /ARTICLE 2 \| two\.com/);
  assert.match(prompt, /cut short/);
  assert.ok(prompt.length < 40_000);
});
