import { createServerFn } from "@tanstack/react-start";
import { mergeSuggestions, parseAmazon, parseReddit, parseSuggest, planQueries, type RedditQuestion, type SourceId } from "./research.ts";

const UA = "Mozilla/5.0 (compatible; PaperloopResearch/1.0; personal use)";
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url, { headers: { "user-agent": UA, accept: "application/json" }, signal: AbortSignal.timeout(10_000) });
  if (res.status === 429) throw new Error("Asked too often; try again in a minute.");
  if (!res.ok) throw new Error(`Answered with an error (${res.status}).`);
  return JSON.parse(await res.text());
}

function friendly(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  return /fetch failed|ENOTFOUND|ECONN|abort|timed? ?out/i.test(m) ? "Can't reach it from this computer (works on the laptop)." : m.slice(0, 200);
}

const URLS: Record<Exclude<SourceId, "reddit">, (q: string) => string> = {
  google: (q) => `https://suggestqueries.google.com/complete/search?client=firefox&hl=en&q=${encodeURIComponent(q)}`,
  youtube: (q) => `https://suggestqueries.google.com/complete/search?client=firefox&ds=yt&hl=en&q=${encodeURIComponent(q)}`,
  amazon: (q) => `https://completion.amazon.com/api/2017/suggestions?mid=ATVPDKIKX0DER&alias=aps&prefix=${encodeURIComponent(q)}`,
};

/** Live suggestions from the chosen free sources, slowly (one request at a time, short pauses). */
export const liveResearch = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const o = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
    const seed = typeof o.seed === "string" ? o.seed.trim().slice(0, 80) : "";
    if (seed.length < 2) throw new Error("Type a topic first.");
    const all: SourceId[] = ["google", "youtube", "amazon", "reddit"];
    const sources = Array.isArray(o.sources) ? all.filter((s) => (o.sources as unknown[]).includes(s)) : ["google", "youtube", "reddit"];
    return { seed, sources: sources as SourceId[], depth: o.depth === "deep" ? ("deep" as const) : ("quick" as const) };
  })
  .handler(
    async ({ data }): Promise<{
      ok: true;
      phrases: { phrase: string; sources: SourceId[] }[];
      questions: RedditQuestion[];
      report: { source: SourceId; found: number; error?: string }[];
    }> => {
      const queries = planQueries(data.seed, data.depth);
      const lists: { source: SourceId; phrases: string[] }[] = [];
      const report: { source: SourceId; found: number; error?: string }[] = [];
      let questions: RedditQuestion[] = [];
      for (const source of data.sources) {
        if (source === "reddit") {
          try {
            questions = parseReddit(await getJson(`https://www.reddit.com/search.json?q=${encodeURIComponent(data.seed)}&sort=relevance&t=year&limit=50`));
            report.push({ source, found: questions.length });
          } catch (e) {
            report.push({ source, found: 0, error: friendly(e) });
          }
          continue;
        }
        const phrases: string[] = [];
        let error: string | undefined;
        for (const q of queries) {
          try {
            const raw = await getJson(URLS[source](q));
            phrases.push(...(source === "amazon" ? parseAmazon(raw) : parseSuggest(raw)));
          } catch (e) {
            error = friendly(e);
            break; // a blocked source stays blocked; don't hammer it
          }
          await wait(150);
        }
        lists.push({ source, phrases });
        report.push({ source, found: new Set(phrases).size, error });
      }
      return { ok: true, phrases: mergeSuggestions(lists, data.seed).slice(0, 200), questions, report };
    },
  );
