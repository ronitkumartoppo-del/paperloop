import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanLook, contrast, mix, COMBOS, paletteVars, stopsOf, textOn } from "./looks.ts";

const base = { gradient: false, wash: false, customA: "#ff5a36", customB: "#8b5cf6" };

test("at least 20 unique combos with valid colours", () => {
  assert.ok(COMBOS.length >= 20);
  assert.equal(new Set(COMBOS.map((p) => p.id)).size, COMBOS.length);
  for (const p of COMBOS) for (const c of stopsOf(p)) assert.match(c, /^#[0-9a-f]{6}$/i, p.id);
});

test("text on buttons and tiles stays readable in every combo (plain and gradient)", () => {
  for (const p of COMBOS) {
    for (const gradient of [false, true]) {
      const v = paletteVars({ ...base, palette: p.id, gradient });
      const bgs = gradient ? stopsOf(p) : [p.a];
      const worst = Math.min(...bgs.map((bg) => contrast(v["--color-on-cobalt"], bg)));
      assert.ok(worst >= 2.5, `${p.id} gradient=${gradient}: ${worst.toFixed(2)}`);
      assert.ok(contrast(v["--tile-yellow-fg"], v["--studio-yellow"]) >= 4.5, `${p.id} yellow tile`);
      assert.ok(contrast(v["--tile-mint-fg"], v["--studio-mint"]) >= 4.5, `${p.id} mint tile`);
      assert.ok(contrast(v["--tile-blue-fg"], v["--studio-blue"]) >= 3, `${p.id} blue tile`);
    }
  }
});

test("small accent text is readable on light pages", () => {
  for (const c of COMBOS) {
    const v = paletteVars({ ...base, palette: c.id });
    assert.ok(contrast(v["--cobalt-ink"], "#ffffff") >= 4.5, c.id);
  }
  assert.equal(paletteVars({ ...base, palette: "acid" }, true)["--cobalt-ink"], undefined);
});

test("helpers", () => {
  assert.equal(mix("#000000", "#ffffff", 0.5), "#808080");
  assert.equal(textOn("#e6ff00"), "#111111");
  assert.equal(textOn("#111827"), "#ffffff");
  assert.deepEqual(paletteVars({ ...base, palette: "" }), {});
  assert.ok(paletteVars({ ...base, palette: "acid", gradient: true, wash: true })["--accent-grad"].includes("#ff2e63"));
  assert.ok(paletteVars({ ...base, palette: "custom", customA: "#123456", customB: "#abcdef" })["--color-cobalt"] === "#123456");
  assert.equal(cleanLook({ palette: "nope" }).palette, "");
  assert.equal(cleanLook({ palette: "aurora", gradient: true }).gradient, true);
});
