import { create } from "zustand";
import { cleanOptions } from "@/lib/carousel/brain";
import { cleanWorkflow, DEFAULT_FLOW, type Workflow } from "@/lib/carousel/workflow";
import { cleanRoles, DEFAULT_ROLES, pickGroqModel, pickNimModel, type EngineId, type Prefer, type Role } from "@/lib/carousel/engines";
import { DEFAULT_BRIEF, DEFAULT_OPTIONS, MAX_SOURCES, type Article, type Brief, type Deck, type Options, type Recipe, type Metrics, type Project, type Source } from "@/lib/carousel/types";

const STORAGE_KEY = "paperloop-desk-v1";
const MAX_PROJECTS = 30;

export type TabId = "home" | "ask" | "brief" | "slides" | "queue" | "loop" | "connect";

export type Current = {
  id: string | null;
  brief: Brief;
  deck: Deck;
  source: Source;
};

export type Usage = { day: string; gemini: number; groq: number; nim: number; images: number; switches: number };

const today = () => new Date().toISOString().slice(0, 10);
const freshUsage = (): Usage => ({ day: today(), gemini: 0, groq: 0, nim: 0, images: 0, switches: 0 });

import { isTheme, type Theme } from "@/lib/carousel/themes";
export type { Theme };
export type DayStat = { calls: number; images: number; jobs: number };

type Persisted = {
  theme: Theme;
  /** Activity per day (YYYY-MM-DD), last 60 days, for the dashboard charts. */
  history: Record<string, DayStat>;
  apiKey: string;
  groqKey: string;
  groqModel: string;
  nimKey: string;
  nimModel: string;
  roles: Record<Role, EngineId>;
  prefer: Prefer;
  usage: Usage;
  model: string;
  customModel: string;
  research: boolean;
  brief: Brief;
  current: Current | null;
  projects: Project[];
  warmup: Record<string, boolean>;
  options: Options;
  recipes: Recipe[];
  /** The owner's saved flowcharts (built-in ones live in workflow.ts). */
  flows: Workflow[];
  /** The flow being edited / used for the next run. */
  flow: Workflow;
};

type DeskState = Persisted & {
  hydrated: boolean;
  tab: TabId;
  setTab: (tab: TabId) => void;
  patch: (partial: Partial<Persisted>) => void;
  setBrief: (brief: Brief) => void;
  setCurrent: (current: Current | null) => void;
  saveCurrent: () => void;
  openProject: (id: string) => void;
  deleteProject: (id: string) => void;
  setStatus: (id: string, status: Project["status"]) => void;
  setMetrics: (id: string, metrics: Metrics) => void;
  toggleWarmup: (id: string) => void;
  saveRecipe: (name: string) => void;
  track: (engine: EngineId | undefined, switched: boolean) => void;
  trackImage: () => void;
  trackJob: () => void;
  deleteRecipe: (id: string) => void;
};

function bump(h: Record<string, DayStat>, k: keyof DayStat): Record<string, DayStat> {
  const d = today();
  const cur = h[d] ?? { calls: 0, images: 0, jobs: 0 };
  const next = { ...h, [d]: { ...cur, [k]: cur[k] + 1 } };
  const keys = Object.keys(next).sort();
  for (const old of keys.slice(0, Math.max(0, keys.length - 60))) delete next[old];
  return next;
}

function asHistory(v: unknown): Record<string, DayStat> {
  if (!v || typeof v !== "object") return {};
  const out: Record<string, DayStat> = {};
  for (const [k, raw] of Object.entries(v as Record<string, unknown>)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !raw || typeof raw !== "object") continue;
    const o = raw as Record<string, unknown>;
    out[k] = { calls: Number(o.calls) || 0, images: Number(o.images) || 0, jobs: Number(o.jobs) || 0 };
  }
  return out;
}

function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

function asArticle(value: unknown): Article | null {
  if (!value || typeof value !== "object") return null;
  const a = value as Partial<Article>;
  if (typeof a.url !== "string" || typeof a.text !== "string" || !a.text) return null;
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
  return {
    url: a.url.slice(0, 2000),
    title: str(a.title, 300),
    site: str(a.site, 80),
    byline: str(a.byline, 120),
    published: str(a.published, 40),
    text: a.text.slice(0, 8000),
    truncated: Boolean(a.truncated),
    words: typeof a.words === "number" ? a.words : 0,
  };
}

function asSources(v: Partial<Brief> & { article?: unknown }): Article[] {
  const raw: unknown[] = Array.isArray(v.sources) ? v.sources : v.article ? [v.article] : [];
  return raw
    .map(asArticle)
    .filter((a): a is Article => a !== null)
    .slice(0, MAX_SOURCES);
}

function asBrief(value: unknown): Brief {
  const v = (value ?? {}) as Partial<Brief> & { article?: unknown };
  const format = v.format;
  const ok =
    format === "news" || format === "breakdown" || format === "myth" || format === "list" || format === "story";
  const { article: _legacy, ...rest } = v;
  void _legacy;
  return {
    ...DEFAULT_BRIEF,
    ...rest,
    format: ok ? format : DEFAULT_BRIEF.format,
    slideCount:
      typeof v.slideCount === "number" ? Math.min(8, Math.max(5, Math.round(v.slideCount))) : DEFAULT_BRIEF.slideCount,
    topic: typeof v.topic === "string" ? v.topic.slice(0, 500) : "",
    niche: typeof v.niche === "string" ? v.niche.slice(0, 40) : DEFAULT_BRIEF.niche,
    handle: typeof v.handle === "string" ? v.handle.slice(0, 30) : "",
    voice: typeof v.voice === "string" ? v.voice.slice(0, 300) : DEFAULT_BRIEF.voice,
    competitor: typeof v.competitor === "string" ? v.competitor.slice(0, 800) : "",
    paletteId: typeof v.paletteId === "string" ? v.paletteId : DEFAULT_BRIEF.paletteId,
    sources: asSources(v),
  };
}

function asDeck(value: unknown): Deck | null {
  if (!value || typeof value !== "object") return null;
  const d = value as Deck;
  if (!Array.isArray(d.slides) || d.slides.length < 1) return null;
  if (typeof d.caption !== "string") return null;
  return d;
}

function snapshot(s: DeskState): Persisted {
  return {
    theme: s.theme,
    history: s.history,
    apiKey: s.apiKey,
    groqKey: s.groqKey,
    groqModel: s.groqModel,
    nimKey: s.nimKey,
    nimModel: s.nimModel,
    roles: s.roles,
    prefer: s.prefer,
    usage: s.usage,
    model: s.model,
    customModel: s.customModel,
    research: s.research,
    brief: s.brief,
    current: s.current,
    projects: s.projects.slice(0, MAX_PROJECTS),
    warmup: s.warmup,
    options: s.options,
    recipes: s.recipes.slice(0, 40),
    flows: s.flows.slice(0, 30),
    flow: s.flow,
  };
}

export const useDesk = create<DeskState>((set, get) => ({
  hydrated: false,
  tab: "home",
  theme: "studio",
  history: {},
  apiKey: "",
  groqKey: "",
  groqModel: pickGroqModel(""),
  nimKey: "",
  nimModel: pickNimModel(""),
  roles: DEFAULT_ROLES,
  prefer: "gemini",
  usage: freshUsage(),
  model: "gemini-3.5-flash-lite",
  customModel: "",
  research: true,
  brief: DEFAULT_BRIEF,
  current: null,
  projects: [],
  warmup: {},
  options: DEFAULT_OPTIONS,
  recipes: [],
  flows: [],
  flow: DEFAULT_FLOW,
  setTab: (tab) => set({ tab }),
  patch: (partial) => set(partial),
  setBrief: (brief) => set({ brief }),
  setCurrent: (current) => set({ current }),
  saveCurrent: () => {
    const { current, projects } = get();
    if (!current) return;
    if (current.id) {
      set({
        projects: projects.map((p) =>
          p.id === current.id ? { ...p, brief: current.brief, deck: current.deck, source: current.source } : p,
        ),
      });
      return;
    }
    const id = uid();
    const project: Project = {
      id,
      createdAt: Date.now(),
      brief: current.brief,
      deck: current.deck,
      source: current.source,
      status: "draft",
    };
    set({
      current: { ...current, id },
      projects: [project, ...projects].slice(0, MAX_PROJECTS),
    });
  },
  openProject: (id) => {
    const project = get().projects.find((p) => p.id === id);
    if (!project) return;
    set({
      tab: "slides",
      brief: project.brief,
      current: { id: project.id, brief: project.brief, deck: project.deck, source: project.source },
    });
  },
  deleteProject: (id) => {
    const { current } = get();
    set({
      projects: get().projects.filter((p) => p.id !== id),
      current: current?.id === id ? null : current,
    });
  },
  setStatus: (id, status) => {
    set({
      projects: get().projects.map((p) => (p.id === id ? { ...p, status } : p)),
    });
  },
  setMetrics: (id, metrics) => {
    set({
      projects: get().projects.map((p) =>
        p.id === id ? { ...p, status: "posted", metrics } : p,
      ),
    });
  },
  track: (engine, switched) => {
    if (!engine) return;
    const u = get().usage.day === today() ? get().usage : freshUsage();
    set({ usage: { ...u, [engine]: u[engine] + 1, switches: u.switches + (switched ? 1 : 0) }, history: bump(get().history, "calls") });
  },
  trackImage: () => {
    const u = get().usage.day === today() ? get().usage : freshUsage();
    set({ usage: { ...u, nim: u.nim + 1, images: u.images + 1 }, history: bump(bump(get().history, "images"), "calls") });
  },
  trackJob: () => set({ history: bump(get().history, "jobs") }),
  saveRecipe: (name) => {
    const { options, recipes } = get();
    const recipe: Recipe = { id: uid(), name: name.trim().slice(0, 40) || "My recipe", note: "Saved by you", options };
    set({ recipes: [recipe, ...recipes].slice(0, 40) });
  },
  deleteRecipe: (id) => set({ recipes: get().recipes.filter((r) => r.id !== id) }),
  toggleWarmup: (id) => {
    const warmup = { ...get().warmup, [id]: !get().warmup[id] };
    set({ warmup });
  },
}));

export function hydrateDesk() {
  if (useDesk.getState().hydrated) return;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const data = JSON.parse(raw) as Partial<Persisted>;
      const currentDeck = data.current ? asDeck(data.current.deck) : null;
      useDesk.setState({
        theme: isTheme(data.theme) ? data.theme : "studio",
        history: asHistory(data.history),
        apiKey: typeof data.apiKey === "string" ? data.apiKey.slice(0, 200) : "",
        groqKey: typeof data.groqKey === "string" ? data.groqKey.slice(0, 200) : "",
        groqModel: pickGroqModel(data.groqModel),
        nimKey: typeof data.nimKey === "string" ? data.nimKey.slice(0, 200) : "",
        nimModel: pickNimModel(data.nimModel),
        roles: cleanRoles(data.roles),
        prefer: data.prefer === "groq" || data.prefer === "nim" ? data.prefer : "gemini",
        usage:
          data.usage && typeof data.usage === "object" && data.usage.day === today()
            ? {
                day: data.usage.day,
                gemini: Number(data.usage.gemini) || 0,
                groq: Number(data.usage.groq) || 0,
                nim: Number(data.usage.nim) || 0,
                images: Number(data.usage.images) || 0,
                switches: Number(data.usage.switches) || 0,
              }
            : freshUsage(),
        model: typeof data.model === "string" ? data.model : "gemini-3.5-flash-lite",
        customModel: typeof data.customModel === "string" ? data.customModel.slice(0, 80) : "",
        research: data.research !== false,
        brief: asBrief(data.brief),
        current:
          data.current && currentDeck
            ? {
                id: typeof data.current.id === "string" ? data.current.id : null,
                brief: asBrief(data.current.brief),
                deck: currentDeck,
                source: data.current.source === "gemini" ? "gemini" : "device",
              }
            : null,
        projects: Array.isArray(data.projects)
          ? data.projects
              .filter((p) => p && asDeck((p as Project).deck))
              .slice(0, MAX_PROJECTS)
              .map((p) => {
                const item = p as Project;
                return {
                  ...item,
                  brief: asBrief(item.brief),
                  deck: asDeck(item.deck) as Deck,
                  status: item.status === "posted" ? "posted" : "draft",
                };
              })
          : [],
        warmup: data.warmup && typeof data.warmup === "object" ? data.warmup : {},
        options: cleanOptions(data.options),
        flows: Array.isArray(data.flows) ? data.flows.map(cleanWorkflow).filter((f): f is Workflow => f !== null).slice(0, 30) : [],
        flow: cleanWorkflow(data.flow) ?? DEFAULT_FLOW,
        recipes: Array.isArray(data.recipes)
          ? data.recipes
              .filter((r): r is Recipe => !!r && typeof r === "object" && typeof (r as Recipe).id === "string")
              .slice(0, 40)
              .map((r) => ({ id: r.id, name: String(r.name ?? "Recipe").slice(0, 40), note: String(r.note ?? ""), options: cleanOptions(r.options) }))
          : [],
        hydrated: true,
      });
      return;
    }
  } catch {
    /* ignore broken storage */
  }
  useDesk.setState({ hydrated: true });
}

useDesk.subscribe((state) => {
  if (!state.hydrated || typeof localStorage === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot(state)));
});

/** What every AI request carries: whichever keys are set, and which engine goes first. */
export function authPayload(
  s: Pick<Persisted, "apiKey" | "groqKey" | "groqModel" | "nimKey" | "nimModel" | "roles" | "prefer">,
  geminiModel: string,
) {
  return {
    apiKey: s.apiKey.trim(),
    model: geminiModel,
    groqKey: s.groqKey.trim(),
    groqModel: s.groqModel,
    nimKey: s.nimKey.trim(),
    nimModel: s.nimModel,
    roles: s.roles,
    prefer: s.prefer,
  };
}

export function hasAnyKey(s: Pick<Persisted, "apiKey" | "groqKey" | "nimKey">): boolean {
  return [s.apiKey, s.groqKey, s.nimKey].some((k) => k.trim().length >= 10);
}
