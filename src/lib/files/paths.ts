// Pure helpers for the laptop folder (tested). No fs here so tests and the browser can import it.

/** Folder-safe name: letters, numbers, spaces, dashes. Never empty, never ".." tricks. */
export function safeName(raw: string, fallback = "untitled"): string {
  const s = String(raw ?? "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9 _.-]+/g, " ")
    .replace(/\.{2,}/g, ".")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[.\s-]+|[.\s]+$/g, "")
    .slice(0, 80);
  return s || fallback;
}

/** Sub-folder path like "Products/Oven Planner/board" with each part made safe. */
export function safeRelDir(parts: string[]): string {
  return parts.map((p) => safeName(p)).join("/");
}

/** "board.excalidraw" → "board-2026-12-02-1930.excalidraw" (local time, minutes). */
export function stamped(name: string, d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const st = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
  const dot = name.lastIndexOf(".");
  return dot > 0 ? `${name.slice(0, dot)}-${st}${name.slice(dot)}` : `${name}-${st}`;
}

/** Never overwrite: if the name is taken, add -2, -3 … before the extension. */
export function freeName(name: string, taken: Set<string>): string {
  if (!taken.has(name)) return name;
  const dot = name.lastIndexOf(".");
  const base = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : "";
  for (let i = 2; i < 10000; i++) {
    const n = `${base}-${i}${ext}`;
    if (!taken.has(n)) return n;
  }
  throw new Error("Too many files with this name.");
}

/** Newest version first: stamped names sort by time; plain name counts as oldest. */
export function newestFirst(names: string[], prefix: string, ext: string): string[] {
  // Compare without the extension so "x-1114-2" (saved second) beats "x-1114"; -10 beats -9.
  const key = (n: string) => n.slice(0, -ext.length || undefined).replace(/-(\d+)$/, (_m, d: string) => (d.length >= 4 ? `-${d}` : `-${d.padStart(3, "0")}`));
  return names.filter((n) => n.startsWith(prefix) && n.endsWith(ext)).sort((a, b) => (key(a) < key(b) ? 1 : key(a) > key(b) ? -1 : 0));
}
