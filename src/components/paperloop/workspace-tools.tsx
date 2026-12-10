import { useMemo, useState, type ReactNode } from "react";
import { Meeting } from "./meeting";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, Download } from "lucide-react";
import { Panel, Stat } from "@/components/paperloop/ws-ui";
import { SlideCanvas } from "@/components/paperloop/slide-canvas";
import { composeImage, downloadDataUrl } from "@/components/paperloop/compose-image";
import { copyText, field, quietBtn } from "@/components/paperloop/ui";
import { runTool } from "@/lib/carousel/tools.functions";
import { makeImage } from "@/lib/carousel/media.functions";
import { aiImagePrompt, COLOR_HEX, type ImagePrompt } from "@/lib/carousel/brief";
import { expandKeywords, pickForPlatform, toHashtag } from "@/lib/carousel/keywords";
import { appsPayload, authPayload, canRunTools, useDesk, type Product } from "@/lib/carousel/store";
import { blueskyCheck, snapCheck, tumblrCheck } from "@/lib/carousel/workspaces";
import { cleanTrack, creditFor, MUSIC_HEADING } from "@/lib/carousel/music";
import { assetRules, CHANNELS, writerRules, type ChannelId } from "@/lib/carousel/rulebook";
import {
  REVIEW_CHECKLIST,
  STAGES,
  amazonTagLink,
  packKdpKeywords,
  productVerdict,
  redditCheck,
  scoreTitle,
  splitThread,
  upcomingMoments,
  utmLink,
  workspaceDef,
  type WorkspaceId,
} from "@/lib/carousel/workspaces";

type ToolResult = Record<string, string | string[] | Record<string, string>[]>;

const btn = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-cobalt px-4 text-sm font-semibold text-on-cobalt disabled:opacity-50";
const COLORS = Object.keys(COLOR_HEX);

/** Call a named AI tool with the owner's keys. */
function useTool() {
  const desk = useDesk();
  const call = useServerFn(runTool);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  async function run(tool: string, input: Record<string, string>): Promise<ToolResult | null> {
    setBusy(tool);
    setError("");
    const r = await call({ data: { ...authPayload(desk, desk.customModel.trim() || desk.model), ...appsPayload(desk), tool, input } }).catch((e: unknown) => ({
      ok: false as const,
      error: e instanceof Error ? e.message : "Failed.",
    }));
    setBusy("");
    if (!r.ok) {
      setError(r.error);
      return null;
    }
    desk.trackTool(r);
    if (r.note) setError(r.note);
    return r.result;
  }
  return { run, busy, error, ready: canRunTools(desk) };
}

const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const rows = (v: unknown): Record<string, string>[] => (Array.isArray(v) ? v.filter((x): x is Record<string, string> => !!x && typeof x === "object") : []);
const str = (v: unknown): string => (typeof v === "string" ? v : "");

function Err({ text }: { text: string }) {
  return text ? <p className="rounded-md bg-bg p-3 text-sm text-clay">{text}</p> : null;
}
function NeedKey({ ready }: { ready: boolean }) {
  return ready ? null : <p className="rounded-md bg-mustard p-3 text-sm text-on-mustard">Add a Gemini, Groq or NVIDIA key (Brief tab) for the AI parts. The free parts work without one.</p>;
}
function CopyBtn({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className={`${quietBtn} min-h-8 px-3 text-[0.75rem]`} onClick={async () => setDone(await copyText(text))}>
      {done ? <Check className="size-3.5" /> : <Copy className="size-3.5" />} {done ? "Copied" : label}
    </button>
  );
}

/** Build an ImagePrompt for the poster maker without a brief. */
function posterSpec(purpose: string, width: number, height: number, headline: string, sub: string, color: string): ImagePrompt {
  const slug = headline.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "design";
  const g = (a: number, b: number): number => (b ? g(b, a % b) : a);
  const d = g(width, height);
  return {
    purpose,
    size: { width, height, ratio: `${width / d}:${height / d}` },
    layout: { id: "SC-016", name: "Minimalist Big-Type Accent Card", instructions: "Big headline, generous space." },
    color_theme: color,
    subject: headline,
    text_on_image: [headline, sub].filter(Boolean),
    composition: "Big headline, generous space.",
    style: "Clean flat editorial illustration",
    constraints: [],
    alt_text: `${headline}${sub ? ` — ${sub}` : ""}`.slice(0, 180),
    filename: `${slug}-${width}x${height}.png`,
    prompt: `${purpose}, ${width}x${height}. Subject: ${headline}. Theme colour: ${color}. No text in the image.`,
  };
}

/** Headline + colour → finished image at an exact size. Free design, or NVIDIA picture + headline. */
function PosterMaker({ ws, purpose, width, height, kind, start = "", hint }: { ws: WorkspaceId; purpose: string; width: number; height: number; kind: string; start?: string; hint?: string }) {
  const desk = useDesk();
  const make = useServerFn(makeImage);
  const [headline, setHeadline] = useState(start);
  const [sub, setSub] = useState("");
  const [color, setColor] = useState(COLORS[0]);
  const [src, setSrc] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const spec = posterSpec(purpose, width, height, headline || "Your headline", sub, color);
  const hasNim = desk.nimKey.trim().length >= 10;

  async function draw(ai: boolean) {
    setBusy(true);
    setErr("");
    try {
      if (ai) {
        const r = await make({ data: { nimKey: desk.nimKey, prompt: aiImagePrompt(spec), width, height } });
        if (!r.ok) throw new Error(r.error);
        desk.trackImage();
        setSrc(await composeImage(spec, r.dataUrl, { handle: desk.brief.handle }));
      } else setSrc(await composeImage(spec, undefined, { handle: desk.brief.handle }));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not draw.");
    }
    setBusy(false);
  }

  return (
    <div className="flex flex-col gap-3">
      {hint ? <p className="text-sm text-muted">{hint}</p> : null}
      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <input className={`${field} py-2 text-sm`} value={headline} onChange={(e) => setHeadline(e.target.value.slice(0, 80))} placeholder="Headline (2-6 words works best)" aria-label="Headline" />
        <input className={`${field} py-2 text-sm`} value={sub} onChange={(e) => setSub(e.target.value.slice(0, 80))} placeholder="Small line (optional)" aria-label="Small line" />
        <select className={`${field} py-2 text-sm`} value={color} onChange={(e) => setColor(e.target.value)} aria-label="Colour">
          {COLORS.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={btn} disabled={busy || !headline.trim()} onClick={() => draw(false)}>
          Draw design (free)
        </button>
        <button type="button" className={`${quietBtn} min-h-10 text-sm`} disabled={busy || !headline.trim() || !hasNim} onClick={() => draw(true)} title={hasNim ? "" : "Add an NVIDIA key"}>
          {busy ? "Making…" : "With AI picture (NVIDIA)"}
        </button>
        {src ? (
          <>
            <button type="button" className={`${quietBtn} min-h-10 text-sm`} onClick={() => downloadDataUrl(src, spec.filename)}>
              <Download className="size-4" /> Download
            </button>
            <button
              type="button"
              className={`${quietBtn} min-h-10 text-sm`}
              onClick={() => desk.addWork([{ ws, kind, title: headline, body: `${headline}\n${sub}\nFile: ${spec.filename}\nAlt: ${spec.alt_text}\nSize: ${width}×${height}` }])}
            >
              Save to library
            </button>
          </>
        ) : null}
      </div>
      <Err text={err} />
      <div className="grid place-items-center overflow-hidden rounded-md border border-dashed border-line bg-bg" style={{ aspectRatio: `${width} / ${height}`, maxHeight: 420 }}>
        {src ? <img src={src} alt={spec.alt_text} className="h-full w-full object-contain" /> : <span className="text-sm text-muted">{width}×{height}</span>}
      </div>
    </div>
  );
}

function Checklist({ items, storeKey }: { items: string[]; storeKey: string }) {
  const [done, setDone] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(storeKey) ?? "[]") as string[];
    } catch {
      return [];
    }
  });
  const toggle = (i: string) => {
    const next = done.includes(i) ? done.filter((x) => x !== i) : [...done, i];
    setDone(next);
    try {
      localStorage.setItem(storeKey, JSON.stringify(next));
    } catch {
      /* fine */
    }
  };
  return (
    <ul className="flex flex-col gap-1.5">
      {items.map((i) => (
        <li key={i}>
          <label className="flex cursor-pointer items-center gap-3 rounded-md bg-bg px-3 py-2 text-sm">
            <input type="checkbox" className="size-4" checked={done.includes(i)} onChange={() => toggle(i)} />
            <span className={done.includes(i) ? "text-muted line-through" : ""}>{i}</span>
          </label>
        </li>
      ))}
      <li>
        <button type="button" className="text-[0.75rem] text-muted underline" onClick={() => (setDone([]), localStorage.removeItem(storeKey))}>
          Reset for the next one
        </button>
      </li>
    </ul>
  );
}

// ============================================================================ YouTube

function TitleLab() {
  const desk = useDesk();
  const tool = useTool();
  const [topic, setTopic] = useState("");
  const [keyword, setKeyword] = useState("");
  const [titles, setTitles] = useState<string[]>([]);
  const [mine, setMine] = useState("");
  const kw = keyword.trim() || (topic.trim() ? pickForPlatform(expandKeywords(topic), "youtube").primary : "");
  const scored = useMemo(() => titles.map((t) => ({ t, ...scoreTitle(t, kw) })).sort((a, b) => b.score - a.score), [titles, kw]);
  const own = mine.trim() ? scoreTitle(mine, kw) : null;
  return (
    <Panel title="Title lab" className="lg:col-span-7">
      <NeedKey ready={tool.ready} />
      <div className="grid gap-2 sm:grid-cols-2">
        <input className={`${field} py-2 text-sm`} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Video topic, e.g. oven 2026" aria-label="Topic" />
        <input className={`${field} py-2 text-sm`} value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder={kw ? `Keyword (auto: ${kw})` : "Main keyword"} aria-label="Keyword" />
      </div>
      <button
        type="button"
        className={btn}
        disabled={!tool.ready || !topic.trim() || Boolean(tool.busy)}
        onClick={async () => {
          const r = await tool.run("ytTitles", { topic, keyword: kw });
          if (r) setTitles(list(r.titles));
        }}
      >
        {tool.busy ? "Writing…" : "Write 10 titles, scored"}
      </button>
      <Err text={tool.error} />
      {scored.length ? (
        <ol className="flex flex-col gap-1.5">
          {scored.map((s) => (
            <li key={s.t} className="flex items-center gap-3 rounded-md bg-bg px-3 py-2">
              <span className={`w-10 text-right text-lg font-extrabold tabular-nums ${s.score >= 75 ? "" : "text-muted"}`}>{s.score}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{s.t}</span>
                {s.notes.length ? <span className="text-[0.75rem] text-muted">{s.notes.join(" · ")}</span> : null}
              </span>
              <CopyBtn text={s.t} />
              <button type="button" className={`${quietBtn} min-h-8 px-3 text-[0.75rem]`} onClick={() => desk.addWork([{ ws: "youtube", kind: "Video title", title: s.t, body: s.t, keyword: kw, seo: s.score }])}>
                Save
              </button>
            </li>
          ))}
        </ol>
      ) : null}
      <label className="flex flex-col gap-1.5">
        <span className="label">Score your own title</span>
        <input className={`${field} py-2 text-sm`} value={mine} onChange={(e) => setMine(e.target.value)} placeholder="Type a title…" />
      </label>
      {own ? (
        <p className="text-sm">
          <span className="text-xl font-extrabold tabular-nums">{own.score}</span>/100 {own.notes.length ? <span className="text-muted">· {own.notes.join(" · ")}</span> : "· Strong."}
        </p>
      ) : null}
    </Panel>
  );
}

/** Background songs (NCS etc.): their credit is added to every YouTube description Paperloop writes. */
function MusicCredit() {
  const desk = useDesk();
  const [t, setT] = useState({ title: "", artist: "", link: "" });
  const track = cleanTrack(t);
  const all = desk.music.map(creditFor).join("\n\n");
  return (
    <Panel title="Music credit (NCS)" className="lg:col-span-5">
      <div className="flex flex-col gap-2 text-sm">
        <p className="text-muted">Add the songs you use. Their credit goes at the end of every YouTube description. Copy the credit from the song's ncs.io page if it differs.</p>
        <input className={field} aria-label="Song name" placeholder="Song name" value={t.title} onChange={(e) => setT({ ...t, title: e.target.value })} />
        <input className={field} aria-label="Artist" placeholder="Artist" value={t.artist} onChange={(e) => setT({ ...t, artist: e.target.value })} />
        <input className={field} aria-label="Song link" placeholder="ncs.io link" value={t.link} onChange={(e) => setT({ ...t, link: e.target.value })} />
        <button
          type="button"
          className={quietBtn}
          disabled={!track}
          onClick={() => {
            if (!track) return;
            desk.patch({ music: [...desk.music.filter((m) => m.title !== track.title || m.artist !== track.artist), track].slice(-10) });
            setT({ title: "", artist: "", link: "" });
          }}
        >
          Add song
        </button>
        {desk.music.length ? (
          <>
            <ul className="flex flex-col gap-1">
              {desk.music.map((m) => (
                <li key={`${m.artist}-${m.title}`} className="flex items-center justify-between gap-2">
                  <span>
                    {m.artist} - {m.title}
                  </span>
                  <button type="button" className={`${quietBtn} min-h-8 px-3 text-[0.75rem]`} onClick={() => desk.patch({ music: desk.music.filter((x) => x !== m) })}>
                    Remove
                  </button>
                </li>
              ))}
            </ul>
            <pre className="whitespace-pre-wrap rounded-md border border-line p-2 text-[0.75rem]">{`${MUSIC_HEADING}\n${all}`}</pre>
            <CopyBtn text={`${MUSIC_HEADING}\n${all}`} label="Copy credit" />
          </>
        ) : null}
      </div>
    </Panel>
  );
}

/** The owner's rule book (docs/rulebook.md): pick a channel, copy the rules for a writer or an asset collector. */
function RuleBook() {
  const desk = useDesk();
  const channel = desk.options.channel ?? "none";
  const [video, setVideo] = useState("BGDP-001");
  const writer = writerRules(channel);
  const assets = assetRules(channel, video.trim() || "video");
  return (
    <Panel title="Rule book" className="lg:col-span-7">
      <div className="flex flex-col gap-2 text-sm">
        <p className="text-muted">Every script Paperloop writes follows these rules for the channel you pick. Copy them when you hand a job to Grok, ChatGPT, Gemini or Antigravity.</p>
        <label className="flex flex-col gap-1">
          <span className="text-muted">Channel</span>
          <select className={field} aria-label="Channel" value={channel} onChange={(e) => desk.patch({ options: { ...desk.options, channel: e.target.value as ChannelId } })}>
            {CHANNELS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <input className={field} aria-label="Video code" placeholder="Video code, e.g. BGDP-001" value={video} onChange={(e) => setVideo(e.target.value)} />
        <div className="flex flex-wrap gap-2">
          <CopyBtn text={writer} label="Copy writer rules" />
          <CopyBtn text={assets} label="Copy asset rules" />
        </div>
        <details>
          <summary className="cursor-pointer">Show the writer rules</summary>
          <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap rounded-md border border-line p-2 text-[0.75rem]">{writer}</pre>
        </details>
      </div>
    </Panel>
  );
}

function YouTubeTools() {
  const desk = useDesk();
  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <TitleLab />
      <Panel title="Upload checklist" className="lg:col-span-5">
        <Checklist
          storeKey="paperloop-yt-checklist"
          items={[
            "Title has the keyword near the start (40-70 chars)",
            "Thumbnail text is 2-4 words, readable on a phone",
            "Keyword said out loud in the first 15 seconds",
            "Description: keyword in the first 2 lines",
            "Chapters with keyword-rich names",
            "Tags: main keyword + 5-10 related",
            "End screen + pinned comment with a question",
            "Affiliate links disclosed (if any)",
          ]}
        />
      </Panel>
      <MusicCredit />
      <RuleBook />
      <Panel title="Thumbnail maker · 1280×720" className="lg:col-span-7">
        <PosterMaker ws="youtube" purpose="YouTube thumbnail" width={1280} height={720} kind="Thumbnail" hint="Big words, few of them. The free design uses your theme colours; the AI picture adds a background." />
      </Panel>
      <Panel title="Shortcuts" className="lg:col-span-5">
        <div className="grid gap-2">
          <button
            type="button"
            className={quietBtn}
            onClick={() => {
              desk.patch({ options: { ...desk.options, outputs: ["breakdown"], sources: "none", articles: 0, factCheck: "off" } });
              desk.patch({ section: "create" });
            }}
          >
            Break down a competitor video
          </button>
          <button type="button" className={quietBtn} onClick={() => desk.patch({ section: "create" })}>
            Script + description + Shorts for a topic
          </button>
        </div>
        <p className="text-[0.75rem] text-muted">Downloading videos (your own) comes with yt-dlp on the laptop.</p>
      </Panel>
    </div>
  );
}

// ============================================================================ Pinterest

function PinBatch() {
  const desk = useDesk();
  const [keyword, setKeyword] = useState("");
  const [pins, setPins] = useState<{ title: string; sub: string; src: string; file: string }[]>([]);
  const [busy, setBusy] = useState(false);
  async function make() {
    setBusy(true);
    const c = expandKeywords(keyword);
    const out = [];
    for (let v = 0; v < 5; v++) {
      const k = pickForPlatform(c, "pinterest", v);
      const title = k.primary.replace(/\b\w/g, (m) => m.toUpperCase());
      const spec = posterSpec("Pinterest pin", 1000, 1500, title, k.secondary[0] ?? "", COLORS[v % COLORS.length]);
      out.push({ title, sub: k.secondary[0] ?? "", src: await composeImage(spec, undefined, { handle: desk.brief.handle }), file: `${spec.filename.replace(".png", "")}-v${v + 1}.png` });
    }
    setPins(out);
    setBusy(false);
  }
  return (
    <Panel title="5 pins per keyword" className="lg:col-span-12">
      <p className="text-sm text-muted">One keyword in, five different pins out: each leads with a different search phrase, layout colour and angle, so they don't compete. Free.</p>
      <div className="flex flex-wrap gap-2">
        <input className={`${field} min-w-0 flex-1 py-2 text-sm`} value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="Keyword, e.g. oven 2026" aria-label="Keyword" />
        <button type="button" className={btn} disabled={busy || keyword.trim().length < 3} onClick={make}>
          {busy ? "Drawing…" : "Make 5 pins"}
        </button>
        {pins.length ? (
          <button
            type="button"
            className={`${quietBtn} min-h-10 text-sm`}
            onClick={() => desk.addWork(pins.map((p) => ({ ws: "pinterest" as const, kind: "Pin design", title: p.title, body: `${p.title}\n${p.sub}\nFile: ${p.file}`, keyword: p.title.toLowerCase() })))}
          >
            Save all 5 to library
          </button>
        ) : null}
      </div>
      {pins.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {pins.map((p) => (
            <figure key={p.file} className="flex flex-col gap-2">
              <img src={p.src} alt={p.title} className="w-full rounded-md shadow-sm" />
              <figcaption className="text-[0.75rem] font-semibold">{p.title}</figcaption>
              <button type="button" className={`${quietBtn} min-h-8 text-[0.75rem]`} onClick={() => downloadDataUrl(p.src, p.file)}>
                <Download className="size-3.5" /> Download
              </button>
            </figure>
          ))}
        </div>
      ) : null}
    </Panel>
  );
}

function PinterestTools() {
  const desk = useDesk();
  const tool = useTool();
  const [niche, setNiche] = useState("");
  const [boards, setBoards] = useState<Record<string, string>[]>([]);
  const [url, setUrl] = useState("");
  const [campaign, setCampaign] = useState("");
  const [content, setContent] = useState("");
  const moments = upcomingMoments(new Date(), 150);
  const link = url ? utmLink(url, "pinterest", campaign, content) : "";
  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <PinBatch />
      <Panel title="Season planner" className="lg:col-span-6">
        <p className="text-sm text-muted">People search Pinterest about 45 days ahead. Start pinning by the date shown.</p>
        <ul className="flex flex-col gap-2">
          {moments.map((m) => (
            <li key={m.name + m.date} className="flex items-center gap-3 rounded-md bg-bg px-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">
                  {m.name} <span className="font-normal text-muted">· {m.date}</span>
                </span>
                <span className="text-[0.75rem] text-muted">{m.niches}</span>
              </span>
              <span className={`text-[0.75rem] font-bold ${m.late ? "text-clay" : ""}`}>{m.late ? "Pin now: late" : `Start by ${m.startBy}`}</span>
              <button type="button" className={`${quietBtn} min-h-8 px-2 text-[0.6875rem]`} onClick={() => desk.addIdea(`${m.name} pins: ${m.niches}`, "pinterest")}>
                + Idea
              </button>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel title="Board planner" className="lg:col-span-6">
        <NeedKey ready={tool.ready} />
        <div className="flex flex-wrap gap-2">
          <input className={`${field} min-w-0 flex-1 py-2 text-sm`} value={niche} onChange={(e) => setNiche(e.target.value)} placeholder="Your niche, e.g. small kitchen cooking" aria-label="Niche" />
          <button
            type="button"
            className={btn}
            disabled={!tool.ready || !niche.trim() || Boolean(tool.busy)}
            onClick={async () => {
              const kws = expandKeywords(niche).slice(0, 12).map((c) => c.phrase).join(", ");
              const r = await tool.run("pinBoards", { niche, keywords: kws });
              if (r) {
                setBoards(rows(r.boards));
                desk.addWork([{ ws: "pinterest", kind: "Board plan", title: `Boards for ${niche}`, body: rows(r.boards).map((b) => `${b.name}\n${b.description}`).join("\n\n") }]);
              }
            }}
          >
            {tool.busy ? "Planning…" : "Plan 8 boards"}
          </button>
        </div>
        <Err text={tool.error} />
        <ul className="flex flex-col gap-2">
          {boards.map((b) => (
            <li key={b.name} className="rounded-md bg-bg px-3 py-2">
              <p className="text-sm font-semibold">{b.name}</p>
              <p className="text-[0.8125rem] text-muted">{b.description}</p>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel title="Link builder" className="lg:col-span-12">
        <p className="text-sm text-muted">Adds tracking tags so you can see which pin sent the click (in your shop or blog stats).</p>
        <div className="grid gap-2 sm:grid-cols-3">
          <input className={`${field} py-2 text-sm`} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://your-link…" aria-label="Link" />
          <input className={`${field} py-2 text-sm`} value={campaign} onChange={(e) => setCampaign(e.target.value)} placeholder="Campaign, e.g. oven 2026" aria-label="Campaign" />
          <input className={`${field} py-2 text-sm`} value={content} onChange={(e) => setContent(e.target.value)} placeholder="Which pin, e.g. v2" aria-label="Content" />
        </div>
        {url ? (
          link ? (
            <div className="flex items-center gap-2 rounded-md bg-bg p-3">
              <code className="min-w-0 flex-1 break-all text-[0.8125rem]">{link}</code>
              <CopyBtn text={link} />
            </div>
          ) : (
            <p className="text-sm text-clay">That doesn't look like a web link.</p>
          )
        ) : null}
      </Panel>
    </div>
  );
}

// ============================================================================ Instagram

function InstagramTools() {
  const desk = useDesk();
  const [keyword, setKeyword] = useState("");
  const decks = [...(desk.current ? [{ id: "current", deck: desk.current.deck, paletteId: desk.current.brief.paletteId }] : []), ...desk.projects.map((p) => ({ id: p.id, deck: p.deck, paletteId: p.brief.paletteId }))].slice(0, 9);
  const sets = useMemo(() => {
    if (keyword.trim().length < 3) return [];
    const c = expandKeywords(keyword);
    const byCluster = new Map<string, string[]>();
    for (const x of c) {
      if (x.type === "question" || x.phrase.split(" ").length > 4) continue;
      const tags = byCluster.get(x.cluster) ?? [];
      const t = toHashtag(x.phrase);
      if (t.length <= 24 && !tags.includes(t)) tags.push(t);
      byCluster.set(x.cluster, tags);
    }
    return [...byCluster.entries()].filter(([, t]) => t.length >= 3).map(([k, t]) => ({ name: k, tags: t.slice(0, 5) })).slice(0, 6);
  }, [keyword]);
  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <Panel title="Grid preview" className="lg:col-span-5">
        <p className="text-sm text-muted">How your profile grid looks with your latest carousels (newest top-left).</p>
        {decks.length ? (
          <div className="grid grid-cols-3 gap-1 overflow-hidden rounded-md">
            {decks.map((d) => (
              <div key={d.id} className="aspect-[4/5] overflow-hidden">
                <SlideCanvas slide={d.deck.slides[0]} index={0} total={d.deck.slides.length} handle={desk.brief.handle} paletteId={d.paletteId} />
              </div>
            ))}
            {Array.from({ length: Math.max(0, 9 - decks.length) }, (_, i) => (
              <div key={i} className="grid aspect-[4/5] place-items-center bg-bg text-[0.75rem] text-muted">
                empty
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-md bg-bg p-4 text-sm text-muted">Make a carousel first; your covers show up here.</p>
        )}
      </Panel>
      <Panel title="Hashtag sets" className="lg:col-span-7">
        <p className="text-sm text-muted">Instagram works best with 3-5 relevant hashtags. Rotate these sets between posts. Free.</p>
        <input className={`${field} py-2 text-sm`} value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="Topic, e.g. oven 2026" aria-label="Topic" />
        <ul className="flex flex-col gap-2">
          {sets.map((s) => (
            <li key={s.name} className="flex items-center gap-3 rounded-md bg-bg px-3 py-2">
              <span className="w-24 shrink-0 text-[0.75rem] font-semibold capitalize text-muted">{s.name}</span>
              <span className="min-w-0 flex-1 text-sm">{s.tags.join(" ")}</span>
              <CopyBtn text={s.tags.join(" ")} />
            </li>
          ))}
        </ul>
      </Panel>
      <Panel title="Reels / Shorts cover · 1080×1920" className="lg:col-span-7">
        <PosterMaker ws="instagram" purpose="Shorts / Reels cover" width={1080} height={1920} kind="Reels cover" />
      </Panel>
      <Panel title="Carousel cover · 1080×1350" className="lg:col-span-5">
        <PosterMaker ws="instagram" purpose="Instagram carousel cover" width={1080} height={1350} kind="Carousel cover" />
      </Panel>
    </div>
  );
}

// ============================================================================ X, Facebook, Reddit, Blog

function ThreadTool({ ws }: { ws: WorkspaceId }) {
  const desk = useDesk();
  const [text, setText] = useState("");
  const parts = splitThread(text);
  return (
    <Panel title="Thread splitter + counter" className="lg:col-span-7">
      <textarea className={`${field} min-h-40 text-sm`} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste or write long text; it's split into posts under 280 characters." aria-label="Text" />
      <p className="text-[0.75rem] text-muted">
        {text.length} characters · {parts.length} post{parts.length === 1 ? "" : "s"}
      </p>
      <ol className="flex flex-col gap-2">
        {parts.map((p, i) => (
          <li key={i} className="flex items-start gap-3 rounded-md bg-bg px-3 py-2">
            <span className="min-w-0 flex-1 text-sm">{p}</span>
            <span className={`text-[0.75rem] tabular-nums ${p.length > 280 ? "text-clay" : "text-muted"}`}>{p.length}</span>
          </li>
        ))}
      </ol>
      {parts.length ? (
        <div className="flex gap-2">
          <CopyBtn text={parts.join("\n\n")} label="Copy all" />
          <button type="button" className={`${quietBtn} min-h-8 px-3 text-[0.75rem]`} onClick={() => desk.addWork([{ ws, kind: "Thread", title: parts[0].slice(0, 100), body: parts.join("\n\n") }])}>
            Save to library
          </button>
        </div>
      ) : null}
    </Panel>
  );
}

function PromoCheck({ title: heading }: { title: string }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const r = title || body ? redditCheck(title, body) : null;
  return (
    <Panel title={heading} className="lg:col-span-5">
      <input className={`${field} py-2 text-sm`} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" aria-label="Title" />
      <textarea className={`${field} min-h-32 text-sm`} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Post text" aria-label="Body" />
      {r ? (
        r.ok ? (
          <p className="rounded-md bg-bg p-3 text-sm font-semibold">Looks safe to post. Still read the community's own rules.</p>
        ) : (
          <ul className="flex flex-col gap-1 rounded-md bg-bg p-3 text-sm text-clay">
            {r.issues.map((i) => (
              <li key={i}>! {i}</li>
            ))}
          </ul>
        )
      ) : null}
      <p className="text-[0.75rem] text-muted">A guide to what usually gets posts removed, not each community's actual rules.</p>
    </Panel>
  );
}

// ============================================================================ Amazon

function AmazonTools() {
  const desk = useDesk();
  const tool = useTool();
  const [tab, setTab] = useState<"kdp" | "associates" | "merch">("kdp");
  const [topic, setTopic] = useState("");
  const [type, setType] = useState("Journal");
  const [kdp, setKdp] = useState<ToolResult | null>(null);
  const [link, setLink] = useState("");
  const [idea, setIdea] = useState("");
  const [merch, setMerch] = useState<ToolResult | null>(null);
  const boxes = kdp ? packKdpKeywords([...list(kdp.phrases), ...expandKeywords(topic).slice(0, 30).map((c) => c.phrase)], str(kdp.title)) : [];
  const tagged = link ? amazonTagLink(link, desk.amazonTag) : "";
  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" className="flex gap-1 rounded-lg bg-surface p-1 shadow-sm">
        {(["kdp", "associates", "merch"] as const).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`min-h-10 flex-1 rounded-md text-sm font-semibold ${tab === t ? "bg-ink text-surface" : "text-muted"}`}>
            {t === "kdp" ? "KDP books" : t === "associates" ? "Associates" : "Merch"}
          </button>
        ))}
      </div>
      {tab === "kdp" ? (
        <div className="grid gap-4 lg:grid-cols-12">
          <Panel title="Book listing + 7 keyword boxes" className="lg:col-span-8">
            <NeedKey ready={tool.ready} />
            <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
              <input className={`${field} py-2 text-sm`} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Book idea, e.g. gratitude journal for busy moms" aria-label="Book idea" />
              <select className={`${field} py-2 text-sm`} value={type} onChange={(e) => setType(e.target.value)} aria-label="Book type">
                {["Journal", "Planner", "Colouring book", "Activity book", "Log book", "Ebook guide", "Recipe book"].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
              <button
                type="button"
                className={btn}
                disabled={!tool.ready || !topic.trim() || Boolean(tool.busy)}
                onClick={async () => {
                  const r = await tool.run("kdpListing", { topic, type });
                  if (r) {
                    setKdp(r);
                    desk.addWork([{ ws: "amazon", kind: "KDP listing", title: str(r.title) || topic, body: `${str(r.title)}\n${str(r.subtitle)}\n\n${str(r.description)}` }]);
                  }
                }}
              >
                {tool.busy ? "Writing…" : "Write listing"}
              </button>
            </div>
            <Err text={tool.error} />
            {kdp ? (
              <div className="flex flex-col gap-3">
                {(["title", "subtitle", "description"] as const).map((k) => (
                  <div key={k} className="rounded-md bg-bg p-3">
                    <div className="flex items-center justify-between">
                      <p className="label">{k}</p>
                      <CopyBtn text={str(kdp[k])} />
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-sm">{str(kdp[k])}</p>
                  </div>
                ))}
                <div>
                  <p className="label">Backend keywords · 7 boxes, max 50 characters, no title words</p>
                  <ol className="mt-2 flex flex-col gap-1.5">
                    {boxes.map((b, i) => (
                      <li key={i} className="flex items-center gap-2 rounded-md bg-bg px-3 py-1.5">
                        <span className="w-5 text-[0.75rem] font-bold text-muted">{i + 1}</span>
                        <span className="min-w-0 flex-1 text-sm">{b || <span className="text-muted">(empty)</span>}</span>
                        <span className="text-[0.6875rem] tabular-nums text-muted">{b.length}/50</span>
                        {b ? <CopyBtn text={b} /> : null}
                      </li>
                    ))}
                  </ol>
                </div>
                {list(kdp.categories).length ? (
                  <p className="text-sm">
                    <span className="label">Categories to consider</span>
                    <br />
                    {list(kdp.categories).join(" · ")}
                  </p>
                ) : null}
              </div>
            ) : null}
          </Panel>
          <Panel title="Book builder" className="lg:col-span-4">
            <p className="text-sm">Your images → interior PDF + full-wrap cover PDF at KDP sizes, with a preflight check.</p>
            <p className="rounded-md bg-bg p-3 text-sm text-muted">Next up: it needs the PDF library review (pdf-lib) and KDP's official size numbers checked first, as agreed.</p>
          </Panel>
        </div>
      ) : null}
      {tab === "associates" ? (
        <div className="grid gap-4 lg:grid-cols-12">
          <Panel title="Tag your Amazon links" className="lg:col-span-7">
            <div className="grid gap-2 sm:grid-cols-[12rem_1fr]">
              <input className={`${field} py-2 text-sm`} value={desk.amazonTag} onChange={(e) => desk.patch({ amazonTag: e.target.value.slice(0, 40) })} placeholder="your-tag-20" aria-label="Associates tag" />
              <input className={`${field} py-2 text-sm`} value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://www.amazon.com/dp/…" aria-label="Amazon link" />
            </div>
            {link ? (
              tagged ? (
                <div className="flex items-center gap-2 rounded-md bg-bg p-3">
                  <code className="min-w-0 flex-1 break-all text-[0.8125rem]">{tagged}</code>
                  <CopyBtn text={tagged} />
                </div>
              ) : (
                <p className="text-sm text-clay">Needs an Amazon link and a valid tag (letters, numbers, dashes).</p>
              )
            ) : null}
            <p className="text-[0.75rem] text-muted">Always disclose affiliate links; Paperloop adds the disclosure to affiliate posts.</p>
          </Panel>
          <Panel title="Make a product roundup" className="lg:col-span-5">
            <p className="text-sm text-muted">Blog roundup + product pins, affiliate disclosure on.</p>
            <button type="button" className={btn} onClick={() => desk.patch({ section: "create" })}>
              Open Create with the roundup preset
            </button>
          </Panel>
        </div>
      ) : null}
      {tab === "merch" ? (
        <Panel title="Merch listing">
          <NeedKey ready={tool.ready} />
          <div className="flex flex-wrap gap-2">
            <input className={`${field} min-w-0 flex-1 py-2 text-sm`} value={idea} onChange={(e) => setIdea(e.target.value)} placeholder="Design idea, e.g. funny shirt for air fryer lovers" aria-label="Design idea" />
            <button
              type="button"
              className={btn}
              disabled={!tool.ready || !idea.trim() || Boolean(tool.busy)}
              onClick={async () => {
                const r = await tool.run("merchListing", { idea });
                if (r) {
                  setMerch(r);
                  desk.addWork([{ ws: "amazon", kind: "Merch listing", title: str(r.title) || idea, body: ["designText", "brand", "title", "bullet1", "bullet2"].map((k) => `${k}: ${str(r[k])}`).join("\n") }]);
                }
              }}
            >
              {tool.busy ? "Writing…" : "Write listing"}
            </button>
          </div>
          <Err text={tool.error} />
          {merch ? (
            <dl className="grid gap-2 sm:grid-cols-2">
              {["designText", "brand", "title", "bullet1", "bullet2"].map((k) => (
                <div key={k} className="rounded-md bg-bg p-3">
                  <dt className="label">{k === "designText" ? "Text on the shirt" : k}</dt>
                  <dd className="mt-1 text-sm">{str(merch[k])}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          <p className="text-[0.75rem] text-muted">No trademarks, celebrity names or characters. The AI is told to avoid them, but always double-check.</p>
        </Panel>
      ) : null}
    </div>
  );
}

// ============================================================================ Products (digital)

const PRODUCT_TYPES = ["Printable", "Planner", "Notion template", "Canva template", "Ebook / guide", "Prompt pack", "Spreadsheet", "Mini-course", "Checklist", "Stock / presets"];

export function newProduct(name: string, type: string, notes = ""): Product {
  return {
    id: `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    name: name.slice(0, 120),
    type,
    stage: "idea",
    scores: { demand: 5, competition: 5, effort: 5, price: 5, fit: 5 },
    notes,
    outline: "",
    listing: "",
    checks: [],
    createdAt: Date.now(),
  };
}

function ProductsTools() {
  const desk = useDesk();
  const tool = useTool();
  const [sel, setSel] = useState<string | null>(desk.products[0]?.id ?? null);
  const [name, setName] = useState("");
  const [type, setType] = useState(PRODUCT_TYPES[0]);
  const [niche, setNiche] = useState("");
  const [ideas, setIdeas] = useState<Record<string, string>[]>([]);
  const [tests, setTests] = useState<ToolResult | null>(null);
  const p = desk.products.find((x) => x.id === sel) ?? null;
  const save = (patch: Partial<Product>) => p && desk.saveProduct({ ...p, ...patch });
  const log = (kind: string, title: string, body: string) => desk.addWork([{ ws: "products", kind, title, body }]);
  const counts = STAGES.map((s) => desk.products.filter((x) => x.stage === s.id).length);

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <div className="grid grid-cols-4 gap-2 lg:col-span-12 lg:grid-cols-9">
        {STAGES.map((s, i) => (
          <div key={s.id} className="rounded-lg bg-surface p-3 text-center shadow-sm">
            <p className="text-2xl font-extrabold tabular-nums">{counts[i]}</p>
            <p className="text-[0.6875rem] font-semibold text-muted">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-4 lg:col-span-4">
        <Panel title="New product">
          <input className={`${field} py-2 text-sm`} value={name} onChange={(e) => setName(e.target.value)} placeholder="Name, e.g. Small-kitchen meal planner" aria-label="Product name" />
          <div className="flex gap-2">
            <select className={`${field} py-2 text-sm`} value={type} onChange={(e) => setType(e.target.value)} aria-label="Type">
              {PRODUCT_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
            <button
              type="button"
              className={btn}
              disabled={!name.trim()}
              onClick={() => {
                const np = newProduct(name, type);
                desk.saveProduct(np);
                setSel(np.id);
                setName("");
              }}
            >
              Add
            </button>
          </div>
        </Panel>
        <Panel title="Get ideas (AI)">
          <NeedKey ready={tool.ready} />
          <input className={`${field} py-2 text-sm`} value={niche} onChange={(e) => setNiche(e.target.value)} placeholder="Niche, e.g. budget cooking" aria-label="Niche" />
          <button
            type="button"
            className={btn}
            disabled={!tool.ready || !niche.trim() || Boolean(tool.busy)}
            onClick={async () => {
              const top = desk.work.filter((w) => w.status === "posted").slice(0, 5).map((w) => w.title).join("; ");
              const r = await tool.run("productIdeas", { niche, keywords: top });
              if (r) setIdeas(rows(r.ideas));
            }}
          >
            {tool.busy === "productIdeas" ? "Thinking…" : "Suggest 8 products"}
          </button>
          <Err text={tool.error} />
          <ul className="flex flex-col gap-2">
            {ideas.map((i) => (
              <li key={i.name} className="rounded-md bg-bg px-3 py-2">
                <p className="text-sm font-semibold">{i.name}</p>
                <p className="text-[0.75rem] text-muted">
                  {i.type} · {i.price} · {i.why}
                </p>
                <button
                  type="button"
                  className="mt-1 text-[0.75rem] font-semibold text-cobalt"
                  onClick={() => {
                    const np = newProduct(i.name, PRODUCT_TYPES.find((t) => t.toLowerCase().startsWith((i.type ?? "").toLowerCase().slice(0, 5))) ?? "Printable", `Why: ${i.why}\nPrice idea: ${i.price}`);
                    desk.saveProduct(np);
                    setSel(np.id);
                  }}
                >
                  + Add to board
                </button>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title={`Products · ${desk.products.length}`}>
          {desk.products.length ? (
            <ul className="flex flex-col gap-1.5">
              {desk.products.map((x) => (
                <li key={x.id}>
                  <button type="button" onClick={() => setSel(x.id)} className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm ${x.id === sel ? "bg-ink text-surface" : "bg-bg"}`}>
                    <span className="min-w-0 flex-1 truncate font-semibold">{x.name}</span>
                    <span className="text-[0.6875rem] opacity-80">{STAGES.find((s) => s.id === x.stage)?.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No products yet.</p>
          )}
        </Panel>
      </div>

      <div className="lg:col-span-8">
        {p ? (
          <Panel title={p.name} action={<button type="button" className="text-[0.75rem] text-muted underline" onClick={() => (desk.removeProduct(p.id), setSel(null))}>Delete</button>}>
            <p className="-mt-2 text-sm text-muted">{p.type}</p>
            <ol className="flex flex-wrap gap-1.5" aria-label="Stages">
              {STAGES.map((s, i) => {
                const at = STAGES.findIndex((x) => x.id === p.stage);
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => save({ stage: s.id })}
                      className={`rounded-full px-3 py-1.5 text-[0.75rem] font-semibold ${s.id === p.stage ? "bg-cobalt text-on-cobalt" : i < at ? "bg-ink text-surface" : "bg-bg text-muted"}`}
                    >
                      {i + 1}. {s.label}
                    </button>
                  </li>
                );
              })}
            </ol>
            <p className="text-sm text-muted">{STAGES.find((s) => s.id === p.stage)?.hint}</p>

            {p.stage === "research" ? (
              <button
                type="button"
                className={btn}
                disabled={!tool.ready || Boolean(tool.busy)}
                onClick={async () => {
                  const r = await tool.run("productResearch", { name: p.name, type: p.type });
                  if (r) {
                    const text = [
                      "RESEARCH (AI estimate: check on the marketplace)",
                      `Searches: ${list(r.searches).join(", ")}`,
                      `Usually includes: ${list(r.usuallyIncludes).join(", ")}`,
                      `Buyer complaints (the gap): ${list(r.complaints).join("; ")}`,
                      `Price range: ${str(r.priceRange)}`,
                      `Sharper angle: ${str(r.angle)}`,
                    ].join("\n");
                    save({ notes: `${p.notes}\n\n${text}`.trim() });
                    log("Product research", p.name, text);
                  }
                }}
              >
                {tool.busy ? "Researching…" : "Research it (AI estimate)"}
              </button>
            ) : null}

            {p.stage === "decide" ? (
              <div className="grid gap-4 sm:grid-cols-[1fr_14rem]">
                <div className="flex flex-col gap-3">
                  {(
                    [
                      ["demand", "Demand: people search for it"],
                      ["competition", "Competition: how crowded (high = bad)"],
                      ["effort", "Effort to build (high = bad)"],
                      ["price", "Price it can charge"],
                      ["fit", "Fit with your channels"],
                    ] as const
                  ).map(([k, l]) => (
                    <label key={k} className="flex flex-col gap-1 text-sm">
                      <span className="flex justify-between">
                        {l} <span className="font-bold tabular-nums">{p.scores[k]}</span>
                      </span>
                      <input type="range" min={1} max={10} value={p.scores[k]} onChange={(e) => save({ scores: { ...p.scores, [k]: Number(e.target.value) } })} />
                    </label>
                  ))}
                </div>
                {(() => {
                  const v = productVerdict(p.scores);
                  const color = v.verdict === "Build it" ? "var(--studio-mint, #9caf88)" : v.verdict === "Skip" ? "var(--color-clay)" : "var(--studio-yellow, #ffe7a3)";
                  return (
                    <div className="flex flex-col justify-center gap-2 rounded-lg p-4 text-center" style={{ background: color, color: v.verdict === "Skip" ? "#fff" : "#111" }}>
                      <p className="text-4xl font-extrabold tabular-nums">{v.score}</p>
                      <p className="text-lg font-bold">{v.verdict}</p>
                      <p className="text-[0.8125rem]">{v.why}</p>
                    </div>
                  );
                })()}
              </div>
            ) : null}

            {p.stage === "meet" ? <Meeting p={p} save={save} /> : null}

            {p.stage === "build" ? (
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  className={btn}
                  disabled={!tool.ready || Boolean(tool.busy)}
                  onClick={async () => {
                    const r = await tool.run("productOutline", { name: p.name, type: p.type });
                    if (r) {
                      save({ outline: str(r.outline) });
                      log("Product outline", p.name, str(r.outline));
                    }
                  }}
                >
                  {tool.busy ? "Outlining…" : "Write the outline"}
                </button>
                <textarea className={`${field} min-h-64 text-sm`} value={p.outline} onChange={(e) => save({ outline: e.target.value })} placeholder="Outline: sections / pages in order" aria-label="Outline" />
                <p className="rounded-md bg-bg p-3 text-[0.8125rem] text-muted">Files are made by the matching maker (PDF, sheet, ebook and slides makers come after their reviews) or by Claude Code on the laptop from the meeting&apos;s build-plan.md in Products/{p.name}/build/.</p>
              </div>
            ) : null}

            {p.stage === "review" ? (
              <ul className="flex flex-col gap-1.5">
                {REVIEW_CHECKLIST.map((c) => (
                  <li key={c}>
                    <label className="flex cursor-pointer items-center gap-3 rounded-md bg-bg px-3 py-2 text-sm">
                      <input type="checkbox" className="size-4" checked={p.checks.includes(c)} onChange={() => save({ checks: p.checks.includes(c) ? p.checks.filter((x) => x !== c) : [...p.checks, c] })} />
                      <span className={p.checks.includes(c) ? "text-muted line-through" : ""}>{c}</span>
                    </label>
                  </li>
                ))}
                <li className="text-sm font-semibold">
                  {p.checks.length}/{REVIEW_CHECKLIST.length} checked {p.checks.length === REVIEW_CHECKLIST.length ? "· ready to test" : ""}
                </li>
              </ul>
            ) : null}

            {p.stage === "test" ? (
              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  className={btn}
                  disabled={!tool.ready || Boolean(tool.busy)}
                  onClick={async () => {
                    const r = await tool.run("productTests", { name: p.name, type: p.type });
                    if (r) {
                      setTests(r);
                      log("Test plan", p.name, [...list(r.fakeDoorPosts), ...list(r.priceTests), str(r.betaInvite), ...list(r.feedbackQuestions)].join("\n\n"));
                    }
                  }}
                >
                  {tool.busy ? "Planning…" : "Plan the tests"}
                </button>
                {tests ? (
                  <>
                    <TestBlock title="Fake-door posts (point them to a waitlist)" items={list(tests.fakeDoorPosts)} />
                    <TestBlock title="Price test posts" items={list(tests.priceTests)} />
                    <TestBlock title="Beta tester invite" items={[str(tests.betaInvite)]} />
                    <TestBlock title="Feedback questions" items={list(tests.feedbackQuestions)} />
                    <button
                      type="button"
                      className={`${quietBtn} self-start text-sm`}
                      onClick={() => desk.addWork(list(tests.fakeDoorPosts).map((t, i) => ({ ws: "pinterest" as const, kind: "Fake-door pin", title: `${p.name} test ${i + 1}`, body: t })))}
                    >
                      Send fake-door posts to Pinterest library
                    </button>
                  </>
                ) : null}
                <p className="text-[0.75rem] text-muted">Tests show interest, not guaranteed sales; they're the cheapest real signal.</p>
              </div>
            ) : null}

            {p.stage === "launch" ? (
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  className={btn}
                  disabled={!tool.ready || Boolean(tool.busy)}
                  onClick={async () => {
                    const r = await tool.run("productListing", { name: p.name, type: p.type, outline: p.outline.slice(0, 2000) });
                    if (r) {
                      const text = `TITLE: ${str(r.title)}\n\n${str(r.description)}\n\nWHAT'S INCLUDED:\n${list(r.bullets).map((b) => `- ${b}`).join("\n")}\n\nTAGS: ${list(r.tags).join(", ")}`;
                      save({ listing: text });
                      log("Listing", p.name, text);
                    }
                  }}
                >
                  {tool.busy ? "Writing…" : "Write the listing (Gumroad / Etsy / Payhip)"}
                </button>
                <textarea className={`${field} min-h-64 text-sm`} value={p.listing} onChange={(e) => save({ listing: e.target.value })} aria-label="Listing" />
                <p className="text-[0.8125rem] text-muted">Then make launch posts in Pinterest, Instagram, X or Blog; use "Make it" from On the table or each workspace's Create.</p>
              </div>
            ) : null}

            <label className="flex flex-col gap-1.5">
              <span className="label">Notes</span>
              <textarea className={`${field} min-h-28 text-sm`} value={p.notes} onChange={(e) => save({ notes: e.target.value })} aria-label="Notes" />
            </label>
          </Panel>
        ) : (
          <Panel title="Pick or add a product">
            <p className="text-sm text-muted">Each product moves through 8 stages: Idea → Research → Decide → Build → Review → Test → Launch → Done.</p>
          </Panel>
        )}
      </div>
    </div>
  );
}

function TestBlock({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div className="rounded-md bg-bg p-3">
      <p className="label">{title}</p>
      <ul className="mt-2 flex flex-col gap-2">
        {items.map((t, i) => (
          <li key={i} className="flex items-start gap-2 text-sm">
            <span className="min-w-0 flex-1 whitespace-pre-wrap">{t}</span>
            <CopyBtn text={t} />
          </li>
        ))}
      </ul>
    </div>
  );
}

// ============================================================================ Router

export function WorkspaceTools({ ws }: { ws: WorkspaceId; activeModel: string }) {
  const def = workspaceDef(ws);
  let body: ReactNode = null;
  if (ws === "youtube") body = <YouTubeTools />;
  else if (ws === "pinterest") body = <PinterestTools />;
  else if (ws === "instagram") body = <InstagramTools />;
  else if (ws === "x")
    body = (
      <div className="grid gap-4 lg:grid-cols-12">
        <ThreadTool ws="x" />
        <Panel title="Post image · 1600×900" className="lg:col-span-5">
          <PosterMaker ws="x" purpose="X post image" width={1600} height={900} kind="Post image" />
        </Panel>
      </div>
    );
  else if (ws === "facebook")
    body = (
      <div className="grid gap-4 lg:grid-cols-12">
        <ThreadTool ws="facebook" />
        <PromoCheck title="Group post check" />
        <Panel title="Post image · 1200×630" className="lg:col-span-12">
          <PosterMaker ws="facebook" purpose="Facebook post image" width={1200} height={630} kind="Post image" />
        </Panel>
      </div>
    );
  else if (ws === "reddit")
    body = (
      <div className="grid gap-4 lg:grid-cols-12">
        <PromoCheck title="Will this get removed?" />
        <Panel title="How Paperloop writes for Reddit" className="lg:col-span-7">
          <ul className="list-disc pl-5 text-sm">
            <li>Plain titles, no clickbait, no hashtags</li>
            <li>Useful on its own: the post must help even if nobody clicks anything</li>
            <li>Affiliate posts say so openly in the body</li>
            <li>Picks the "Helpful guide" template by default</li>
          </ul>
        </Panel>
      </div>
    );
  else if (ws === "blog")
    body = (
      <div className="grid gap-4 lg:grid-cols-12">
        <Panel title="Featured image · 1200×630" className="lg:col-span-7">
          <PosterMaker ws="blog" purpose="Blog featured image" width={1200} height={630} kind="Featured image" />
        </Panel>
        <Panel title="Publishing" className="lg:col-span-5">
          <ul className="list-disc pl-5 text-sm">
            <li>Every blog draft in this workspace's Library has <b>Export .md</b> (title, keyword and date at the top), ready for WordPress, Ghost or Hugo.</li>
            <li>Each draft is SEO-checked: keyword in title, slug, meta and first 100 words, FAQ, no stuffing.</li>
            <li>Use the "Product roundup" template for affiliate posts (Amazon workspace has a preset).</li>
          </ul>
        </Panel>
      </div>
    );
  else if (ws === "amazon") body = <AmazonTools />;
  else if (ws === "products") body = <ProductsTools />;
  else if (ws === "bluesky") body = <BlueskyTools />;
  else if (ws === "snapchat") body = <SnapchatTools />;
  else if (ws === "tumblr") body = <TumblrTools />;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">
        {def.name} tools. Everything you save lands in this workspace's Library and counts in its Report.
      </p>
      {body}
    </div>
  );
}

export { Stat };

function BlueskyTools() {
  const desk = useDesk();
  const [text, setText] = useState("");
  const c = blueskyCheck(text);
  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <Panel title="Post check · 300 characters" className="lg:col-span-7">
        <textarea className={`${field} min-h-32`} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write or paste a Bluesky post…" aria-label="Bluesky post" />
        <p className={`text-sm font-semibold tabular-nums ${c.chars > 300 ? "text-clay" : ""}`}>{c.chars}/300</p>
        {c.notes.length ? (
          <ul className="list-disc pl-5 text-sm text-clay">
            {c.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        ) : (
          <p className="text-sm">Ready to post.</p>
        )}
        <div className="flex flex-wrap gap-2">
          <button type="button" className={quietBtn} disabled={!text.trim()} onClick={() => void copyText(text)}>
            <Copy className="size-4" aria-hidden /> Copy
          </button>
          <button type="button" className={quietBtn} disabled={!c.ok} onClick={() => desk.addWork([{ ws: "bluesky", kind: "Bluesky post", title: text.slice(0, 60), body: text }])}>
            Save to Library
          </button>
        </div>
      </Panel>
      <Panel title="How to earn here" className="lg:col-span-5">
        <ul className="list-disc pl-5 text-sm">
          <li>Bluesky allows affiliate links and doesn't push link posts down. It pays creators nothing itself yet.</li>
          <li>Audience is mostly US and Europe: international offers (software, books, digital products, Amazon.com) fit best.</li>
          <li>Always add "affiliate link" or #ad.</li>
          <li>Paperloop can post here: Connect tab → Bluesky (with an app password, not your main password).</li>
        </ul>
      </Panel>
    </div>
  );
}

function SnapchatTools() {
  const [seconds, setSeconds] = useState(25);
  const [hook, setHook] = useState(1);
  const [brand, setBrand] = useState(false);
  const [label, setLabel] = useState(false);
  const [caption, setCaption] = useState("");
  const notes = snapCheck({ seconds, hookSeconds: hook, brandDeal: brand, labelled: label, caption });
  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <Panel title="Cover / Story frame · 1080×1920" className="lg:col-span-7">
        <PosterMaker ws="snapchat" purpose="Snapchat Spotlight cover" width={1080} height={1920} kind="Snap cover" />
      </Panel>
      <Panel title="Spotlight check" className="lg:col-span-5">
        <label className="flex items-center justify-between gap-2 text-sm">Video length (seconds)<input type="number" min={1} max={180} className="w-20 rounded-md border border-line bg-surface px-2 py-1" value={seconds} onChange={(e) => setSeconds(Number(e.target.value))} /></label>
        <label className="flex items-center justify-between gap-2 text-sm">Hook starts at (seconds)<input type="number" min={0} max={30} className="w-20 rounded-md border border-line bg-surface px-2 py-1" value={hook} onChange={(e) => setHook(Number(e.target.value))} /></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={brand} onChange={(e) => setBrand(e.target.checked)} />Brand deal or affiliate product</label>
        {brand ? <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={label} onChange={(e) => setLabel(e.target.checked)} />Paid partnership label added</label> : null}
        <input className={`${field} py-2 text-sm`} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Caption" aria-label="Snapchat caption" />
        {notes.length ? (
          <ul className="list-disc pl-5 text-sm text-clay">
            {notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        ) : (
          <p className="text-sm">Looks good for Spotlight.</p>
        )}
        <p className="text-[0.75rem] text-muted">No official way to auto-post a public profile: Paperloop makes it, you upload from the phone. Snapchat pays creators from India for Spotlight and Story ads once eligible; check Monetization in your public profile.</p>
      </Panel>
    </div>
  );
}

function TumblrTools() {
  const desk = useDesk();
  const [text, setText] = useState("");
  const [tags, setTags] = useState("");
  const mine = desk.work.filter((w) => w.ws === "tumblr").slice(0, 10);
  const withLinks = mine.filter((w) => /https?:\/\//.test(w.body)).length;
  const tagList = tags.split(",").map((t) => t.trim().replace(/^#/, "")).filter(Boolean);
  const notes = tumblrCheck({ text, tags: tagList, recentWithLinks: withLinks, recentTotal: mine.length });
  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <Panel title="Post check" className="lg:col-span-7">
        <textarea className={`${field} min-h-28`} value={text} onChange={(e) => setText(e.target.value)} placeholder="Caption or text post…" aria-label="Tumblr post" />
        <input className={`${field} py-2 text-sm`} value={tags} onChange={(e) => setTags(e.target.value)} placeholder="Tags, comma separated: cozy room, wall art, printable" aria-label="Tumblr tags" />
        <p className="text-sm text-muted">Link posts in your last {mine.length} saved: {withLinks}</p>
        {notes.length ? (
          <ul className="list-disc pl-5 text-sm text-clay">
            {notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        ) : (
          <p className="text-sm">Ready to post.</p>
        )}
        <button type="button" className={quietBtn} disabled={notes.length > 0} onClick={() => desk.addWork([{ ws: "tumblr", kind: "Tumblr post", title: text.slice(0, 60), body: `${text}\n\nTags: ${tagList.map((t) => `#${t}`).join(" ")}` }])}>
          Save to Library
        </button>
      </Panel>
      <Panel title="Tumblr rules that matter" className="lg:col-span-5">
        <ul className="list-disc pl-5 text-sm">
          <li>No blogs made mainly for affiliate marketing, no deceptive links, no mass automated posting.</li>
          <li>Be useful first: aesthetics, quotes, art, tips. Links about 1 post in 5, always disclosed.</li>
          <li>Reuse your Pinterest images: same audience taste.</li>
          <li>No creator payouts: earn through your products, blog and YouTube links.</li>
        </ul>
      </Panel>
    </div>
  );
}
