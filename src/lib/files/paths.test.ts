import { test } from "node:test";
import assert from "node:assert/strict";
import { freeName, newestFirst, safeName, safeRelDir, stamped } from "./paths.ts";

test("safeName blocks path tricks and odd characters", () => {
  assert.equal(safeName("../../etc/passwd"), "etc passwd");
  assert.equal(safeName("Oven Planner: 2026!"), "Oven Planner 2026");
  assert.equal(safeName("   "), "untitled");
  assert.equal(safeRelDir(["Products", "..", "a/b"]), "Products/untitled/a b");
});

test("stamped and freeName never overwrite", () => {
  const d = new Date(2026, 11, 2, 19, 5);
  assert.equal(stamped("board.excalidraw", d), "board-2026-12-02-1905.excalidraw");
  assert.equal(freeName("a.md", new Set(["a.md", "a-2.md"])), "a-3.md");
  assert.equal(freeName("b.md", new Set()), "b.md");
});

test("newestFirst sorts stamped versions", () => {
  const n = newestFirst(["board-2026-12-01-0900.excalidraw", "x.png", "board-2026-12-02-1905.excalidraw"], "board", ".excalidraw");
  assert.deepEqual(n, ["board-2026-12-02-1905.excalidraw", "board-2026-12-01-0900.excalidraw"]);
  const same = newestFirst(["b-2026-12-02-1114.x", "b-2026-12-02-1114-2.x", "b-2026-12-02-1114-10.x", "b-2026-12-02-1114-9.x"], "b", ".x");
  assert.deepEqual(same, ["b-2026-12-02-1114-10.x", "b-2026-12-02-1114-9.x", "b-2026-12-02-1114-2.x", "b-2026-12-02-1114.x"]);
});
