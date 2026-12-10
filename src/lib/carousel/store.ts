import { cleanTracks, type MusicTrack } from "@/lib/carousel/music";
import { create } from "zustand";
import { cleanOptions } from "@/lib/carousel/brain";
import { cleanWorkflow, DEFAULT_FLOW, type Workflow } from "@/lib/carousel/workflow";
import { cleanWork, STAGES, WORKSPACES, type ProductStage, type Scores, type Section, type WorkItem, type WorkspaceId } from "@/lib/carousel/workspaces";
import { cleanRoles, DEFAULT_ROLES, pickGroqModel, pickNimModel, type EngineId, type Prefer, type Role } from "@/lib/carousel/engines";
import { DEFAULT_BRIEF, DEFAULT_OPTIONS, MAX_SOURCES, type Article, type Brief, type Deck, type Options, type Recipe, type Metrics, type Project, type Source } from "@/lib/carousel/types";

const STORAGE_KEY = "paperloop-desk-v1";
const MAX_PROJECTS = 30;

export type TabId = "studio" | "home" | "spaces" | "ws" | "ideas" | "plan" | "rivals" | "factory" | "team" | "vote" | "planner" | "library" | "ask" | "brief" | "slides" | "queue" | "loop" | "connect";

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
import { cleanLook, type Look } from "@/lib/carousel/looks";
import { bump as bumpHandoff, DEFAULT_DAILY_LIMIT, todayKey, type HandoffUse, type SiteId } from "@/lib/files/handoff";
import { cleanLinks, cleanPlans, type PlanLink, type PlanNote } from "@/lib/carousel/planboard";
import { EMPTY_NOTES, type ChatMsg, type Notes } from "@/lib/carousel/meeting";
import { cleanCompetitors, cleanVideos, type Competitor, type CVideo } from "@/lib/carousel/competitors";
import { APPS, cleanRoutes, DEFAULT_APP_ROUTES, type AppId, type AppJob } from "@/lib/ai-apps/apps";
import { cleanPackages, type VideoPackage } from "@/lib/carousel/package";
export type { Theme };
export type DayStat = { calls: number; images: number; jobs: number };

export type Idea = { id: string; text: string; ws?: WorkspaceId; createdAt: number };
export type Product = {
  id: string;
  name: string;
  type: string;
  stage: ProductStage;
  scores: Scores;
  notes: string;
  outline: string;
  listing: string;
  checks: string[];
  createdAt: number;
  /** Team meeting (chat kept short here; the full notes are saved to the laptop folder). */
  meeting?: { chat: ChatMsg[]; notes: Notes; went?: boolean };
};

type Persisted = {
  /** Everything made, per workspace (powers Library, Calendar, Report). */
  work: WorkItem[];
  ideas: Idea[];
  /** Planning board (future ideas): sticky notes + red strings. */
  plans: PlanNote[];
  /** Uses of your ChatGPT / Grok / Gemini subscriptions today, and the daily cap per app. */
  handoffUse?: HandoffUse;
  handoffLimit: number;
  /** Background songs for the next YouTube video; their credit goes into every YouTube description. */
  music: MusicTrack[];
  /** "apps" = AI tools run on your subscriptions (Grok / Codex / Gemini CLI on the laptop) first, keys as backup. */
  toolsVia: "keys" | "apps";
  /** Which subscription app does which job. */
  appRoutes: Record<AppJob, AppId>;
  planLinks: PlanLink[];
  /** Competitor tracker (Katran): accounts + their videos with dated looks at the numbers. */
  competitors: Competitor[];
  cVideos: CVideo[];
  /** Video production packages (Factory board). */
  packages: VideoPackage[];
  products: Product[];
  workspace: WorkspaceId;
  section: Section;
  /** Amazon Associates tracking tag, for the link tool. */
  amazonTag: string;
  /** A topic handed to the Ask box (from Ideas, tools). Read once, then cleared. */
  draftTopic: string;
  theme: Theme;
  /** Colour combo on top of the theme (Appearance panel). */
  look: Look;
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
  useHandoff: (site: SiteId) => void;
  setToolsVia: (v: "keys" | "apps") => void;
  /** Count one AI tool run: on the subscription's daily counter if an app made it, else on the engine meter. */
  trackTool: (r: { engine: string; app?: AppId; note?: string }) => void;
  setAppRoute: (job: AppJob, app: AppId) => void;
  trackJob: () => void;
  addWork: (items: Omit<WorkItem, "id" | "createdAt" | "status">[]) => void;
  updateWork: (id: string, patch: Partial<WorkItem>) => void;
  removeWork: (id: string) => void;
  openWorkspace: (ws: WorkspaceId, section?: Section) => void;
  addIdea: (text: string, ws?: WorkspaceId) => void;
  removeIdea: (id: string) => void;
  saveProduct: (p: Product) => void;
  removeProduct: (id: string) => void;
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
    work: s.work.slice(0, 400),
    ideas: s.ideas.slice(0, 200),
    plans: s.plans.slice(0, 150),
    handoffUse: s.handoffUse,
    handoffLimit: s.handoffLimit,
    music: s.music,
    toolsVia: s.toolsVia,
    appRoutes: s.appRoutes,
    planLinks: s.planLinks.slice(0, 400),
    competitors: s.competitors.slice(0, 50),
    cVideos: s.cVideos.slice(0, 600),
    packages: s.packages.slice(0, 120),
    products: s.products.slice(0, 60),
    workspace: s.workspace,
    section: s.section,
    amazonTag: s.amazonTag,
    draftTopic: s.draftTopic,
    theme: s.theme,
    look: s.look,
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
  tab: "studio",
  work: [],
  ideas: [],
  plans: [],
  handoffLimit: DEFAULT_DAILY_LIMIT,
  music: [],
  toolsVia: "keys",
  appRoutes: { ...DEFAULT_APP_ROUTES },
  planLinks: [],
  competitors: [],
  cVideos: [],
  packages: [],
  products: [],
  workspace: "youtube",
  section: "overview",
  amazonTag: "",
  draftTopic: "",
  theme: "studio",
  look: cleanLook({}),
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
  useHandoff: (site) => set({ handoffUse: bumpHandoff(get().handoffUse, site) }),
  setToolsVia: (v) => set({ toolsVia: v }),
  trackTool: (r) => {
    if (r.app) get().useHandoff(APPS[r.app].counter);
    else if (r.engine === "gemini" || r.engine === "groq" || r.engine === "nim") get().track(r.engine, Boolean(r.note));
  },
  setAppRoute: (job, app) => set({ appRoutes: { ...get().appRoutes, [job]: app } }),
  trackImage: () => {
    const u = get().usage.day === today() ? get().usage : freshUsage();
    set({ usage: { ...u, nim: u.nim + 1, images: u.images + 1 }, history: bump(bump(get().history, "images"), "calls") });
  },
  trackJob: () => set({ history: bump(get().history, "jobs") }),
  addWork: (items) => {
    const now = Date.now();
    const made: WorkItem[] = items.map((it, i) => ({ ...it, id: `${uid()}${i}`, createdAt: now - i, status: "draft" }));
    set({ work: [...made, ...get().work].slice(0, 400) });
  },
  updateWork: (id, patch) => set({ work: get().work.map((w) => (w.id === id ? { ...w, ...patch, id: w.id } : w)) }),
  removeWork: (id) => set({ work: get().work.filter((w) => w.id !== id) }),
  openWorkspace: (ws, section = "overview") => set({ tab: "ws", workspace: ws, section }),
  addIdea: (text, ws) => {
    const t = text.trim().slice(0, 500);
    if (!t) return;
    set({ ideas: [{ id: uid(), text: t, ws, createdAt: Date.now() }, ...get().ideas].slice(0, 200) });
  },
  removeIdea: (id) => set({ ideas: get().ideas.filter((x) => x.id !== id) }),
  saveProduct: (p) => {
    const list = get().products;
    set({ products: list.some((x) => x.id === p.id) ? list.map((x) => (x.id === p.id ? p : x)) : [p, ...list].slice(0, 60) });
  },
  removeProduct: (id) => set({ products: get().products.filter((x) => x.id !== id) }),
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
        look: cleanLook((data.look && typeof data.look === "object" ? data.look : {}) as Record<string, unknown>),
        work: Array.isArray(data.work) ? data.work.map(cleanWork).filter((w): w is WorkItem => w !== null).slice(0, 400) : [],
        plans: cleanPlans(data.plans),
        handoffLimit: Math.max(1, Math.min(500, Math.round(Number(data.handoffLimit) || DEFAULT_DAILY_LIMIT))),
        ...(data.handoffUse && typeof data.handoffUse === "object" && typeof (data.handoffUse as HandoffUse).day === "string"
          ? { handoffUse: { day: (data.handoffUse as HandoffUse).day, chatgpt: Number((data.handoffUse as HandoffUse).chatgpt) || 0, grok: Number((data.handoffUse as HandoffUse).grok) || 0, gemini: Number((data.handoffUse as HandoffUse).gemini) || 0 } }
          : {}),
        toolsVia: data.toolsVia === "apps" ? "apps" : "keys",
        music: cleanTracks(data.music),
        appRoutes: cleanRoutes(data.appRoutes),
        planLinks: cleanLinks(data.planLinks, cleanPlans(data.plans)),
        competitors: cleanCompetitors(data.competitors),
        cVideos: cleanVideos(data.cVideos, cleanCompetitors(data.competitors)),
        packages: cleanPackages(data.packages),
        ideas: Array.isArray(data.ideas)
          ? data.ideas
              .filter((x): x is Idea => !!x && typeof (x as Idea).text === "string" && typeof (x as Idea).id === "string")
              .map((x) => ({ id: x.id, text: x.text.slice(0, 500), ws: WORKSPACES.some((w) => w.id === x.ws) ? x.ws : undefined, createdAt: Number(x.createdAt) || Date.now() }))
              .slice(0, 200)
          : [],
        products: Array.isArray(data.products) ? data.products.map(cleanProduct).filter((x): x is Product => x !== null).slice(0, 60) : [],
        workspace: WORKSPACES.some((w) => w.id === data.workspace) ? (data.workspace as WorkspaceId) : "youtube",
        section: ["overview", "chat", "create", "tools", "calendar", "library", "report"].includes(data.section as string) ? (data.section as Section) : "overview",
        amazonTag: typeof data.amazonTag === "string" ? data.amazonTag.slice(0, 40) : "",
        draftTopic: typeof data.draftTopic === "string" ? data.draftTopic.slice(0, 500) : "",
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

/** Sent with AI tool requests when "use my AI apps" is on: who does what + today's use per subscription. */
export function appsPayload(s: Pick<Persisted, "toolsVia" | "appRoutes" | "handoffUse" | "handoffLimit">) {
  if (s.toolsVia !== "apps") return {};
  const u = s.handoffUse && s.handoffUse.day === todayKey() ? s.handoffUse : undefined;
  return { apps: { routes: s.appRoutes, used: { chatgpt: u?.chatgpt ?? 0, grok: u?.grok ?? 0, gemini: u?.gemini ?? 0 }, limit: s.handoffLimit } };
}

/** AI tools can run: a key is set, or your AI apps are switched on. */
export function canRunTools(s: Pick<Persisted, "apiKey" | "groqKey" | "nimKey" | "toolsVia">): boolean {
  return s.toolsVia === "apps" || hasAnyKey(s);
}

export function hasAnyKey(s: Pick<Persisted, "apiKey" | "groqKey" | "nimKey">): boolean {
  return [s.apiKey, s.groqKey, s.nimKey].some((k) => k.trim().length >= 10);
}

function cleanProduct(raw: unknown): Product | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.id !== "string" || typeof o.name !== "string") return null;
  const sc = (o.scores && typeof o.scores === "object" ? o.scores : {}) as Record<string, unknown>;
  const n = (v: unknown) => Math.min(10, Math.max(1, Math.round(Number(v) || 5)));
  const str = (v: unknown, m: number) => (typeof v === "string" ? v.slice(0, m) : "");
  return {
    id: o.id.slice(0, 40),
    name: o.name.slice(0, 120),
    type: str(o.type, 60) || "Printable",
    stage: STAGES.some((x) => x.id === o.stage) ? (o.stage as ProductStage) : "idea",
    scores: { demand: n(sc.demand), competition: n(sc.competition), effort: n(sc.effort), price: n(sc.price), fit: n(sc.fit) },
    notes: str(o.notes, 5000),
    outline: str(o.outline, 10000),
    listing: str(o.listing, 6000),
    checks: Array.isArray(o.checks) ? o.checks.filter((x): x is string => typeof x === "string").slice(0, 20) : [],
    createdAt: Number(o.createdAt) || Date.now(),
    ...(o.meeting && typeof o.meeting === "object" ? { meeting: cleanMeeting(o.meeting as Record<string, unknown>) } : {}),
  };
}

const WHO = new Set(["strategist", "buyer", "designer", "writer", "builder", "critic", "owner", "notes"]);
function cleanMeeting(m: Record<string, unknown>): { chat: ChatMsg[]; notes: Notes; went?: boolean } {
  const chat: ChatMsg[] = (Array.isArray(m.chat) ? m.chat : []).slice(-120).flatMap((x) => {
    if (!x || typeof x !== "object") return [];
    const o = x as Record<string, unknown>;
    if (!WHO.has(String(o.who))) return [];
    const s = o.sample && typeof o.sample === "object" ? (o.sample as Record<string, unknown>) : null;
    const check = ["pass", "fix", "fail"].includes(String(o.check)) ? (String(o.check) as ChatMsg["check"]) : undefined;
    return [
      {
        who: String(o.who) as ChatMsg["who"],
        text: String(o.text ?? "").slice(0, 1000),
        at: Number(o.at) || 0,
        ...(check ? { check } : {}),
        ...(s ? { sample: { kind: (["text", "image", "handoff"].includes(String(s.kind)) ? s.kind : "text") as "text", title: String(s.title ?? "").slice(0, 120), content: String(s.content ?? "").slice(0, 8000) } } : {}),
      },
    ];
  });
  const n = (m.notes && typeof m.notes === "object" ? m.notes : {}) as Record<string, unknown>;
  const l = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").map((x) => x.slice(0, 200)).slice(0, 30) : []);
  return { chat, notes: { ...EMPTY_NOTES, decided: l(n.decided), open: l(n.open), instructions: l(n.instructions), todo: l(n.todo) }, ...(m.went === true ? { went: true } : {}) };
}

// --- Backup / Restore --------------------------------------------------------------

const SECRET_FIELDS = ["apiKey", "groqKey", "nimKey"] as const;

/** Everything saved, minus API keys, as a downloadable JSON string. */
export function backupJson(): string {
  const snap = snapshot(useDesk.getState()) as Record<string, unknown>;
  for (const k of SECRET_FIELDS) delete snap[k];
  return JSON.stringify({ paperloopBackup: 1, savedAt: new Date().toISOString(), data: snap }, null, 2);
}

/** Load a backup file. Keeps this computer's keys. Returns a short summary, or throws a plain-English error. */
export function restoreBackup(text: string): string {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("That file isn't a Paperloop backup (not readable).");
  }
  const o = parsed as { paperloopBackup?: number; data?: Record<string, unknown> };
  if (o?.paperloopBackup !== 1 || !o.data || typeof o.data !== "object") throw new Error("That file isn't a Paperloop backup.");
  const data = { ...o.data };
  for (const k of SECRET_FIELDS) delete data[k];
  const cur = useDesk.getState();
  const keep = { apiKey: cur.apiKey, groqKey: cur.groqKey, nimKey: cur.nimKey };
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...data, ...keep }));
  useDesk.setState({ hydrated: false });
  hydrateDesk();
  const s = useDesk.getState();
  return `Restored ${s.work.length} work items, ${s.projects.length} carousels, ${s.flows.length} flows, ${s.ideas.length} ideas, ${s.products.length} products.`;
}
