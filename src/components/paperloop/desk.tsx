import { useEffect, useRef, useState } from "react";
import { PlanningBoard } from "./planning-board";
import { CompetitorsRoom } from "./competitors";
import { FactoryRoom } from "./factory";
import { useServerFn } from "@tanstack/react-start";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  LayoutGrid,
  Clapperboard,
  Boxes,
  Lightbulb, Pin, Radar, Factory,
  CalendarDays,
  Library,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eye,
  EyeOff,
  GalleryHorizontal,
  List,
  PenLine,
  Plug,
  Sparkles,
  Users,
  Vote,
} from "lucide-react";
import { ConnectionsTab } from "@/components/paperloop/connections";
import { StudioTab } from "@/components/paperloop/studio";
import { EnginesPanel } from "@/components/paperloop/engines-panel";
import { AskTab } from "@/components/paperloop/ask";
import { HomeTab } from "@/components/paperloop/home";
import { TableChatCard } from "@/components/paperloop/table-chat";
import { TeamRoom } from "@/components/paperloop/team-room";
import { VotingRoom } from "@/components/paperloop/voting-room";
import { IdeasRoom, LibraryRoom, PlannerRoom, WorkspaceView } from "@/components/paperloop/workspace";
import { WORKSPACES } from "@/lib/carousel/workspaces";
import { ThemePicker } from "@/components/paperloop/theme-picker";
import { applyTheme, isDarkTheme } from "@/lib/carousel/themes";
import { applyLook } from "@/lib/carousel/looks";
import { AppearanceButton } from "@/components/paperloop/appearance";
import { copyText, field, primaryBtn, quietBtn } from "@/components/paperloop/ui";
import { SlideCanvas } from "@/components/paperloop/slide-canvas";
import { downloadPack, downloadSlide } from "@/components/paperloop/export-deck";
import { cleanHandle, composeLocal, deckToPlain } from "@/lib/carousel/compose";
import { runGemini } from "@/lib/carousel/gemini.functions";
import { fetchArticle } from "@/lib/carousel/article.functions";
import { fetchCoverage } from "@/lib/carousel/news.functions";
import { deskNotes, loggedProjects, nextFormat } from "@/lib/carousel/insights";
import { PALETTES } from "@/lib/carousel/palettes";
import { authPayload, hasAnyKey, hydrateDesk, useDesk, type TabId } from "@/lib/carousel/store";
import {
  FORMATS,
  MODELS,
  NICHES,
  SAMPLES,
  formatLabel,
  type Brief,
  type MemoryRow,
  type Project,
  MAX_SOURCES,
  type Article,
  type Fact,
  type FactStatus,
} from "@/lib/carousel/types";

const WARMUP = [
  {
    id: "profile",
    title: "A profile you can read in three seconds",
    detail: "Name the niche. A type mark or logo, not someone else's face. One line on who it is for.",
  },
  {
    id: "watch",
    title: "Teach the interest graph",
    detail: "Ten quiet minutes a day watching and saving posts in the niche. No follow-unfollow.",
  },
  {
    id: "comments",
    title: "Leave ten specific comments",
    detail: "On accounts you would actually read. A real sentence, not “love this”.",
  },
  {
    id: "first",
    title: "Post one carousel, then stop",
    detail: "Reply to every comment in the first hour. No link on day one.",
  },
  {
    id: "pro",
    title: "Switch on a professional account",
    detail: "Insights are free. Those numbers are what you log back here the next day.",
  },
  {
    id: "keyword",
    title: "Add the keyword only after people comment",
    detail: "Paste the DM script into a saved reply, or ManyChat’s free plan. Don’t promise a bot you don’t run.",
  },
] as const;

type Note = { tone: "ok" | "err" | "info"; text: string };


const TABS: { id: TabId; label: string; icon: typeof PenLine }[] = [
  { id: "studio", label: "Studio", icon: Clapperboard },
  { id: "home", label: "Dashboard", icon: LayoutGrid },
  { id: "spaces", label: "Spaces", icon: Boxes },
  { id: "ask", label: "Ask", icon: Sparkles },
  { id: "brief", label: "Brief", icon: PenLine },
  { id: "slides", label: "Slides", icon: GalleryHorizontal },
  { id: "queue", label: "Queue", icon: List },
  { id: "loop", label: "Loop", icon: Activity },
  { id: "connect", label: "Connect", icon: Plug },
];

export function Desk() {
  const desk = useDesk();
  const gemini = useServerFn(runGemini);
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [copied, setCopied] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  useEffect(() => {
    hydrateDesk();
  }, []);

  const firstTheme = useRef(true);
  useEffect(() => {
    applyTheme(desk.theme, !firstTheme.current);
    firstTheme.current = false;
  }, [desk.theme]);
  useEffect(() => {
    applyLook(desk.look, isDarkTheme(desk.theme));
  }, [desk.look, desk.theme]);

  const { brief, current, projects, tab } = desk;
  const activeModel = desk.customModel.trim() || desk.model;
  const slide = current?.deck.slides[index];

  function patchBrief(partial: Partial<Brief>) {
    desk.setBrief({ ...brief, ...partial });
  }

  async function onCopy(label: string, text: string) {
    const ok = await copyText(text);
    setCopied(ok ? label : "");
    setNote(ok ? { tone: "ok", text: `${label} copied.` } : { tone: "err", text: "Couldn’t copy. Select the text instead." });
  }

  async function compose() {
    const topic = brief.topic.trim();
    if (topic.length < 4) {
      setNote({ tone: "err", text: "Add a headline or a question — a few words at least." });
      desk.setTab("brief");
      return;
    }
    const local = composeLocal({ ...brief, topic });
    desk.setCurrent({ id: null, brief: { ...brief, topic }, deck: local, source: "device" });
    setIndex(0);
    desk.setTab("slides");
    if (!hasAnyKey(desk)) {
      setNote({
        tone: "info",
        text: "On-device draft. Paste a Gemini or Groq key on Brief when you want written copy.",
      });
      return;
    }
    setBusy(true);
    setNote({ tone: "info", text: "Writing over the draft…" });
    const memory: MemoryRow[] = projects
      .filter((p) => p.metrics && p.metrics.reach > 0)
      .slice(0, 8)
      .map((p) => ({
        topic: p.brief.topic,
        format: p.brief.format,
        reach: p.metrics!.reach,
        likes: p.metrics!.likes,
        saves: p.metrics!.saves,
        shares: p.metrics!.shares,
        comments: p.metrics!.comments,
      }));
    try {
      const result = await gemini({
        data: {
          ...authPayload(desk, activeModel),
          mode: "compose",
          research: desk.research,
          brief: { ...brief, topic },
          memory,
        },
      });
      if (!result.ok) {
        setNote({ tone: "err", text: result.error });
        return;
      }
      if (result.kind === "deck") {
        desk.setCurrent({ id: null, brief: { ...brief, topic }, deck: result.deck, source: "gemini" });
        desk.track(result.engine, Boolean(result.note));
        setNote({
          tone: "ok",
          text: `${result.note ? `${result.note} ` : ""}Written by ${result.engine === "groq" ? "Groq" : result.engine === "nim" ? "NVIDIA" : "Gemini"}. Read every slide before you post — it can still be wrong.`,
        });
      }
    } catch (error) {
      const text = error instanceof Error ? error.message : "Gemini failed.";
      setNote({ tone: "err", text });
    } finally {
      setBusy(false);
    }
  }

  async function ping() {
    if (!hasAnyKey(desk)) {
      setNote({ tone: "err", text: "Paste a Gemini, Groq or NVIDIA key first." });
      return;
    }
    setBusy(true);
    setNote({ tone: "info", text: "Checking the keys…" });
    try {
      const result = await gemini({
        data: {
          ...authPayload(desk, activeModel),
          mode: "ping",
          research: false,
        },
      });
      setNote(
        result.ok
          ? { tone: "ok", text: result.kind === "pong" ? `Working: ${result.engines.map((e) => (e === "groq" ? `Groq (${desk.groqModel})` : e === "nim" ? `NVIDIA (${desk.nimModel})` : `Gemini (${activeModel})`)).join(" and ")}.` : "Keys work." }
          : { tone: "err", text: result.error },
      );
    } catch (error) {
      setNote({ tone: "err", text: error instanceof Error ? error.message : "Could not reach Gemini." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-dvh bg-bg text-ink">
      <aside className="shell-sidebar fixed inset-y-0 left-0 z-20 hidden w-60 flex-col overflow-y-auto border-r border-ink bg-surface px-5 py-7 md:flex">
        <p className="label">Content press · No. 01</p>
        <p className="mt-2 font-display text-[2.75rem] italic leading-[0.9] tracking-tight">Paperloop</p>
        <p className="mt-3 border-t border-line pt-3 text-sm text-muted">Sources in. Posts, scripts and carousels out.</p>
        <nav className="mt-8 flex flex-col gap-0.5" aria-label="Sections">
          {TABS.filter((t) => t.id !== "spaces").map((item) => (
            <TabButton key={item.id} item={item} active={tab === item.id} onClick={() => desk.setTab(item.id)} />
          ))}
        </nav>
        <p className="label mt-6">Workspaces</p>
        <nav className="mt-2 flex flex-col gap-0.5" aria-label="Workspaces">
          {WORKSPACES.map((w) => {
            const on = tab === "ws" && desk.workspace === w.id;
            return (
              <button
                key={w.id}
                type="button"
                aria-current={on ? "page" : undefined}
                onClick={() => desk.openWorkspace(w.id)}
                className={`nav-item flex min-h-9 items-center gap-3 rounded-lg px-3 text-left text-[0.8125rem] ${on ? "bg-ink text-bg" : "text-ink hover:bg-bg"}`}
              >
                <i className="size-2.5 shrink-0 rounded-full" style={{ background: w.color }} />
                {w.name}
              </button>
            );
          })}
        </nav>
        <p className="label mt-5">Rooms</p>
        <nav className="mt-2 flex flex-col gap-0.5" aria-label="Rooms">
          {(
            [
              ["ideas", "On the table", Lightbulb],
              ["plan", "Planning board", Pin],
              ["rivals", "Competitors", Radar],
              ["factory", "Factory", Factory],
              ["team", "Team", Users],
              ["vote", "Voting table", Vote],
              ["planner", "Planner", CalendarDays],
              ["library", "Library", Library],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              aria-current={tab === id ? "page" : undefined}
              onClick={() => desk.setTab(id)}
              className={`nav-item flex min-h-9 items-center gap-3 rounded-lg px-3 text-left text-[0.8125rem] ${tab === id ? "bg-ink text-bg" : "text-ink hover:bg-bg"}`}
            >
              <Icon className="size-4" aria-hidden="true" />
              {label}
            </button>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-2 pt-6">
          <AppearanceButton theme={desk.theme} look={desk.look} onTheme={(t) => desk.patch({ theme: t })} onLook={(l) => desk.patch({ look: l })} />
          <p className="label">Theme</p>
          <ThemePicker value={desk.theme} onChange={(t) => desk.patch({ theme: t })} />
          <p className="label leading-relaxed">Keys stay on this computer</p>
        </div>
      </aside>

      <div className="md:pl-60">
        <header className="shell-header sticky top-0 z-10 flex items-baseline justify-between border-b border-ink bg-bg/95 px-4 py-3 backdrop-blur md:hidden">
          <p className="font-display text-3xl italic leading-none">Paperloop</p>
          <AppearanceButton compact theme={desk.theme} look={desk.look} onTheme={(t) => desk.patch({ theme: t })} onLook={(l) => desk.patch({ look: l })} />
        </header>

        <main className={`mx-auto flex w-full ${["home", "spaces", "ws", "ideas", "plan", "planner", "library"].includes(tab) ? "max-w-6xl" : ["rivals", "factory", "studio", "team", "vote"].includes(tab) ? "max-w-7xl" : "max-w-3xl"} flex-col gap-6 px-4 py-6 pb-28 md:px-8 md:py-12 md:pb-16`}>
          <Banner note={note} />
          {tab === "studio" && <StudioTab />}
          {tab === "home" && <HomeTab goTo={(t) => desk.setTab(t)} />}
          {tab === "spaces" && <SpacesTab />}
          {tab === "ws" && <WorkspaceView activeModel={activeModel} />}
          {tab === "ideas" && (
            <>
              <TableChatCard tableId="ideas" />
              <IdeasRoom />
            </>
          )}
          {tab === "plan" && (
            <>
              <TableChatCard tableId="planning" />
              <PlanningBoard />
            </>
          )}
          {tab === "rivals" && (
            <>
              <TableChatCard tableId="competitors" />
              <CompetitorsRoom />
            </>
          )}
          {tab === "factory" && (
            <>
              <TableChatCard tableId="factory" />
              <FactoryRoom />
            </>
          )}
          {tab === "team" && <TeamRoom />}
          {tab === "vote" && <VotingRoom />}
          {tab === "planner" && <PlannerRoom />}
          {tab === "library" && <LibraryRoom />}
          {tab === "ask" && <AskTab activeModel={activeModel} />}
          {tab === "connect" && <ConnectionsTab />}
          {tab === "brief" && (
            <BriefTab
              brief={brief}
              patchBrief={patchBrief}
              apiKey={desk.apiKey}
              setApiKey={(apiKey) => desk.patch({ apiKey })}
              model={desk.model}
              setModel={(model) => desk.patch({ model })}
              customModel={desk.customModel}
              setCustomModel={(customModel) => desk.patch({ customModel })}
              research={desk.research}
              setResearch={(research) => desk.patch({ research })}
              showKey={showKey}
              setShowKey={setShowKey}
              busy={busy}
              onPing={ping}
              onCompose={compose}
            />
          )}
          {tab === "slides" && (
            <SlidesTab
              current={current}
              index={index}
              setIndex={setIndex}
              busy={busy}
              copied={copied}
              onCopy={onCopy}
              onSave={() => {
                if (!current) return;
                desk.saveCurrent();
                setNote({ tone: "ok", text: current.id ? "Queue updated." : "Saved to the queue on this device." });
              }}
              saved={Boolean(current?.id)}
            />
          )}
          {tab === "queue" && (
            <QueueTab
              projects={projects}
              confirmDelete={confirmDelete}
              setConfirmDelete={setConfirmDelete}
              onOpen={(id) => {
                desk.openProject(id);
                setIndex(0);
              }}
              onDelete={(id) => desk.deleteProject(id)}
              onStatus={(id, status) => desk.setStatus(id, status)}
            />
          )}
          {tab === "loop" && (
            <LoopTab
              projects={projects}
              warmup={desk.warmup}
              toggleWarmup={desk.toggleWarmup}
              onMetrics={(id, metrics) => {
                desk.setMetrics(id, metrics);
                setNote({ tone: "ok", text: "Logged. The next carousel can see these numbers." });
              }}
              onUseFormat={(format) => {
                patchBrief({ format });
                desk.setTab("brief");
                setNote({ tone: "info", text: `${formatLabel(format)} is set for the next brief.` });
              }}
            />
          )}
        </main>
      </div>

      <nav
        className="dock fixed inset-x-0 bottom-0 z-20 border-t border-ink bg-surface md:hidden"
        aria-label="Sections"
      >
        <ul className="grid grid-cols-7">
          {TABS.filter((t) => t.id !== "queue" && t.id !== "loop").map((item) => {
            const Icon = item.icon;
            const active = tab === item.id || (item.id === "spaces" && ["ws", "ideas", "plan", "rivals", "factory", "team", "vote", "planner", "library", "loop", "queue"].includes(tab));
            return (
              <li key={item.id}>
                <button
                  type="button"
                  aria-current={active ? "page" : undefined}
                  onClick={() => desk.setTab(item.id)}
                  className={`relative flex min-h-14 w-full flex-col items-center justify-center gap-1 font-mono text-[0.625rem] uppercase tracking-[0.08em] ${active ? "text-ink" : "text-muted"}`}
                >
                  {active ? <span aria-hidden="true" className="absolute inset-x-3 top-0 h-[3px] rounded-b bg-cobalt" /> : null}
                  <Icon className="size-5" strokeWidth={active ? 2.2 : 1.6} aria-hidden="true" />
                  {item.label}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

function TabButton({
  item,
  active,
  onClick,
}: {
  item: (typeof TABS)[number];
  active: boolean;
  onClick: () => void;
}) {
  const Icon = item.icon;
  return (
    <button
      type="button"
      aria-current={active ? "page" : undefined}
      onClick={onClick}
      className={`nav-item group flex min-h-11 items-center gap-3 rounded-lg px-3 text-left font-mono text-[0.8125rem] uppercase tracking-[0.08em] transition-colors ${active ? "bg-ink text-bg" : "text-ink hover:bg-bg"}`}
    >
      <Icon className="size-4" strokeWidth={active ? 2.2 : 1.6} aria-hidden="true" />
      {item.label}
      {active ? <span aria-hidden="true" className="nav-dot ml-auto size-2 rounded-full bg-cobalt" /> : null}
    </button>
  );
}

function Banner({ note }: { note: Note | null }) {
  if (!note) return null;
  const tone =
    note.tone === "err"
      ? "border-clay text-clay bg-surface"
      : note.tone === "ok"
        ? "border-ink bg-mustard text-on-mustard"
        : "border-line bg-surface text-ink";
  return (
    <p role="status" className={`reveal rounded-lg border border-l-4 px-4 py-3 font-mono text-[0.8125rem] break-words ${tone}`}>
      {note.text}
    </p>
  );
}

function BriefTab({
  brief,
  patchBrief,
  apiKey,
  setApiKey,
  model,
  setModel,
  customModel,
  setCustomModel,
  research,
  setResearch,
  showKey,
  setShowKey,
  busy,
  onPing,
  onCompose,
}: {
  brief: Brief;
  patchBrief: (partial: Partial<Brief>) => void;
  apiKey: string;
  setApiKey: (value: string) => void;
  model: string;
  setModel: (value: string) => void;
  customModel: string;
  setCustomModel: (value: string) => void;
  research: boolean;
  setResearch: (value: boolean) => void;
  showKey: boolean;
  setShowKey: (value: boolean) => void;
  busy: boolean;
  onPing: () => void;
  onCompose: () => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display text-5xl italic leading-[0.95] tracking-tight md:text-6xl">From a headline to a carousel</h1>
        <p className="mt-2 max-w-xl text-muted">
          The paid version of this is Claude plus a scheduler. Here, Gemini writes the slides if you give it a key.
          You download the images and post them yourself.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {SAMPLES.map((sample) => (
          <button
            key={sample.label}
            type="button"
            className={quietBtn}
            onClick={() =>
              patchBrief({ topic: sample.topic, niche: sample.niche, format: sample.format })
            }
          >
            {sample.label}
          </button>
        ))}
      </div>

      <SourcesBox brief={brief} patchBrief={patchBrief} />

      <label className="flex flex-col gap-2">
        <span className="text-sm font-medium">Headline or question</span>
        <textarea
          id="topic"
          value={brief.topic}
          onChange={(e) => patchBrief({ topic: e.target.value })}
          rows={3}
          maxLength={500}
          placeholder="Paste a headline, or the question the carousel should answer"
          className={field}
        />
      </label>

      <div>
        <p className="text-sm font-medium">Niche</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {NICHES.map((niche) => {
            const on = brief.niche === niche;
            return (
              <button
                key={niche}
                type="button"
                aria-pressed={on}
                onClick={() => patchBrief({ niche })}
                className={`min-h-11 rounded-full px-4 text-sm font-medium ${on ? "bg-ink text-bg" : "border border-line bg-surface text-ink"}`}
              >
                {niche}
              </button>
            );
          })}
        </div>
        <label className="mt-3 flex flex-col gap-2">
          <span className="sr-only">Niche name</span>
          <input
            value={brief.niche}
            onChange={(e) => patchBrief({ niche: e.target.value.slice(0, 40) })}
            className={field}
            maxLength={40}
          />
        </label>
      </div>

      <div>
        <p className="text-sm font-medium">Format</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {FORMATS.map((format) => {
            const on = brief.format === format.id;
            return (
              <button
                key={format.id}
                type="button"
                aria-pressed={on}
                onClick={() => patchBrief({ format: format.id })}
                className={`min-h-16 rounded-xl px-3 py-3 text-left ${on ? "bg-ink text-bg" : "border border-line bg-surface text-ink"}`}
              >
                <span className="block font-medium">{format.label}</span>
                <span className={`mt-1 block text-sm ${on ? "text-bg/80" : "text-muted"}`}>{format.hint}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-2">
          <span className="text-sm font-medium">Handle</span>
          <input
            value={brief.handle}
            onChange={(e) => patchBrief({ handle: e.target.value.replace(/^@/, "").slice(0, 30) })}
            placeholder="yourhandle"
            autoCapitalize="none"
            autoCorrect="off"
            className={field}
          />
        </label>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">Slides</span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              className={`${quietBtn} size-11 px-0`}
              aria-label="Fewer slides"
              disabled={brief.slideCount <= 5}
              onClick={() => patchBrief({ slideCount: brief.slideCount - 1 })}
            >
              −
            </button>
            <span className="min-w-24 text-center font-medium tabular-nums">{brief.slideCount} slides</span>
            <button
              type="button"
              className={`${quietBtn} size-11 px-0`}
              aria-label="More slides"
              disabled={brief.slideCount >= 8}
              onClick={() => patchBrief({ slideCount: brief.slideCount + 1 })}
            >
              +
            </button>
          </div>
        </div>
      </div>

      <div>
        <p className="text-sm font-medium">Palette</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {PALETTES.map((palette) => {
            const on = brief.paletteId === palette.id;
            return (
              <button
                key={palette.id}
                type="button"
                aria-pressed={on}
                onClick={() => patchBrief({ paletteId: palette.id })}
                className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-3 ${on ? "border-ink" : "border-line bg-surface"}`}
              >
                <span
                  className="size-4 rounded-full border border-line"
                  style={{ background: palette.bg, boxShadow: `inset 0 0 0 4px ${palette.accent}` }}
                  aria-hidden="true"
                />
                {palette.name}
              </button>
            );
          })}
        </div>
      </div>

      <label className="flex flex-col gap-2">
        <span className="text-sm font-medium">Voice</span>
        <input
          value={brief.voice}
          onChange={(e) => patchBrief({ voice: e.target.value.slice(0, 300) })}
          className={field}
        />
      </label>

      <label className="flex flex-col gap-2">
        <span className="text-sm font-medium">Competitor caption, optional</span>
        <textarea
          value={brief.competitor}
          onChange={(e) => patchBrief({ competitor: e.target.value.slice(0, 800) })}
          rows={3}
          placeholder="Paste one if you want a different angle. It will not be copied line for line."
          className={field}
        />
      </label>

      <section className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4">
        <div>
          <h2 className="font-display text-2xl italic">Gemini key</h2>
          <p className="mt-1 text-sm text-muted">
            Stays in this browser. Sent to Google only when you compose or test. A free key lives in{" "}
            <a className="underline" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">
              Google AI Studio
            </a>
            . Instagram login is never asked for.
          </p>
        </div>
        <div className="flex gap-2">
          <label className="sr-only" htmlFor="gemini-key">
            Gemini API key
          </label>
          <input
            id="gemini-key"
            type={showKey ? "text" : "password"}
            value={apiKey}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => setApiKey(e.target.value.slice(0, 200))}
            placeholder="Paste key"
            className={field}
          />
          <button
            type="button"
            className={`${quietBtn} size-11 shrink-0 px-0`}
            aria-label={showKey ? "Hide key" : "Show key"}
            onClick={() => setShowKey(!showKey)}
          >
            {showKey ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
        <label className="flex flex-col gap-2">
          <span className="text-sm font-medium">Model</span>
          <select
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className={field}
          >
            {MODELS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-2">
          <span className="text-sm font-medium">Custom model id, if AI Studio shows a different name</span>
          <input
            value={customModel}
            onChange={(e) => setCustomModel(e.target.value.slice(0, 80))}
            placeholder="gemini-3.5-flash-lite"
            className={field}
            autoCapitalize="none"
            autoCorrect="off"
          />
        </label>
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={research}
            onChange={(e) => setResearch(e.target.checked)}
            className="size-4 accent-cobalt"
          />
          Let Gemini search the web for this headline (paid Gemini keys only; free keys skip it, news comes from the news search instead)
        </label>
        <button type="button" className={quietBtn} onClick={onPing} disabled={busy}>
          Test keys
        </button>
      </section>

      <EnginesPanel />

      <button type="button" className={primaryBtn} onClick={onCompose} disabled={busy}>
        {busy ? "Writing…" : "Compose carousel"}
      </button>
      <p className="text-sm text-muted">
        Composing replaces the carousel on the Slides tab. Save it to the queue first if you want to keep it.
      </p>

      <details className="rounded-lg border border-line bg-surface px-4 py-3">
        <summary className="font-medium">What this replaces</summary>
        <ul className="mt-3 space-y-3 text-sm text-muted">
          <li>
            <span className="text-ink">Claude</span> — your Gemini key, on the free tier if Google still gives you one.
          </li>
          <li>
            <span className="text-ink">Blotato posting</span> — download the PNGs and paste the caption. Schedule in Meta
            Business Suite, which is free.
          </li>
          <li>
            <span className="text-ink">Comment-to-DM</span> — you get the keyword and the message. Reply by hand, or paste
            it into ManyChat’s free plan. This site never holds your Instagram password.
          </li>
          <li>
            <span className="text-ink">Weekly review</span> — log reach and saves on the Loop tab. The next Gemini draft
            sees what got saved.
          </li>
        </ul>
      </details>
    </div>
  );
}

function SlidesTab({
  current,
  index,
  setIndex,
  busy,
  copied,
  onCopy,
  onSave,
  saved,
}: {
  current: ReturnType<typeof useDesk.getState>["current"];
  index: number;
  setIndex: (n: number) => void;
  busy: boolean;
  copied: string;
  onCopy: (label: string, text: string) => void;
  onSave: () => void;
  saved: boolean;
}) {
  if (!current) {
    return (
      <div className="rounded-lg border border-line bg-surface px-4 py-8">
        <h1 className="font-display text-5xl italic leading-[0.95] tracking-tight">No carousel yet</h1>
        <p className="mt-2 text-muted">Write a headline on Brief, or tap a sample, then compose.</p>
      </div>
    );
  }
  const deck = current.deck;
  const total = deck.slides.length;
  const safeIndex = Math.min(index, total - 1);
  const slide = deck.slides[safeIndex];
  const handle = cleanHandle(current.brief.handle);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-5xl italic leading-[0.95] tracking-tight">Slides</h1>
          <p className="text-sm text-muted">
            {current.source === "gemini" ? "Written with Gemini" : "On-device draft"} · {safeIndex + 1} / {total}
            {busy ? " · still writing" : ""}
          </p>
        </div>
      </div>

      <SlideCanvas
        slide={slide}
        index={safeIndex}
        total={total}
        handle={handle}
        paletteId={current.brief.paletteId}
      />

      <FactsTable facts={current.deck.facts ?? []} />

      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          className={quietBtn}
          aria-label="Previous slide"
          disabled={safeIndex === 0}
          onClick={() => setIndex(safeIndex - 1)}
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          Prev
        </button>
        <p className="text-sm font-medium tabular-nums">
          {safeIndex + 1} / {total}
        </p>
        <button
          type="button"
          className={quietBtn}
          aria-label="Next slide"
          disabled={safeIndex >= total - 1}
          onClick={() => setIndex(safeIndex + 1)}
        >
          Next
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className={quietBtn}
          onClick={() => downloadSlide(deck, safeIndex, handle, current.brief.paletteId)}
        >
          <Download className="size-4" aria-hidden="true" />
          This slide
        </button>
        <button
          type="button"
          className={primaryBtn}
          onClick={() => downloadPack(deck, handle, current.brief.paletteId)}
        >
          <Download className="size-4" aria-hidden="true" />
          Download pack
        </button>
      </div>

      <section className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-medium">Caption</h2>
          <button type="button" className={quietBtn} onClick={() => onCopy("Caption", deck.caption)}>
            <Copy className="size-4" aria-hidden="true" />
            {copied === "Caption" ? "Copied" : "Copy"}
          </button>
        </div>
        <p className="whitespace-pre-wrap text-sm">{deck.caption}</p>
        <p className="text-sm text-muted">{deck.hashtags.join(" ")}</p>
        <button
          type="button"
          className={quietBtn}
          onClick={() => onCopy("Hashtags", deck.hashtags.join(" "))}
        >
          Copy hashtags
        </button>
      </section>

      <section className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4">
        <h2 className="font-medium">Comment keyword</h2>
        <p className="font-display text-5xl italic leading-[0.95] tracking-tight">{deck.dmKeyword}</p>
        <p className="whitespace-pre-wrap text-sm text-muted">{deck.dmMessage}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={quietBtn} onClick={() => onCopy("Keyword", deck.dmKeyword)}>
            Copy keyword
          </button>
          <button type="button" className={quietBtn} onClick={() => onCopy("DM script", deck.dmMessage)}>
            Copy DM script
          </button>
        </div>
        {deck.firstComment ? (
          <button type="button" className={quietBtn} onClick={() => onCopy("First comment", deck.firstComment)}>
            Copy first comment
          </button>
        ) : null}
      </section>

      <p className="text-sm text-muted">{deck.postingNote}</p>
      <button type="button" className={quietBtn} onClick={() => onCopy("Slide text", deckToPlain(deck))}>
        Copy all slide text
      </button>
      <button type="button" className={primaryBtn} onClick={onSave}>
        <Check className="size-4" aria-hidden="true" />
        {saved ? "Update queue" : "Save to queue"}
      </button>
    </div>
  );
}

function QueueTab({
  projects,
  confirmDelete,
  setConfirmDelete,
  onOpen,
  onDelete,
  onStatus,
}: {
  projects: Project[];
  confirmDelete: string | null;
  setConfirmDelete: (id: string | null) => void;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
  onStatus: (id: string, status: Project["status"]) => void;
}) {
  if (projects.length === 0) {
    return (
      <div className="rounded-lg border border-line bg-surface px-4 py-8">
        <h1 className="font-display text-5xl italic leading-[0.95] tracking-tight">Queue is empty</h1>
        <p className="mt-2 text-muted">Saved carousels stay on this device. Nothing is uploaded.</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <h1 className="font-display text-5xl italic leading-[0.95] tracking-tight">Queue</h1>
      <ul className="flex flex-col gap-3">
        {projects.map((project) => (
          <li key={project.id} className="rounded-lg border border-line bg-surface p-4">
            <p className="text-xs font-medium tracking-wide text-muted uppercase">
              {formatLabel(project.brief.format)} · {project.status === "posted" ? "Posted" : "Draft"} ·{" "}
              {project.source === "gemini" ? "Gemini" : "On device"}
            </p>
            <h2 className="mt-1 font-display text-2xl italic leading-snug">{project.brief.topic}</h2>
            <p className="mt-1 text-sm text-muted">{project.deck.slides.length} slides</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className={primaryBtn} onClick={() => onOpen(project.id)}>
                Open
              </button>
              <button
                type="button"
                className={quietBtn}
                onClick={() => onStatus(project.id, project.status === "posted" ? "draft" : "posted")}
              >
                {project.status === "posted" ? "Mark draft" : "Mark posted"}
              </button>
              <button
                type="button"
                className={quietBtn}
                onClick={() => {
                  if (confirmDelete === project.id) {
                    onDelete(project.id);
                    setConfirmDelete(null);
                  } else setConfirmDelete(project.id);
                }}
              >
                {confirmDelete === project.id ? "Tap again to delete" : "Delete"}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function LoopTab({
  projects,
  warmup,
  toggleWarmup,
  onMetrics,
  onUseFormat,
}: {
  projects: Project[];
  warmup: Record<string, boolean>;
  toggleWarmup: (id: string) => void;
  onMetrics: (id: string, metrics: Project["metrics"] & object) => void;
  onUseFormat: (format: Project["brief"]["format"]) => void;
}) {
  const notes = deskNotes(projects);
  const logged = loggedProjects(projects);
  const suggested = nextFormat(projects);
  const [selected, setSelected] = useState("");
  const project = projects.find((p) => p.id === selected) ?? projects[0];

  useEffect(() => {
    if (!project) return;
    if (!selected) setSelected(project.id);
  }, [project, selected]);

  const chart = logged.map((p, i) => ({
    label: String(i + 1),
    saves: p.metrics!.saves,
    name: p.brief.topic,
  }));

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display text-5xl italic leading-[0.95] tracking-tight">The loop</h1>
        <p className="mt-2 text-muted">
          Post it, wait a day, log the free insights from Instagram. The next Gemini draft prefers whatever people
          saved.
        </p>
      </div>

      <section className="flex flex-col gap-2">
        <h2 className="font-medium">Warm a new account</h2>
        <ul className="flex flex-col gap-2">
          {WARMUP.map((item) => {
            const on = Boolean(warmup[item.id]);
            return (
              <li key={item.id}>
                <label className="flex gap-3 rounded-lg border border-line bg-surface p-4">
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => toggleWarmup(item.id)}
                    className="mt-1 size-4 accent-cobalt"
                  />
                  <span>
                    <span className="block font-medium">{item.title}</span>
                    <span className="mt-1 block text-sm text-muted">{item.detail}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-medium">Desk notes</h2>
        <ul className="flex flex-col gap-2">
          {notes.map((item) => (
            <li key={item.title} className="rounded-lg border border-line bg-mustard px-4 py-3 text-on-mustard">
              <p className="font-medium">{item.title}</p>
              <p className="mt-1 text-sm">{item.body}</p>
            </li>
          ))}
        </ul>
        {suggested ? (
          <button type="button" className={quietBtn} onClick={() => onUseFormat(suggested)}>
            Use {formatLabel(suggested)} next
          </button>
        ) : null}
      </section>

      {chart.length > 0 ? (
        <section className="rounded-lg border border-line bg-surface p-4">
          <h2 className="font-medium">Saves</h2>
          <div className="mt-3 h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart}>
                <XAxis dataKey="label" tick={{ fill: "var(--color-muted)", fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fill: "var(--color-muted)", fontSize: 12 }} width={32} />
                <Tooltip
                  formatter={(value, _name, item) => [value, item.payload.name as string]}
                  cursor={{ fill: "var(--color-line)" }}
                />
                <Bar dataKey="saves" fill="var(--color-cobalt)" radius={6} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <ol className="mt-3 space-y-1 text-sm text-muted">
            {chart.map((row) => (
              <li key={row.label} className="tabular-nums">
                {row.label}. {row.name} — {row.saves} saves
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <MetricForm
        projects={projects}
        project={project}
        selected={project?.id ?? ""}
        setSelected={setSelected}
        onMetrics={onMetrics}
      />
    </div>
  );
}

function MetricForm({
  projects,
  project,
  selected,
  setSelected,
  onMetrics,
}: {
  projects: Project[];
  project: Project | undefined;
  selected: string;
  setSelected: (id: string) => void;
  onMetrics: (id: string, metrics: NonNullable<Project["metrics"]>) => void;
}) {
  const [reach, setReach] = useState(0);
  const [likes, setLikes] = useState(0);
  const [saves, setSaves] = useState(0);
  const [shares, setShares] = useState(0);
  const [comments, setComments] = useState(0);
  const [logNote, setLogNote] = useState("");

  useEffect(() => {
    setReach(project?.metrics?.reach ?? 0);
    setLikes(project?.metrics?.likes ?? 0);
    setSaves(project?.metrics?.saves ?? 0);
    setShares(project?.metrics?.shares ?? 0);
    setComments(project?.metrics?.comments ?? 0);
    setLogNote(project?.metrics?.note ?? "");
  }, [project?.id, project?.metrics]);

  if (!project) {
    return (
      <section className="rounded-lg border border-line bg-surface p-4">
        <h2 className="font-medium">Log a post</h2>
        <p className="mt-1 text-sm text-muted">Save a carousel to the queue, post it, then come back with the numbers.</p>
      </section>
    );
  }

  const fields = [
    ["Reach", reach, setReach],
    ["Likes", likes, setLikes],
    ["Saves", saves, setSaves],
    ["Shares", shares, setShares],
    ["Comments", comments, setComments],
  ] as const;

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4">
      <h2 className="font-medium">Log a post</h2>
      <label className="flex flex-col gap-2 text-sm">
        Which carousel
        <select value={selected} onChange={(e) => setSelected(e.target.value)} className={field}>
          {projects.map((item) => (
            <option key={item.id} value={item.id}>
              {item.brief.topic.slice(0, 80)}
            </option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        {fields.map(([label, value, setter]) => (
          <label key={label} className="flex flex-col gap-2 text-sm">
            {label}
            <input
              inputMode="numeric"
              value={value}
              onChange={(e) => setter(Math.max(0, Number(e.target.value.replace(/[^\d]/g, "")) || 0))}
              className={`${field} tabular-nums`}
            />
          </label>
        ))}
      </div>
      <label className="flex flex-col gap-2 text-sm">
        What you noticed
        <input value={logNote} onChange={(e) => setLogNote(e.target.value.slice(0, 240))} className={field} />
      </label>
      <button
        type="button"
        className={primaryBtn}
        onClick={() =>
          onMetrics(project.id, {
            reach,
            likes,
            saves,
            shares,
            comments,
            note: logNote,
            loggedAt: Date.now(),
          })
        }
      >
        Save numbers
      </button>
    </section>
  );
}

function daysOld(published: string): number | null {
  const t = Date.parse(published);
  if (!Number.isFinite(t)) return null;
  return Math.floor((Date.now() - t) / 86_400_000);
}

function SourcesBox({
  brief,
  patchBrief,
}: {
  brief: Brief;
  patchBrief: (partial: Partial<Brief>) => void;
}) {
  const read = useServerFn(fetchArticle);
  const find = useServerFn(fetchCoverage);
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState<"" | "read" | "find">("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const sources = brief.sources;
  const full = sources.length >= MAX_SOURCES;

  function addSources(found: Article[]) {
    const known = new Set(sources.map((a) => a.url));
    const merged = [...sources, ...found.filter((a) => !known.has(a.url))].slice(0, MAX_SOURCES);
    patchBrief({ sources: merged, topic: brief.topic.trim() ? brief.topic : merged[0]?.title || brief.topic });
  }

  async function onRead() {
    setLoading("read");
    setError("");
    setInfo("");
    try {
      const result = await read({ data: { url } });
      if (!result.ok) return setError(result.error);
      addSources([result.article]);
      setUrl("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't read that page.");
    } finally {
      setLoading("");
    }
  }

  async function onFind() {
    setLoading("find");
    setError("");
    setInfo("");
    try {
      const result = await find({ data: { topic: brief.topic } });
      if (!result.ok) return setError(result.error);
      addSources(result.articles);
      setInfo(
        `Found ${result.articles.length} article${result.articles.length === 1 ? "" : "s"} for “${result.query}”.` +
          (result.skipped.length ? ` ${result.skipped.length} site(s) blocked the reader and were skipped.` : ""),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "News search failed.");
    } finally {
      setLoading("");
    }
  }

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4">
      <div>
        <p className="text-sm font-medium">Sources ({sources.length}/{MAX_SOURCES})</p>
        <p className="mt-1 text-sm text-muted">
          Find coverage searches news from the last 7 days for your headline, reads up to {MAX_SOURCES} articles from
          different websites and strips the clutter. Gemini then compares them and only uses facts it can trace.
        </p>
      </div>
      <button
        type="button"
        className={primaryBtn}
        disabled={Boolean(loading) || full || brief.topic.trim().length < 4}
        onClick={onFind}
      >
        {loading === "find" ? "Searching and reading…" : "Find coverage for this headline"}
      </button>
      <div className="flex gap-2">
        <input
          type="url"
          inputMode="url"
          aria-label="Add an article link"
          value={url}
          onChange={(e) => setUrl(e.target.value.slice(0, 2000))}
          placeholder="…or paste one link: https://"
          className={`${field} min-w-0 flex-1`}
        />
        <button
          type="button"
          className={quietBtn}
          disabled={Boolean(loading) || full || url.trim().length < 8}
          onClick={onRead}
        >
          {loading === "read" ? "Reading…" : "Read"}
        </button>
      </div>
      {error ? <p className="text-sm text-clay">{error}</p> : null}
      {info ? <p className="text-sm text-muted">{info}</p> : null}
      {sources.length ? (
        <ul className="flex flex-col gap-2">
          {sources.map((a) => {
            const age = daysOld(a.published);
            return (
              <li key={a.url} className="flex flex-col gap-1 rounded-xl border border-line bg-bg p-3 text-sm">
                <a href={a.url} target="_blank" rel="noreferrer" className="font-medium underline-offset-2 hover:underline">
                  {a.title || "Untitled article"}
                </a>
                <p className="text-muted">
                  {a.site}
                  {a.published ? ` · ${new Date(a.published).toLocaleDateString()}` : " · no date found"}
                  {` · ${a.words.toLocaleString()} words`}
                </p>
                {age !== null && age > 7 ? (
                  <p className="text-clay">{age} days old. Check it is still news.</p>
                ) : null}
                <button
                  type="button"
                  className="self-start text-sm text-muted underline"
                  onClick={() => patchBrief({ sources: sources.filter((x) => x.url !== a.url) })}
                >
                  Remove
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}

const FACT_STYLE: Record<FactStatus, { mark: string; label: string; cls: string }> = {
  agreed: { mark: "✅", label: "Sources agree", cls: "" },
  single: { mark: "⚠️", label: "One source only", cls: "" },
  conflict: { mark: "❌", label: "Sources disagree", cls: "text-clay" },
};

function FactsTable({ facts }: { facts: Fact[] }) {
  if (facts.length === 0) return null;
  const order: FactStatus[] = ["agreed", "single", "conflict"];
  const sorted = [...facts].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));
  const count = (s: FactStatus) => facts.filter((f) => f.status === s).length;
  return (
    <section className="rounded-lg border border-line bg-surface p-4">
      <h2 className="font-medium">Fact check</h2>
      <p className="mt-1 text-sm text-muted">
        {count("agreed")} agreed · {count("single")} one source · {count("conflict")} disagree. Gemini built this from the
        articles; check anything that matters by opening the links.
      </p>
      <ul className="mt-3 flex flex-col gap-2">
        {sorted.map((f, i) => (
          <li key={i} className={`flex gap-2 text-sm ${FACT_STYLE[f.status].cls}`}>
            <span aria-label={FACT_STYLE[f.status].label} title={FACT_STYLE[f.status].label}>
              {FACT_STYLE[f.status].mark}
            </span>
            <span>
              {f.claim}
              <span className="text-muted"> — {f.sources.join(", ") || "no outlet named"}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Phones (and anyone): pick a workspace or a shared room. */
function SpacesTab() {
  const desk = useDesk();
  const counts = (id: string) => desk.work.filter((w) => w.ws === id).length;
  return (
    <div className="flex flex-col gap-5">
      <header>
        <p className="text-sm font-medium text-muted">Pick where to work today</p>
        <h1 className="font-display text-4xl tracking-tight">Workspaces</h1>
      </header>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {WORKSPACES.map((w) => (
          <button
            key={w.id}
            type="button"
            onClick={() => desk.openWorkspace(w.id)}
            className="sheet flex flex-col items-start gap-2 rounded-lg border border-ink/80 bg-surface p-4 text-left"
          >
            <span className="grid size-10 place-items-center rounded-md text-lg font-extrabold text-white" style={{ background: w.color }}>
              {w.name.slice(0, 1)}
            </span>
            <span className="font-bold">{w.name}</span>
            <span className="text-[0.75rem] text-muted">{w.blurb}</span>
            <span className="text-[0.75rem] font-semibold tabular-nums">{counts(w.id)} made</span>
          </button>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-3">
        {(
          [
            ["ideas", "On the table"],
            ["plan", "Planning board"],
            ["rivals", "Competitors"],
            ["factory", "Factory"],
            ["team", "Team"],
            ["vote", "Voting table"],
            ["planner", "Planner"],
            ["library", "Library"],
            ["loop", "Loop"],
            ["queue", "Queue"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" onClick={() => desk.setTab(id)} className="sheet rounded-lg border border-ink/80 bg-surface p-4 text-left text-sm font-bold">
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
