import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy } from "lucide-react";
import { copyText, field, primaryBtn, quietBtn } from "@/components/paperloop/ui";
import { SendTo, useConnections } from "@/components/paperloop/connections";
import type { PublicConnection } from "@/lib/connect/vault.server";
import { fetchArticle } from "@/lib/carousel/article.functions";
import { planRequest, summarizeVideo, writePosts } from "@/lib/carousel/brain.functions";
import { runGemini } from "@/lib/carousel/gemini.functions";
import { fetchCoverage } from "@/lib/carousel/news.functions";
import { useDesk } from "@/lib/carousel/store";
import { MAX_SOURCES, PLATFORMS, type Article, type Plan, type Posts } from "@/lib/carousel/types";

type Step = { label: string; state: "run" | "ok" | "skip" | "err"; detail?: string };

const EXAMPLES = [
  "Pinterest pin + X thread about why moisturizer pills under sunscreen",
  "Turn this video into a carousel and a blog post: https://www.youtube.com/watch?v=…",
  "Latest news on the FBI data hack — carousel and Reddit post, calm tone",
];

export function AskTab({ activeModel }: { activeModel: string }) {
  const desk = useDesk();
  const plan = useServerFn(planRequest);
  const video = useServerFn(summarizeVideo);
  const read = useServerFn(fetchArticle);
  const find = useServerFn(fetchCoverage);
  const posts = useServerFn(writePosts);
  const carousel = useServerFn(runGemini);

  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [steps, setSteps] = useState<Step[]>([]);
  const [result, setResult] = useState<{ plan: Plan; sources: Article[]; posts: Posts | null } | null>(null);
  const apiKey = desk.apiKey.trim();

  function push(step: Step) {
    setSteps((s) => [...s, step]);
  }
  function finish(state: Step["state"], detail?: string) {
    setSteps((s) => s.map((x, i) => (i === s.length - 1 ? { ...x, state, detail: detail ?? x.detail } : x)));
  }

  async function run() {
    if (!apiKey) return;
    setBusy(true);
    setSteps([]);
    setResult(null);
    const auth = { apiKey, model: activeModel };
    try {
      // 1. Understand
      push({ label: "Understanding your request", state: "run" });
      const p = await plan({ data: { ...auth, text } });
      if (!p.ok) return finish("err", p.error);
      const thePlan = p.plan;
      finish("ok", (thePlan.understood || `Topic: ${thePlan.topic}`) + (p.usedAi ? "" : " (guessed without AI — check the key if this looks wrong)"));

      // 2. Gather sources
      const sources: Article[] = [];
      for (const url of thePlan.youtubeUrls) {
        push({ label: "Watching the YouTube video", state: "run" });
        const r = await video({ data: { ...auth, url } });
        if (r.ok) {
          sources.push(r.article);
          finish("ok", r.article.title);
        } else finish("err", r.error);
      }
      for (const url of thePlan.articleUrls) {
        push({ label: "Reading the article", state: "run" });
        const r = await read({ data: { url } });
        if (r.ok) {
          sources.push(r.article);
          finish("ok", `${r.article.site}: ${r.article.title}`);
        } else finish("err", r.error);
      }
      if (thePlan.findNews) {
        push({ label: "Searching news from the last 7 days", state: "run" });
        const r = await find({ data: { topic: thePlan.topic } });
        if (r.ok) {
          sources.push(...r.articles);
          finish("ok", `${r.articles.length} articles: ${r.articles.map((a) => a.site).join(", ")}`);
        } else finish("err", `${r.error} Carrying on without news.`);
      }
      const used = sources.slice(0, MAX_SOURCES);
      if (used.length === 0) push({ label: "No sources: writing general guidance, no news claims", state: "skip" });

      // 3. Carousel (goes to the Slides tab, with the fact check)
      if (thePlan.outputs.includes("carousel")) {
        push({ label: "Writing the carousel and fact check", state: "run" });
        const brief = {
          ...desk.brief,
          topic: thePlan.topic,
          niche: thePlan.niche || desk.brief.niche,
          voice: thePlan.tone || desk.brief.voice,
          format: thePlan.findNews ? ("news" as const) : ("breakdown" as const),
          sources: used,
        };
        const r = await carousel({
          data: { ...auth, mode: "compose", research: false, brief, memory: [] },
        });
        if (r.ok && r.kind === "deck") {
          desk.setBrief(brief);
          desk.setCurrent({ id: null, brief, deck: r.deck, source: "gemini" });
          finish("ok", `${r.deck.slides.length} slides, ${r.deck.facts?.length ?? 0} facts checked. Open the Slides tab.`);
        } else finish("err", r.ok ? "No carousel came back." : r.error);
      }

      // 4. Other platforms
      let written: Posts | null = null;
      if (thePlan.outputs.some((o) => o !== "carousel")) {
        push({ label: "Writing posts for each platform", state: "run" });
        const r = await posts({ data: { ...auth, plan: thePlan, sources: used } });
        if (r.ok) {
          written = r.posts;
          finish("ok");
        } else finish("err", r.error);
      }
      setResult({ plan: thePlan, sources: used, posts: written });
    } catch (e) {
      finish("err", e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display text-4xl italic leading-tight">What do you want to make?</h1>
        <p className="mt-2 max-w-xl text-muted">
          Say it in plain words. Paste YouTube or article links if you have them. Paperloop works out the plan, gathers
          the sources and writes a post for each platform.
        </p>
      </div>

      {!apiKey ? (
        <p className="rounded-2xl border border-line bg-mustard px-4 py-3 text-on-mustard">
          This needs a Gemini key. Paste it on the Brief tab (free from Google AI Studio), then come back.
        </p>
      ) : null}

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value.slice(0, 2000))}
        rows={4}
        aria-label="Your request"
        placeholder="e.g. Pinterest pin and X thread about the best budget air fryers, affiliate"
        className={field}
      />
      <div className="flex flex-wrap gap-2">
        {EXAMPLES.map((ex) => (
          <button key={ex} type="button" className={`${quietBtn} text-sm`} onClick={() => setText(ex)}>
            {ex.length > 48 ? `${ex.slice(0, 48)}…` : ex}
          </button>
        ))}
      </div>
      <button type="button" className={primaryBtn} disabled={busy || !apiKey || text.trim().length < 4} onClick={run}>
        {busy ? "Working…" : "Make it"}
      </button>

      {steps.length ? (
        <ol className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4" aria-live="polite">
          {steps.map((s, i) => (
            <li key={i} className="flex gap-3 text-sm">
              <span aria-hidden="true">{{ run: "⏳", ok: "✅", skip: "➖", err: "⚠️" }[s.state]}</span>
              <span>
                <span className="font-medium">{s.label}</span>
                {s.detail ? <span className="block text-muted">{s.detail}</span> : null}
              </span>
            </li>
          ))}
        </ol>
      ) : null}

      {result?.posts ? <PostCards posts={result.posts} /> : null}
      {result && result.plan.outputs.includes("carousel") ? (
        <button type="button" className={quietBtn} onClick={() => desk.setTab("slides")}>
          Open the carousel
        </button>
      ) : null}
    </div>
  );
}

function CopyBox({ title, text, connections }: { title: string; text: string; connections: PublicConnection[] }) {
  const [done, setDone] = useState(false);
  return (
    <section className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-medium">{title}</h2>
        <button
          type="button"
          className={`${quietBtn} min-h-9 text-sm`}
          onClick={async () => setDone(await copyText(text))}
        >
          {done ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
          {done ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap font-sans text-sm text-ink">{text}</pre>
      <SendTo text={text} connections={connections} />
    </section>
  );
}

const label = (id: string) => PLATFORMS.find((p) => p.id === id)?.label ?? id;

export function postsToText(posts: Posts): { id: string; text: string }[] {
  const out: { id: string; text: string }[] = [];
  if (posts.pinterest) {
    const p = posts.pinterest;
    out.push({ id: "pinterest", text: `${p.title}\n\n${p.description}\n\nAlt text: ${p.altText}\nKeywords: ${p.keywords.join(", ")}` });
  }
  if (posts.thread) out.push({ id: "thread", text: posts.thread.tweets.map((t, i) => `${i + 1}/ ${t}`).join("\n\n") });
  if (posts.reddit) {
    const r = posts.reddit;
    out.push({ id: "reddit", text: `${r.title}\n\n${r.body}\n\nSubreddits to consider: ${r.subreddits.map((x) => `r/${x}`).join(", ")}` });
  }
  if (posts.blog) {
    const b = posts.blog;
    out.push({ id: "blog", text: `# ${b.title}\nSlug: ${b.slug}\nMeta: ${b.metaDescription}\n\n${b.markdown}` });
  }
  if (posts.youtube) {
    const y = posts.youtube;
    out.push({ id: "youtube", text: `${y.title}\n\n${y.description}\n\nTags: ${y.tags.join(", ")}` });
  }
  return out;
}

function PostCards({ posts }: { posts: Posts }) {
  const items = postsToText(posts);
  const { list } = useConnections();
  return (
    <div className="flex flex-col gap-3">
      {posts.checkBefore ? (
        <p className="rounded-2xl border border-line bg-mustard px-4 py-3 text-sm text-on-mustard">
          <span className="font-medium">Check before posting: </span>
          {posts.checkBefore}
        </p>
      ) : null}
      {items.map((item) => (
        <CopyBox key={item.id} title={label(item.id)} text={item.text} connections={list} />
      ))}
    </div>
  );
}
