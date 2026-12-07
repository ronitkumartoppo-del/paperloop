import { createServerFn } from "@tanstack/react-start";
import { baseFolder, listDir, readText, saveNew } from "./folder.server";
import { newestFirst, stamped } from "./paths";

const MAX = 30 * 1024 * 1024;
const productDir = (product: string, sub: string) => ["Products", product, sub];

/** Save a whiteboard version into Products/<name>/board/ (a new file every time). */
export const saveBoard = createServerFn({ method: "POST" })
  .validator((d: { product: string; scene: string }) => ({ product: String(d.product ?? ""), scene: String(d.scene ?? "") }))
  .handler(async ({ data }) => {
    if (!data.scene || data.scene.length > MAX) return { ok: false as const, error: "Board is empty or too big (30 MB max)." };
    try {
      const file = await saveNew(productDir(data.product, "board"), stamped("board.excalidraw"), data.scene);
      return { ok: true as const, file };
    } catch (e) {
      return { ok: false as const, error: `Couldn't save to ${baseFolder()}: ${e instanceof Error ? e.message : "unknown"}` };
    }
  });

/** Load the newest saved board for a product. */
export const loadBoard = createServerFn({ method: "POST" })
  .validator((d: { product: string }) => ({ product: String(d.product ?? "") }))
  .handler(async ({ data }) => {
    const rel = productDir(data.product, "board");
    const names = newestFirst(await listDir(rel), "board", ".excalidraw");
    if (!names.length) return { ok: true as const, scene: null, versions: 0, folder: baseFolder() };
    return { ok: true as const, scene: await readText(rel, names[0]), versions: names.length, name: names[0], folder: baseFolder() };
  });

/** Save a text file (meeting notes, build plan …) into Products/<name>/<sub>/ as a new file. */
export const saveProductText = createServerFn({ method: "POST" })
  .validator((d: { product: string; sub: string; name: string; text: string }) => ({
    product: String(d.product ?? ""),
    sub: String(d.sub ?? "notes"),
    name: String(d.name ?? "notes.md"),
    text: String(d.text ?? "").slice(0, 2_000_000),
  }))
  .handler(async ({ data }) => {
    try {
      const file = await saveNew(productDir(data.product, data.sub), stamped(data.name), data.text);
      return { ok: true as const, file };
    } catch (e) {
      return { ok: false as const, error: `Couldn't save to ${baseFolder()}: ${e instanceof Error ? e.message : "unknown"}` };
    }
  });

/** Save a text file into a top-level Paperloop folder (e.g. "Planning board"), always as a new file. */
export const saveFolderText = createServerFn({ method: "POST" })
  .validator((d: { folder: string; name: string; text: string }) => ({
    folder: String(d.folder ?? "Notes"),
    name: String(d.name ?? "notes.txt"),
    text: String(d.text ?? "").slice(0, 2_000_000),
  }))
  .handler(async ({ data }) => {
    try {
      const file = await saveNew([data.folder], stamped(data.name), data.text);
      return { ok: true as const, file };
    } catch (e) {
      return { ok: false as const, error: `Couldn't save to ${baseFolder()}: ${e instanceof Error ? e.message : "unknown"}` };
    }
  });
