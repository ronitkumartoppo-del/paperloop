import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanTracks, creditFor, isNcs, ncsCredit, withMusicCredit, MUSIC_HEADING } from "./music.ts";

const song = { title: "Fearless pt.II", artist: "Lost Sky", link: "https://ncs.io/Fearless2" };

test("NCS credit has track, NCS line and link", () => {
  const c = ncsCredit(song);
  assert.match(c, /Track: Lost Sky - Fearless pt\.II \[NCS Release\]/);
  assert.match(c, /NoCopyrightSounds/);
  assert.match(c, /https:\/\/ncs\.io\/Fearless2/);
  assert.equal(isNcs(song), true);
});

test("non-NCS link gets a plain credit", () => {
  const c = creditFor({ title: "Calm", artist: "Someone", link: "https://example.com/calm" });
  assert.equal(c, "Music: Someone - Calm\nhttps://example.com/calm");
});

test("credit is added once, at the end", () => {
  const one = withMusicCredit("Great video.\nChapters below.", [song]);
  assert.ok(one.startsWith("Great video."));
  assert.ok(one.includes(MUSIC_HEADING));
  assert.equal(withMusicCredit(one, [song]), one);
  assert.equal(withMusicCredit("Same", []), "Same");
});

test("tracks are cleaned: bad links dropped, missing names refused", () => {
  const t = cleanTracks([
    { title: " A ", artist: "B", link: "javascript:alert(1)" },
    { title: "", artist: "X", link: "https://ncs.io/x" },
    { title: "C", artist: "D", link: "ncs.io/c" },
    "junk",
  ]);
  assert.equal(t.length, 2);
  assert.equal(t[0].link, "");
  assert.equal(t[1].link, "https://ncs.io/c");
});
