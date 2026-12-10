import type { ChannelId } from "./rulebook.ts";
export type FormatId = "news" | "breakdown" | "myth" | "list" | "story";

export type SlideRole = "cover" | "point" | "close";

export type Slide = {
  role: SlideRole;
  kicker: string;
  title: string;
  body: string;
};

export type Deck = {
  slides: Slide[];
  caption: string;
  hashtags: string[];
  firstComment: string;
  dmKeyword: string;
  dmMessage: string;
  postingNote: string;
  facts?: Fact[];
};

export type FactStatus = "agreed" | "single" | "conflict";

export type Fact = {
  claim: string;
  sources: string[];
  status: FactStatus;
};

export type Article = {
  url: string;
  title: string;
  site: string;
  byline: string;
  published: string;
  text: string;
  truncated: boolean;
  words: number;
};

export const MAX_SOURCES = 6;

export type Brief = {
  topic: string;
  niche: string;
  format: FormatId;
  handle: string;
  voice: string;
  slideCount: number;
  competitor: string;
  paletteId: string;
  sources: Article[];
  factCheck?: FactMode;
};

export type Source = "device" | "gemini";

export type Metrics = {
  reach: number;
  likes: number;
  saves: number;
  shares: number;
  comments: number;
  note: string;
  loggedAt: number;
};

export type Project = {
  id: string;
  createdAt: number;
  brief: Brief;
  deck: Deck;
  source: Source;
  status: "draft" | "posted";
  metrics?: Metrics;
};

export type MemoryRow = {
  topic: string;
  format: FormatId;
  reach: number;
  likes: number;
  saves: number;
  shares: number;
  comments: number;
};

export const FORMATS: { id: FormatId; label: string; hint: string }[] = [
  { id: "news", label: "News", hint: "Headline, then what is actually known" },
  { id: "breakdown", label: "Breakdown", hint: "One idea, taken apart" },
  { id: "myth", label: "Myth / fact", hint: "The wrong version, then the fix" },
  { id: "list", label: "Save list", hint: "Steps people bookmark" },
  { id: "story", label: "Story", hint: "A tension, then the turn" },
];

export const NICHES = ["Skincare", "Money", "News", "Habits", "Tech"] as const;

export const MODELS = [
  { id: "gemini-3.5-flash-lite", label: "Flash Lite 3.5 — cheapest" },
  { id: "gemini-3.8-flash", label: "Flash 3.8" },
  { id: "gemini-3.6-flash", label: "Flash 3.6" },
  { id: "gemini-2.5-flash", label: "Flash 2.5" },
  { id: "gemini-flash-latest", label: "Flash latest alias" },
] as const;

export const SAMPLES: { label: string; topic: string; niche: string; format: FormatId }[] = [
  {
    label: "News headline",
    topic: "The FBI crime intelligence center was reportedly hacked again",
    niche: "News",
    format: "news",
  },
  {
    label: "Skincare",
    topic: "Why moisturizer pills under sunscreen",
    niche: "Skincare",
    format: "breakdown",
  },
  {
    label: "Money law",
    topic: "Why a speeding fine in Finland can cost a month of salary",
    niche: "Money",
    format: "story",
  },
];

export const DEFAULT_BRIEF: Brief = {
  topic: "",
  niche: "News",
  format: "news",
  handle: "",
  voice: "Calm, specific, short sentences. No emoji.",
  slideCount: 7,
  competitor: "",
  paletteId: "ivory",
  sources: [],
};

export function formatLabel(id: FormatId): string {
  return FORMATS.find((f) => f.id === id)?.label ?? id;
}

export type Platform =
  | "carousel"
  | "pinterest"
  | "thread"
  | "reddit"
  | "blog"
  | "youtube"
  | "ytScript"
  | "shortScript"
  | "adScript"
  | "breakdown";

export const PLATFORMS: { id: Platform; label: string; group: "post" | "video" }[] = [
  { id: "carousel", label: "Instagram carousel", group: "post" },
  { id: "pinterest", label: "Pinterest pin", group: "post" },
  { id: "thread", label: "X thread", group: "post" },
  { id: "reddit", label: "Reddit post", group: "post" },
  { id: "blog", label: "Blog draft", group: "post" },
  { id: "youtube", label: "YouTube title + description", group: "video" },
  { id: "ytScript", label: "YouTube video script", group: "video" },
  { id: "shortScript", label: "Shorts / Reels script", group: "video" },
  { id: "adScript", label: "Video ad script", group: "video" },
  { id: "breakdown", label: "Video breakdown report", group: "video" },
];

export type FactMode = "strict" | "normal" | "off";
export type SourceMode = "auto" | "news" | "none";

/** Everything the dropdowns control. A recipe is a saved set of these. */
export type Options = {
  outputs: Platform[];
  sources: SourceMode;
  articles: number;
  daysBack: number;
  factCheck: FactMode;
  tone: string;
  style: string;
  length: "short" | "medium" | "long";
  language: string;
  affiliate: boolean;
  /** Chosen template per output; missing = that output's default. */
  templates: Partial<Record<Platform, string>>;
  /** How many different versions of each output (1-3). Each leads with a different keyword. */
  variations: number;
  /** Which channel's rule book the writer follows (docs/rulebook.md). */
  channel?: ChannelId;
};

export const TONES = ["Calm", "Friendly", "Bold", "Funny", "Expert", "Hype", "Storyteller"] as const;
export const STYLES = ["Explainer", "Listicle", "How-to", "Myth vs fact", "Story", "Review", "Comparison", "News"] as const;
export const LANGUAGES = ["English", "Hindi", "Hinglish", "Spanish", "French", "German", "Portuguese"] as const;

export const DEFAULT_OPTIONS: Options = {
  outputs: ["carousel", "pinterest", "thread"],
  sources: "auto",
  articles: 3,
  daysBack: 7,
  factCheck: "normal",
  tone: "Calm",
  style: "Explainer",
  length: "medium",
  language: "English",
  affiliate: false,
  templates: {},
  variations: 1,
  channel: "none",
};

export type Plan = Options & {
  topic: string;
  niche: string;
  youtubeUrls: string[];
  articleUrls: string[];
  understood: string;
  /** Batch variations: "angle 3 of 10" so repeated jobs differ. */
  angle?: string;
  /** Owner rules from Rule boxes above Write in the flowchart. */
  rules?: string[];
  /** Keywords each platform must target (from the keyword plate). */
  keywords?: Partial<Record<Platform, { primary: string; secondary: string[]; hashtags: string[]; questions: string[] }>>;
};

export function wantsNews(plan: Plan): boolean {
  if (plan.sources === "none" || plan.articles === 0) return false;
  if (plan.sources === "news") return true;
  return plan.youtubeUrls.length === 0 && plan.articleUrls.length === 0;
}

export type Recipe = { id: string; name: string; note: string; options: Options; builtIn?: boolean };

export type VideoReport = {
  title: string;
  channel: string;
  format: string;
  hook: { seconds: string; text: string; type: string; why: string };
  structure: { time: string; section: string; purpose: string }[];
  tone: string;
  style: string;
  pacing: string;
  keywords: { word: string; count: string }[];
  ctas: string[];
  techniques: string[];
  copyThis: string[];
  avoid: string[];
};

export type Posts = {
  pinterest?: { title: string; description: string; altText: string; keywords: string[] };
  thread?: { tweets: string[] };
  reddit?: { title: string; body: string; subreddits: string[] };
  blog?: { title: string; slug: string; metaDescription: string; markdown: string };
  youtube?: { title: string; description: string; tags: string[] };
  ytScript?: { title: string; hook: string; sections: { heading: string; script: string; visuals: string }[]; cta: string; thumbnailText: string };
  shortScript?: { hook: string; beats: { time: string; line: string; onScreen: string }[]; cta: string; caption: string };
  adScript?: { hookVariants: string[]; beats: { time: string; line: string; visual: string }[]; cta: string; disclosure: string };
  checkBefore: string;
};
