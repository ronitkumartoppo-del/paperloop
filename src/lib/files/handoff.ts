// "Make it in your own app" hand-off: Paperloop writes the prompt, you make the picture in ChatGPT / Grok / Gemini
// with your subscription, Paperloop picks the download up. Pure + tested.

export type SiteId = "chatgpt" | "grok" | "gemini";
export const HANDOFF_SITES: { id: SiteId; name: string; url: string; tip: string }[] = [
  { id: "chatgpt", name: "ChatGPT", url: "https://chatgpt.com/", tip: "Paste, send, then click the picture → download" },
  { id: "grok", name: "Grok", url: "https://grok.com/", tip: "Paste, send, then hover the picture → download" },
  { id: "gemini", name: "Gemini", url: "https://gemini.google.com/app", tip: "Paste, send, then click the picture → download (full size)" },
];

export const IMAGE_EXT = /\.(png|jpe?g|webp)$/i;
const PARTIAL = /\.(crdownload|part|tmp|download)$/i;

/** Prompt for a chat app: picture only, no words (Paperloop adds the headline), right shape. */
export function handoffPrompt(base: string, width: number, height: number): string {
  const g = (a: number, b: number): number => (b ? g(b, a % b) : a);
  const d = g(width, height) || 1;
  const shape = width === height ? "square" : width > height ? "landscape (wide)" : "portrait (tall)";
  return [
    `Create an image. ${base.trim()}`,
    `Aspect ratio ${width / d}:${height / d}, ${shape}.`,
    "IMPORTANT: no text, no letters, no words, no logos, no watermark anywhere in the image. Leave clean space for a headline.",
  ].join("\n");
}

export type FileInfo = { name: string; mtimeMs: number; size: number };

/** Newest finished image saved after `since` (ms). Ignores half-downloaded files and huge files. */
export function pickNewest(files: FileInfo[], since: number, maxBytes = 25 * 1024 * 1024): FileInfo | null {
  const ok = files.filter((f) => IMAGE_EXT.test(f.name) && !PARTIAL.test(f.name) && f.mtimeMs >= since && f.size > 0 && f.size <= maxBytes);
  ok.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return ok[0] ?? null;
}

export function mimeOf(name: string): string {
  const e = name.toLowerCase().split(".").pop();
  return e === "png" ? "image/png" : e === "webp" ? "image/webp" : "image/jpeg";
}
