import { createServerFn } from "@tanstack/react-start";
import type { Article } from "./types.ts";

export type ArticleResult = { ok: true; article: Article } | { ok: false; error: string };

const MAX_BYTES = 3_000_000;
const MAX_TEXT = 8_000;
const MAX_REDIRECTS = 3;

export function isPrivateAddress(ip: string): boolean {
  let v4 = ip.toLowerCase().replace(/^\[|\]$/g, "").replace(/^::ffff:/, "");
  // IPv4-mapped in hex ("::ffff:7f00:1" = 127.0.0.1): how URLs and DNS write [::ffff:127.0.0.1].
  const hex = /^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(v4);
  if (hex && ip.toLowerCase().includes("::ffff:")) {
    const a = parseInt(hex[1], 16);
    const b = parseInt(hex[2], 16);
    v4 = `${a >> 8}.${a & 255}.${b >> 8}.${b & 255}`;
  }
  if (/^\d+\.\d+\.\d+\.\d+$/.test(v4)) {
    const [a, b] = v4.split(".").map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    );
  }
  const v6 = ip.toLowerCase();
  return v6 === "::" || v6 === "::1" || v6.startsWith("fc") || v6.startsWith("fd") || v6.startsWith("fe80");
}

async function assertPublicUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("That doesn't look like a link. Paste the full address, starting with https://");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Only web links (http or https) work.");
  if (url.username || url.password) throw new Error("Links with a login in them aren't allowed.");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new Error("That link points at a private address.");
  }
  const { lookup } = await import("node:dns/promises");
  const addresses = await lookup(host, { all: true }).catch(() => {
    throw new Error("Couldn't find that website. Check the link.");
  });
  if (addresses.length === 0 || addresses.some((a) => isPrivateAddress(a.address))) {
    throw new Error("That link points at a private address.");
  }
  return url;
}

async function fetchPage(start: string): Promise<{ html: string; finalUrl: string }> {
  let current = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const url = await assertPublicUrl(current);
    const res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(15_000),
      headers: {
        "user-agent": "Mozilla/5.0 (compatible; PaperloopReader/1.0)",
        accept: "text/html,application/xhtml+xml",
      },
    });
    if (res.status >= 300 && res.status < 400) {
      const next = res.headers.get("location");
      if (!next) throw new Error("The site redirected without saying where.");
      current = new URL(next, url).toString();
      continue;
    }
    if (res.status === 401 || res.status === 402 || res.status === 403) {
      throw new Error("The site blocked the reader, or the article is behind a paywall. Paste the key facts by hand.");
    }
    if (!res.ok) throw new Error(`The site answered with an error (${res.status}).`);
    const type = res.headers.get("content-type") ?? "";
    if (!type.includes("html")) throw new Error("That link isn't a web page (it may be a PDF or an image).");
    const length = Number(res.headers.get("content-length") ?? 0);
    if (length > MAX_BYTES) throw new Error("That page is too big to read.");
    const html = await res.text();
    if (html.length > MAX_BYTES) throw new Error("That page is too big to read.");
    return { html, finalUrl: url.toString() };
  }
  throw new Error("The link redirected too many times.");
}

function metaContent(doc: Document, names: string[]): string {
  for (const name of names) {
    const el = doc.querySelector(`meta[property="${name}"], meta[name="${name}"], meta[itemprop="${name}"]`);
    const value = el?.getAttribute("content")?.trim();
    if (value) return value;
  }
  return "";
}

function tidy(text: string): string {
  return text
    .replace(/\r/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n\s*\n+/g, "\n\n")
    .trim();
}

export async function readArticle(rawUrl: string): Promise<Article> {
  const { html, finalUrl } = await fetchPage(rawUrl.trim());
  return parseArticle(html, finalUrl);
}

export async function parseArticle(html: string, finalUrl: string): Promise<Article> {
  const [{ Readability }, { parseHTML }] = await Promise.all([
    import("@mozilla/readability"),
    import("linkedom"),
  ]);
  const { document } = parseHTML(html);
  const published = metaContent(document as unknown as Document, [
    "article:published_time",
    "og:published_time",
    "datePublished",
    "pubdate",
    "date",
  ]);
  const parsed = new Readability(document as unknown as Document).parse();
  const text = tidy(parsed?.textContent ?? "");
  if (!parsed || text.length < 200) {
    throw new Error("Couldn't find an article on that page. It may load with scripts or need a login.");
  }
  const site = parsed.siteName?.trim() || new URL(finalUrl).hostname.replace(/^www\./, "");
  return {
    url: finalUrl,
    title: tidy(parsed.title ?? "").slice(0, 300),
    site: site.slice(0, 80),
    byline: tidy(parsed.byline ?? "").slice(0, 120),
    published: (parsed.publishedTime?.trim() || published).slice(0, 40),
    text: text.slice(0, MAX_TEXT),
    truncated: text.length > MAX_TEXT,
    words: text.split(/\s+/).length,
  };
}

export const fetchArticle = createServerFn({ method: "POST" })
  .validator((input: unknown): { url: string } => {
    const url = input && typeof input === "object" ? (input as { url?: unknown }).url : undefined;
    if (typeof url !== "string" || url.trim().length < 8 || url.length > 2000) {
      throw new Error("Paste a full article link.");
    }
    return { url: url.trim() };
  })
  .handler(async ({ data }): Promise<ArticleResult> => {
    try {
      return { ok: true, article: await readArticle(data.url) };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Couldn't read that page.";
      return { ok: false, error: message.slice(0, 300) };
    }
  });
