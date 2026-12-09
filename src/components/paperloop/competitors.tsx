import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ExternalLink, MessageSquareText, Plus, Trash2, Wand2 } from "lucide-react";
import {
  C_PLATFORM_LABEL,
  C_PLATFORMS,
  checkTimes,
  fmt,
  groupComments,
  mergeRows,
  parsePaste,
  postingPattern,
  rankVideos,
  WEEKDAYS,
  type CPlatform,
  type Competitor,
  type CVideo,
  type Ranked,
} from "@/lib/carousel/competitors";
import { newPackage } from "@/lib/carousel/package";
import { runTool } from "@/lib/carousel/tools.functions";
import { appsPayload, authPayload, canRunTools, useDesk } from "@/lib/carousel/store";
import { Panel } from "./ws-ui";
import { field, quietBtn } from "./ui";

const btn = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-cobalt px-4 text-sm font-semibold text-on-cobalt disabled:opacity-50";
const small = `${quietBtn} min-h-8 px-3 text-[0.75rem]`;
export const OPEN_PACKAGE_KEY = "paperloop-open-package";

const HOW_TO: Record<CPlatform, string> = {
  youtube: "Free official YouTube Data API (laptop step). For now: paste numbers.",
  instagram: "Official Business Discovery API gives views, likes, comments, shares (not saves). Saves: read them on the Reel yourself.",
  facebook: "Paste what the Reel shows (views, reactions, comments, shares).",
  tiktok: "Paste what the video shows. Trends: TikTok Creative Center.",
  x: "Paste what the post shows. Low priority (X charges for its API).",
  pinterest: "Paste saves/comments. Trends: trends.pinterest.com.",
};

export function CompetitorsRoom() {
  const desk = useDesk();
  const [platform, setPlatform] = useState<CPlatform>("instagram");
  const [handle, setHandle] = useState("");
  const [url, setUrl] = useState("");
  const [niche, setNiche] = useState("");
  const [sel, setSel] = useState<string | null>(desk.competitors[0]?.id ?? null);
  const [paste, setPaste] = useState("");
  const [msg, setMsg] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [only, setOnly] = useState(false);

  const comps = desk.competitors;
  const videos = desk.cVideos;
  const current = comps.find((c) => c.id === sel) ?? null;
  const ranked = useMemo(() => rankVideos(only && current ? videos.filter((v) => v.competitorId === current.id) : videos, comps), [videos, comps, only, current]);

  function add() {
    const h = handle.trim();
    if (!h) return;
    const c: Competitor = { id: `c${Date.now().toString(36)}`, platform, handle: h.slice(0, 80), url: url.trim().slice(0, 300), niche: niche.trim() || undefined, createdAt: Date.now() };
    desk.patch({ competitors: [...comps, c] });
    setSel(c.id);
    setHandle("");
    setUrl("");
  }
  function remove(id: string) {
    if (!confirm("Remove this account and its saved video numbers?")) return;
    desk.patch({ competitors: comps.filter((c) => c.id !== id), cVideos: videos.filter((v) => v.competitorId !== id) });
    setSel(null);
  }
  function addNumbers() {
    if (!current) return;
    const { rows, skipped } = parsePaste(paste);
    if (!rows.length) return setMsg("No links found. Each line needs the video link plus its numbers.");
    const r = mergeRows(videos, current.id, rows, "manual");
    desk.patch({ cVideos: r.videos });
    setPaste("");
    setMsg(`${r.added} new video${r.added === 1 ? "" : "s"}, ${r.updated} updated with a new look${skipped ? `, ${skipped} line${skipped === 1 ? "" : "s"} skipped (no link)` : ""}.`);
  }
  function updateVideo(id: string, patch: Partial<CVideo>) {
    desk.patch({ cVideos: videos.map((v) => (v.id === id ? { ...v, ...patch } : v)) });
  }
  function toPackage(r: Ranked) {
    const note = [r.outlier.value !== null ? `${r.outlier.value}× usual views` : "", r.engagement.value !== null ? `${r.engagement.value}% engagement` : "", r.creator ? `${r.creator.handle} (${C_PLATFORM_LABEL[r.creator.platform]})` : ""].filter(Boolean).join(" · ");
    const g = groupComments(r.video.comments ?? []);
    const p = newPackage({
      title: r.video.title?.slice(0, 120) || `Idea from ${r.creator?.handle ?? "a competitor"}`,
      niche: r.creator?.niche ?? "",
      why: `Reference did unusually well: ${note}. Make an ORIGINAL video on the same need, different angle.`,
      evidence: [{ url: r.video.url, note }],
      painPoints: g.repeated.slice(0, 5).map((x) => `“${x.phrase}” (${x.count} comments)`),
      comments: [...g.questions, ...g.stories].slice(0, 10),
    });
    desk.patch({ packages: [p, ...desk.packages] });
    try {
      sessionStorage.setItem(OPEN_PACKAGE_KEY, p.id);
    } catch {
      /* fine */
    }
    desk.setTab("factory");
  }

  const pattern = current ? postingPattern(videos.filter((v) => v.competitorId === current.id)) : null;
  const times = current ? checkTimes(videos.filter((v) => v.competitorId === current.id)) : null;

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="label">Room · Katran research</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Competitors</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Track up to 10 accounts. Paste their video numbers; Paperloop finds the videos that did far better than that creator usually does (outlier), how engaged people were, and how fast views grow. Missing numbers stay
          missing, never counted as zero. Live API checks come on the laptop.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
        <div className="flex flex-col gap-6">
          <Panel title={`Accounts (${comps.length}/10)`}>
            <div className="grid gap-2">
              <select className={field} value={platform} onChange={(e) => setPlatform(e.target.value as CPlatform)} aria-label="Platform">
                {C_PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {C_PLATFORM_LABEL[p]}
                  </option>
                ))}
              </select>
              <input className={field} placeholder="@handle" value={handle} onChange={(e) => setHandle(e.target.value)} aria-label="Handle" />
              <input className={field} placeholder="Profile link (optional)" value={url} onChange={(e) => setUrl(e.target.value)} aria-label="Profile link" />
              <input className={field} placeholder="Niche (optional)" value={niche} onChange={(e) => setNiche(e.target.value)} aria-label="Niche" />
              <button type="button" className={btn} onClick={add} disabled={!handle.trim()}>
                <Plus className="size-4" /> Add account
              </button>
              {comps.length > 10 ? <p className="text-[0.75rem] text-clay">The plan says start with 10. More is fine, but checks take longer.</p> : null}
            </div>
            <ul className="flex flex-col gap-1">
              {comps.map((c) => {
                const n = videos.filter((v) => v.competitorId === c.id).length;
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => setSel(c.id)}
                      aria-current={sel === c.id ? "true" : undefined}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm ${sel === c.id ? "bg-ink text-bg" : "hover:bg-bg"}`}
                    >
                      <span className="truncate font-semibold">{c.handle}</span>
                      <span className="shrink-0 text-[0.75rem] opacity-80">
                        {C_PLATFORM_LABEL[c.platform]} · {n}
                      </span>
                    </button>
                  </li>
                );
              })}
              {!comps.length ? <li className="text-sm text-muted">No accounts yet. You'll pick the niche and the 10 accounts.</li> : null}
            </ul>
          </Panel>

          {current ? (
            <Panel
              title={current.handle}
              action={
                <button type="button" className={small} onClick={() => remove(current.id)} aria-label="Remove account">
                  <Trash2 className="size-3.5" />
                </button>
              }
            >
              <p className="text-[0.8125rem] text-muted">{HOW_TO[current.platform]}</p>
              {current.url ? (
                <a href={current.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold underline">
                  Open profile <ExternalLink className="size-3.5" />
                </a>
              ) : null}
              {times ? (
                <div className="rounded-lg bg-bg p-3 text-sm">
                  <p className="font-bold">Check twice a day: {times.times.join(" + ")} IST</p>
                  <p className="text-[0.75rem] text-muted">{times.why}</p>
                </div>
              ) : null}
              {pattern && pattern.known ? (
                <div aria-label="Posting days">
                  <p className="label">Posts by day (IST)</p>
                  <div className="mt-1 flex items-end gap-1">
                    {pattern.byDay.map((n, i) => (
                      <div key={i} className="flex flex-1 flex-col items-center gap-1">
                        <div className="w-full rounded-sm bg-cobalt" style={{ height: `${4 + (n / Math.max(...pattern.byDay)) * 40}px` }} title={`${n}`} />
                        <span className="text-[0.625rem] text-muted">{WEEKDAYS[i]}</span>
                      </div>
                    ))}
                  </div>
                  {pattern.bestHours.length ? <p className="mt-2 text-[0.75rem]">Best hours so far: {pattern.bestHours.map((b) => `${String(b.hour).padStart(2, "0")}:00 (${b.outlier}×)`).join(", ")}</p> : null}
                </div>
              ) : null}
              <label className="flex flex-col gap-1 text-sm font-semibold">
                Paste video numbers
                <textarea
                  className={`${field} min-h-32 font-mono text-[0.8125rem]`}
                  value={paste}
                  onChange={(e) => setPaste(e.target.value)}
                  aria-label="Paste video numbers"
                  placeholder={"One per line:\nhttps://instagram.com/reel/abc views 120K likes 5.1K comments 283 shares 2046 saves 2975\n\nor a table copied from a sheet:\nurl, views, likes, comments, shares, saves, published, duration"}
                />
              </label>
              <button type="button" className={btn} onClick={addNumbers} disabled={!paste.trim()}>
                Add numbers
              </button>
              <p className="text-[0.75rem] text-muted">Paste the same link again later: it's saved as a new look, so growth speed can be worked out.</p>
              {msg ? <p className="text-sm font-semibold">{msg}</p> : null}
            </Panel>
          ) : null}
        </div>

        <Panel
          title="Videos that broke out"
          action={
            current ? (
              <label className="flex items-center gap-2 text-[0.75rem] font-semibold">
                <input type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} /> Only {current.handle}
              </label>
            ) : null
          }
        >
          {!ranked.length ? <p className="text-sm text-muted">Paste some numbers on the left. Outlier needs 3+ other videos from the same creator.</p> : null}
          <ol className="flex flex-col gap-3">
            {ranked.slice(0, 60).map((r, i) => (
              <li key={r.video.id} className="rounded-lg border border-line p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[0.75rem] text-muted">
                      #{i + 1} · {r.creator?.handle} · {r.creator ? C_PLATFORM_LABEL[r.creator.platform] : ""}
                      {r.age !== undefined ? ` · ${r.age < 48 ? `${r.age} h old` : `${Math.round(r.age / 24)} days old`}` : ""}
                    </p>
                    <a href={r.video.url} target="_blank" rel="noreferrer" className="block truncate text-sm font-bold underline">
                      {r.video.title || r.video.url}
                    </a>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" className={small} onClick={() => setOpen(open === r.video.id ? null : r.video.id)}>
                      <MessageSquareText className="size-3.5" /> Comments{r.video.comments?.length ? ` (${r.video.comments.length})` : ""}
                    </button>
                    <button type="button" className={small} onClick={() => toPackage(r)}>
                      → Package
                    </button>
                  </div>
                </div>
                <dl className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <Num label="Outlier" value={r.outlier.value !== null ? `${r.outlier.value}×` : "—"} why={r.outlier.why} strong={(r.outlier.value ?? 0) >= 3} />
                  <Num label="Engagement" value={r.engagement.value !== null ? `${r.engagement.value}%` : "—"} why={r.engagement.why} />
                  <Num label="Views/hour" value={r.velocity.value !== null ? fmt(r.velocity.value) : "—"} why={r.velocity.why} />
                  <Num label="Views" value={r.values.views !== undefined ? fmt(r.values.views) : "—"} why={`Looks saved: ${r.video.snapshots.length}`} />
                </dl>
                {open === r.video.id ? <Comments video={r.video} onSave={(comments) => updateVideo(r.video.id, { comments })} /> : null}
              </li>
            ))}
          </ol>
        </Panel>
      </div>
    </div>
  );
}

function Num({ label, value, why, strong }: { label: string; value: string; why: string; strong?: boolean }) {
  return (
    <div className={`rounded-md p-2 ${strong ? "bg-cobalt text-on-cobalt" : "bg-bg"}`} title={why}>
      <dt className="text-[0.6875rem] font-semibold opacity-80">{label}</dt>
      <dd className="text-lg font-extrabold tabular-nums">{value}</dd>
      <p className="text-[0.625rem] leading-tight opacity-80">{why}</p>
    </div>
  );
}

type AiRead = { painPoints?: Record<string, string>[]; questions?: string[]; mood?: string; angles?: string[] };

function Comments({ video, onSave }: { video: CVideo; onSave: (c: string[]) => void }) {
  const desk = useDesk();
  const call = useServerFn(runTool);
  const [text, setText] = useState((video.comments ?? []).join("\n"));
  const [ai, setAi] = useState<AiRead | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const list = (video.comments ?? []).filter(Boolean);
  const g = groupComments(list);

  async function read() {
    setBusy(true);
    setErr("");
    const r = await call({ data: { ...authPayload(desk, desk.customModel.trim() || desk.model), ...appsPayload(desk), tool: "commentRead", input: { video: video.title || video.url, comments: list.slice(0, 120).join("\n").slice(0, 3000) } } }).catch((e: unknown) => ({
      ok: false as const,
      error: e instanceof Error ? e.message : "Failed.",
    }));
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    desk.trackTool(r);
    setAi(r.result as AiRead);
    setErr(r.note ?? "");
  }

  const Group = ({ title, items }: { title: string; items: string[] }) =>
    items.length ? (
      <div>
        <p className="label">
          {title} ({items.length})
        </p>
        <ul className="mt-1 list-disc pl-5 text-[0.8125rem]">
          {items.slice(0, 5).map((c, i) => (
            <li key={i}>{c}</li>
          ))}
        </ul>
      </div>
    ) : null;

  return (
    <div className="mt-3 flex flex-col gap-3 border-t border-line pt-3">
      <textarea className={`${field} min-h-28 text-[0.8125rem]`} value={text} onChange={(e) => setText(e.target.value)} aria-label="Pasted comments" placeholder="Paste comments, one per line (copied from the video page)." />
      <div className="flex flex-wrap gap-2">
        <button type="button" className={small} onClick={() => onSave(text.split(/\r?\n/).map((c) => c.trim()).filter(Boolean).slice(0, 300))}>
          Save comments
        </button>
        <button type="button" className={small} onClick={read} disabled={busy || !list.length || !canRunTools(desk)}>
          <Wand2 className="size-3.5" /> {busy ? "Reading…" : "Read with AI"}
        </button>
      </div>
      {err ? <p className="text-sm text-clay">{err}</p> : null}
      {list.length ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {g.positiveShare !== null ? <p className="text-sm font-semibold sm:col-span-2">{g.positiveShare}% of judged comments are positive{g.positiveShare >= 75 ? ": a strong “people found this useful” signal." : "."}</p> : null}
          {g.repeated.length ? (
            <div className="sm:col-span-2">
              <p className="label">Said again and again</p>
              <div className="mt-1 flex flex-wrap gap-2">
                {g.repeated.map((r) => (
                  <button key={r.phrase} type="button" className="rounded-full bg-mustard px-3 py-1 text-[0.75rem] font-semibold text-on-mustard" onClick={() => desk.addIdea(`Video idea: “${r.phrase}” (${r.count} comments on ${video.url})`)} title="Add to On the table">
                    {r.phrase} · {r.count} +
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          <Group title="Questions" items={g.questions} />
          <Group title="Personal stories" items={g.stories} />
          <Group title="Praise" items={g.praise} />
          <Group title="Complaints / arguments" items={g.complaints} />
        </div>
      ) : null}
      {ai ? (
        <div className="rounded-lg bg-bg p-3 text-[0.8125rem]">
          <p className="label">AI reading (a conclusion, check against the quotes)</p>
          {ai.mood ? <p className="mt-1 font-semibold">{ai.mood}</p> : null}
          <ul className="mt-2 flex flex-col gap-1">
            {(ai.painPoints ?? []).map((p, i) => (
              <li key={i}>
                <b>{p.point}</b> {p.count ? `(${p.count})` : ""} — <i>“{p.quote}”</i>
              </li>
            ))}
          </ul>
          {(ai.angles ?? []).length ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {(ai.angles ?? []).map((a, i) => (
                <button key={i} type="button" className={small} onClick={() => desk.addIdea(a)} title="Add to On the table">
                  + {a}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
