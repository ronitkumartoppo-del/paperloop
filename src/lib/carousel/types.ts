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

export type Platform = "carousel" | "pinterest" | "thread" | "reddit" | "blog" | "youtube";

export const PLATFORMS: { id: Platform; label: string }[] = [
  { id: "carousel", label: "Instagram carousel" },
  { id: "pinterest", label: "Pinterest pin" },
  { id: "thread", label: "X thread" },
  { id: "reddit", label: "Reddit post" },
  { id: "blog", label: "Blog draft" },
  { id: "youtube", label: "YouTube description" },
];

export type Plan = {
  topic: string;
  niche: string;
  tone: string;
  outputs: Platform[];
  findNews: boolean;
  youtubeUrls: string[];
  articleUrls: string[];
  affiliate: boolean;
  understood: string;
};

export type Posts = {
  pinterest?: { title: string; description: string; altText: string; keywords: string[] };
  thread?: { tweets: string[] };
  reddit?: { title: string; body: string; subreddits: string[] };
  blog?: { title: string; slug: string; metaDescription: string; markdown: string };
  youtube?: { title: string; description: string; tags: string[] };
  checkBefore: string;
};
