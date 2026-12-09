import { test } from "node:test";
import assert from "node:assert/strict";
import { checkTimes, cleanCompetitors, cleanVideos, engagement, groupComments, mergeRows, outlier, parseCount, parseDuration, parsePaste, postingPattern, rankVideos, velocity, type Competitor, type CVideo } from "./competitors.ts";

const c: Competitor = { id: "c1", platform: "instagram", handle: "@money", url: "https://instagram.com/money", createdAt: 1 };
const vid = (id: string, views: number | undefined, extra: Partial<CVideo> = {}): CVideo => ({ id, competitorId: "c1", url: `https://instagram.com/reel/${id}`, snapshots: views === undefined ? [] : [{ at: 1000, values: { views }, how: "manual" }], createdAt: 1, ...extra });

test("counts written the way apps show them", () => {
  assert.equal(parseCount("57,400"), 57400);
  assert.equal(parseCount("57.4K"), 57400);
  assert.equal(parseCount("1.2M"), 1200000);
  assert.equal(parseCount("3 lakh"), 300000);
  assert.equal(parseCount("n/a"), undefined);
  assert.equal(parseDuration("0:45"), 45);
  assert.equal(parseDuration("58s"), 58);
});

test("outlier compares a video with the creator's own usual views", () => {
  const vids = [vid("a", 10000), vid("b", 12000), vid("c", 8000), vid("d", 100000)];
  const o = outlier(vids[3], vids);
  assert.equal(o.value, 10); // 100K vs median 10K
  assert.equal(outlier(vid("x", 5), [vid("x", 5), vid("y", 6)]).value, null, "too few videos → no guess");
  assert.equal(outlier(vid("z", undefined), vids).value, null);
});

test("engagement never fills missing numbers with zero", () => {
  const full = engagement("instagram", { views: 100000, likes: 57400, comments: 283, shares: 2046, saves: 2975 });
  assert.equal(full.value, 62.7);
  assert.deepEqual(full.missing, []);
  const part = engagement("instagram", { views: 100000, likes: 5000, comments: 100 });
  assert.equal(part.value, 5.1);
  assert.deepEqual(part.missing, ["shares", "saves"]);
  assert.match(part.why, /Not counted/);
  assert.equal(engagement("youtube", { likes: 3 }).value, null);
});

test("velocity needs two looks", () => {
  const v = vid("a", 1000, { snapshots: [{ at: 0, values: { views: 1000 }, how: "manual" }, { at: 2 * 3600000, values: { views: 5000 }, how: "manual" }] });
  assert.equal(velocity(v).value, 2000);
  assert.equal(velocity(vid("b", 10)).value, null);
  const quick = vid("c", 1, { snapshots: [{ at: 0, values: { views: 1 }, how: "manual" }, { at: 60000, values: { views: 9999 }, how: "manual" }] });
  assert.equal(velocity(quick).value, null, "looks a minute apart are ignored");
});

test("pasting a table, then pasting again adds a new look instead of a duplicate", () => {
  const text = "url,views,likes,comments,shares,saves,published,duration\nhttps://instagram.com/reel/abc/?igsh=1,120K,5.1K,283,2046,2975,2026-12-01T13:30:00Z,0:45\nnot a link,1,2,3,4,5,,";
  const { rows, skipped } = parsePaste(text);
  assert.equal(rows.length, 1);
  assert.equal(skipped, 1);
  assert.equal(rows[0].views, 120000);
  assert.equal(rows[0].durationSec, 45);
  const first = mergeRows([], "c1", rows, "manual", 100);
  assert.equal(first.added, 1);
  const again = mergeRows(first.videos, "c1", parsePaste("https://www.instagram.com/reel/abc views 150k likes 6k").rows, "public", 200);
  assert.equal(again.added, 0);
  assert.equal(again.updated, 1);
  assert.equal(again.videos[0].snapshots.length, 2);
  assert.equal(again.videos[0].snapshots[1].values.views, 150000);
});

test("check times follow the creator's posting habit (IST)", () => {
  assert.deepEqual(checkTimes([]).times, ["10:00", "20:00"]);
  // 13:30 UTC = 19:00 IST
  const vids = ["a", "b", "c"].map((id) => vid(id, 100, { publishedAt: "2026-12-01T13:30:00Z" }));
  assert.equal(postingPattern(vids).byHour[19], 3);
  assert.deepEqual(checkTimes(vids).times, ["07:00", "21:00"]);
});

test("ranking puts the biggest outlier first", () => {
  const vids = [vid("a", 10000), vid("b", 12000), vid("c", 8000), vid("d", 90000)];
  assert.equal(rankVideos(vids, [c])[0].video.id, "d");
});

test("comments are sorted and repeated problems surface", () => {
  const g = groupComments([
    "How do I stop my salary disappearing?",
    "Thank you, so useful!",
    "My salary disappears by the 20th every month",
    "Same here, salary disappears on EMI",
    "This is wrong, misleading",
    "Great video",
    "Love this",
    "Best explanation",
    "salary disappears before rent",
  ]);
  assert.equal(g.questions.length, 1);
  assert.equal(g.complaints.length, 1);
  assert.ok(g.stories.length >= 2);
  assert.ok(g.repeated.some((r) => r.phrase === "salary disappears" && r.count >= 3));
  assert.equal(g.positiveShare, 80);
  assert.ok(!g.repeated.some((r) => r.phrase === "disappears"), "no single word that is already in a phrase");
});

test("saved data is cleaned", () => {
  const cs = cleanCompetitors([{ id: "c1", platform: "instagram", handle: "@a", followers: "12k" }, { id: "x", platform: "myspace", handle: "@b" }]);
  assert.equal(cs.length, 1);
  assert.equal(cs[0].followers, 12000);
  const vs = cleanVideos([{ id: "v", competitorId: "c1", url: "https://x", snapshots: [{ at: 1, values: { views: "2k", likes: "bad" }, how: "evil" }] }, { id: "w", competitorId: "gone", url: "https://y" }], cs);
  assert.equal(vs.length, 1);
  assert.deepEqual(vs[0].snapshots[0].values, { views: 2000 });
  assert.equal(vs[0].snapshots[0].how, "manual");
});
