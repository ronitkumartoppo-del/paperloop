import { createServerFn } from "@tanstack/react-start";
import { readArticle } from "./article.functions.ts";
import { MAX_SOURCES, type Article } from "./types.ts";

export type Candidate = { url: string; title: string; domain: string; seen: string };
export type CoverageResult =
  | { ok: true; articles: Article[]; skipped: { url: string; reason: string }[]; query: string }
  | { ok: false; error: string };

const STOP = new Set(
  "the a an and or but of to in on for with at by from as is are was were be been it its this that these those why how what when who which into over after before about again says said report reportedly new".split(
    " ",
  ),
);

/** Turn a headline into a short keyword search the news index understands. */
export function buildQuery(topic: string): string {
  const words = topic
    .toLowerCase()
    .replace(/[^a-z0-9\s'-]/g, " ")
    .split(/\s+/)
    .map((w) => w.replace(/^['-]+|['-]+$/g, ""))
    .filter((w) => w.length >= 3 && !STOP.has(w));
  const unique = [...new Set(words)].slice(0, 6);
  return unique.join(" ");
}

/** Read GDELT's article list and keep one article per website. */
export function pickCandidates(raw: unknown, limit: number): Candidate[] {
  const list =
    raw && typeof raw === "object" && Array.isArray((raw as { articles?: unknown }).articles)
      ? ((raw as { articles: unknown[] }).articles as Record<string, unknown>[])
      : [];
  const seen = new Set<string>();
  const out: Candidate[] = [];
  for (const item of list) {
    const url = typeof item.url === "string" ? item.url : "";
    if (!/^https?:\/\//.test(url)) continue;
    let domain = typeof item.domain === "string" ? item.domain : "";
    try {
      domain = domain || new URL(url).hostname;
    } catch {
      continue;
    }
    domain = domain.replace(/^www\./, "").toLowerCase();
    if (seen.has(domain)) continue;
    seen.add(domain);
    out.push({
      url,
      domain,
      title: typeof item.title === "string" ? item.title : "",
      seen: typeof item.seendate === "string" ? item.seendate : "",
    });
    if (out.length >= limit) break;
  }
  return out;
}

async function searchNews(query: string, days: number, limit: number): Promise<Candidate[]> {
  const params = new URLSearchParams({
    query: `${query} sourcelang:english`,
    mode: "artlist",
    format: "json",
    maxrecords: "40",
    timespan: `${days}d`,
    sort: "hybridrel",
  });
  const res = await fetch(`https://api.gdeltproject.org/api/v2/doc/doc?${params}`, {
    signal: AbortSignal.timeout(20_000),
    headers: { "user-agent": "PaperloopReader/1.0" },
  }).catch(() => {
    throw new Error("Couldn't reach the news search. Check your connection, or try again in a minute.");
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`The news search answered with an error (${res.status}).`);
  let data: unknown;
  try {
    data = JSON.parse(body);
  } catch {
    // GDELT answers in plain text when the search words are too short or too common.
    throw new Error("The news search didn't understand that headline. Try more specific words.");
  }
  // Ask for spares: some sites will block the reader or be paywalled.
  return pickCandidates(data, limit * 2);
}

export async function findCoverage(
  topic: string,
  { limit = MAX_SOURCES, days = 7 }: { limit?: number; days?: number } = {},
): Promise<Omit<Extract<CoverageResult, { ok: true }>, "ok">> {
  const query = buildQuery(topic);
  if (query.split(" ").length < 2) throw new Error("Add a more specific headline: at least two real words.");
  const candidates = await searchNews(query, days, limit);
  if (candidates.length === 0) throw new Error(`No coverage found from the last ${days} days. Try different words.`);

  const settled = await Promise.allSettled(candidates.map((c) => readArticle(c.url)));
  const articles: Article[] = [];
  const skipped: { url: string; reason: string }[] = [];
  settled.forEach((r, i) => {
    if (r.status === "fulfilled" && articles.length < limit) articles.push(r.value);
    else if (r.status === "rejected") {
      skipped.push({ url: candidates[i].url, reason: r.reason instanceof Error ? r.reason.message : "Unreadable" });
    }
  });
  if (articles.length === 0) throw new Error("Found coverage, but every site blocked the reader. Paste links by hand.");
  return { articles, skipped: skipped.slice(0, 8), query };
}

export const fetchCoverage = createServerFn({ method: "POST" })
  .validator((input: unknown): { topic: string; limit: number; days: number } => {
    const o = (input && typeof input === "object" ? input : {}) as { topic?: unknown; limit?: unknown; days?: unknown };
    if (typeof o.topic !== "string" || o.topic.trim().length < 4) throw new Error("Add a headline first.");
    const limit = typeof o.limit === "number" ? Math.min(MAX_SOURCES, Math.max(1, Math.round(o.limit))) : MAX_SOURCES;
    const days = [1, 3, 7, 30].includes(o.days as number) ? (o.days as number) : 7;
    return { topic: o.topic.trim().slice(0, 300), limit, days };
  })
  .handler(async ({ data }): Promise<CoverageResult> => {
    try {
      return { ok: true, ...(await findCoverage(data.topic, { limit: data.limit, days: data.days })) };
    } catch (error) {
      return { ok: false, error: (error instanceof Error ? error.message : "News search failed.").slice(0, 300) };
    }
  });
