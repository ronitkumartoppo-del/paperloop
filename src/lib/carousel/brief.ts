// The JSON creative brief: one per post (and per variation). Built from the plan + keywords, shown to the owner,
// editable, and then followed by the writer. Includes a structured image prompt (layout + colour + size) the owner can
// paste into any image tool, or that Paperloop uses for its own drawn designs.
import { COLORS, LAYOUTS, HANDRAW_CREDIT } from "../prompts/handraw.ts";
import type { KeywordPlan, PlatformKeywords } from "./keywords.ts";
import { templateFor } from "./templates.ts";
import type { Plan, Platform } from "./types.ts";

export type ImagePrompt = {
  purpose: string;
  size: { width: number; height: number; ratio: string };
  layout: { id: string; name: string; instructions: string };
  color_theme: string;
  subject: string;
  text_on_image: string[];
  composition: string;
  style: string;
  constraints: string[];
  alt_text: string;
  filename: string;
  /** All of the above flattened into one paste-ready prompt. */
  prompt: string;
};

export type PostBrief = {
  id: string;
  platform: Platform;
  variation: number;
  of: number;
  topic: string;
  keywords: PlatformKeywords;
  angle: string;
  template: { id: string; name: string; guide: string };
  voice: { tone: string; style: string; length: string; language: string };
  affiliate_disclosure: boolean;
  image: ImagePrompt | null;
};

const SIZES: Partial<Record<Platform, { width: number; height: number; ratio: string; purpose: string }>> = {
  carousel: { width: 1080, height: 1350, ratio: "4:5", purpose: "Instagram carousel cover" },
  pinterest: { width: 1000, height: 1500, ratio: "2:3", purpose: "Pinterest pin" },
  thread: { width: 1600, height: 900, ratio: "16:9", purpose: "X post image" },
  blog: { width: 1200, height: 630, ratio: "1.91:1", purpose: "Blog featured image" },
  youtube: { width: 1280, height: 720, ratio: "16:9", purpose: "YouTube thumbnail" },
  ytScript: { width: 1280, height: 720, ratio: "16:9", purpose: "YouTube thumbnail" },
  shortScript: { width: 1080, height: 1920, ratio: "9:16", purpose: "Shorts / Reels cover" },
  adScript: { width: 1080, height: 1920, ratio: "9:16", purpose: "Vertical ad key frame" },
};

/** Layouts that suit each platform + template; variations rotate through them for variety. */
const LAYOUT_PICKS: Record<string, string[]> = {
  "carousel:tips": ["SC-006", "IG-007", "SC-016"],
  "carousel:explainer": ["IG-030", "SC-014", "IG-002"],
  "carousel:myth": ["IG-011", "SC-004", "SC-007"],
  "carousel:story": ["SC-001", "SC-008", "SC-015"],
  "carousel:news": ["SC-014", "IG-022", "SC-006"],
  "carousel:compare": ["IG-004", "EC-014", "IG-011"],
  "pinterest:keyword": ["SC-006", "SC-001", "IG-005"],
  "pinterest:howto": ["IG-008", "EC-012", "IG-010"],
  "pinterest:list": ["IG-023", "IG-007", "SC-010"],
  "pinterest:product": ["EC-001", "EC-005", "EC-009"],
  thread: ["SC-016", "SC-007", "IG-022"],
  blog: ["SC-014", "IG-038", "EC-024"],
  youtube: ["IG-022", "SC-016", "EC-001"],
  ytScript: ["IG-022", "SC-016", "EC-001"],
  shortScript: ["SC-016", "SC-006", "EC-010"],
  adScript: ["EC-024", "EC-005", "EC-013"],
};

const PALETTE = ["C-01", "C-10", "C-26", "C-28", "C-31", "C-15", "C-23", "C-09"];

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}

function pickLayout(platform: Platform, templateId: string, variation: number) {
  const ids = LAYOUT_PICKS[`${platform}:${templateId}`] ?? LAYOUT_PICKS[platform] ?? ["SC-001"];
  const id = ids[variation % ids.length];
  return LAYOUTS.find((l) => l.id === id) ?? LAYOUTS[0];
}

const ANGLES = ["the main answer", "a comparison", "mistakes and problems to avoid", "who it is for", "a quick checklist"];

export function imagePrompt(platform: Platform, b: Omit<PostBrief, "image" | "id">): ImagePrompt | null {
  const size = SIZES[platform];
  if (!size) return null;
  const layout = pickLayout(platform, b.template.id, b.variation - 1);
  const color = COLORS.find((c) => c.id === PALETTE[(b.variation - 1 + platform.length) % PALETTE.length]) ?? COLORS[0];
  const headline = b.keywords.primary.replace(/\b\w/g, (m) => m.toUpperCase());
  const text = [headline, ...(platform === "pinterest" || platform === "carousel" ? [b.keywords.secondary[0] ?? ""] : [])].filter(Boolean);
  const constraints = [
    "Text on the image must be exactly as given, spelled correctly, large and readable on a phone",
    "No logos or brand names unless given",
    "No fake reviews, ratings or prices",
    "Leave a safe margin around text",
  ];
  const subject = `${b.topic}: ${b.angle}`;
  const style = `Clean flat editorial illustration, ${b.voice.tone.toLowerCase()} mood`;
  const composition = layout.prompt;
  const alt = `${headline} — ${b.angle}`.slice(0, 180);
  const prompt = [
    `${size.purpose}, ${size.width}x${size.height} (${size.ratio}).`,
    `Subject: ${subject}.`,
    `Layout: ${composition}`,
    `Theme colour: ${color.name}.`,
    `Style: ${style}.`,
    `Text on image: ${text.map((t) => `"${t}"`).join(", ")}.`,
    `Rules: ${constraints.join("; ")}.`,
  ].join(" ");
  return {
    purpose: size.purpose,
    size: { width: size.width, height: size.height, ratio: size.ratio },
    layout: { id: layout.id, name: layout.name, instructions: layout.prompt },
    color_theme: color.name,
    subject,
    text_on_image: text,
    composition,
    style,
    constraints,
    alt_text: alt,
    filename: `${slug(b.keywords.primary)}-${platform}-v${b.variation}.png`,
    prompt,
  };
}

/** One brief per output per variation. */
export function buildBriefs(plan: Plan, kw: (platform: Platform, variation: number) => PlatformKeywords, variations: number): PostBrief[] {
  const out: PostBrief[] = [];
  const n = Math.max(1, Math.min(5, Math.round(variations)));
  for (const platform of plan.outputs) {
    if (platform === "breakdown") continue;
    for (let v = 1; v <= n; v++) {
      const t = templateFor(platform, plan.templates?.[platform]);
      const base: Omit<PostBrief, "image" | "id"> = {
        platform,
        variation: v,
        of: n,
        topic: plan.topic,
        keywords: kw(platform, v - 1),
        angle: n > 1 ? ANGLES[(v - 1) % ANGLES.length] : ANGLES[0],
        template: { id: t.id, name: t.name, guide: t.guide },
        voice: { tone: plan.tone, style: plan.style, length: plan.length, language: plan.language },
        affiliate_disclosure: plan.affiliate,
      };
      out.push({ id: `${platform}-v${v}`, ...base, image: imagePrompt(platform, base) });
    }
  }
  return out;
}

export function briefsFromPlan(plan: Plan, kwPlan: KeywordPlan | null, pick: (platform: Platform, v: number) => PlatformKeywords | undefined, variations: number) {
  return buildBriefs(
    plan,
    (platform, v) =>
      pick(platform, v) ?? kwPlan?.byPlatform[platform] ?? { primary: plan.topic, secondary: [], hashtags: [], questions: [] },
    variations,
  );
}

/** Clean an edited brief coming back from the owner's JSON editor. Unknown fields are dropped. */
export function cleanBrief(raw: unknown, fallback: PostBrief): PostBrief {
  if (!raw || typeof raw !== "object") return fallback;
  const o = raw as Record<string, unknown>;
  const kw = (o.keywords && typeof o.keywords === "object" ? o.keywords : {}) as Record<string, unknown>;
  const list = (v: unknown, max: number) =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").map((x) => x.slice(0, 90)).slice(0, max) : [];
  return {
    ...fallback,
    angle: typeof o.angle === "string" ? o.angle.slice(0, 200) : fallback.angle,
    keywords: {
      primary: typeof kw.primary === "string" && kw.primary.trim() ? kw.primary.slice(0, 90) : fallback.keywords.primary,
      secondary: Array.isArray(kw.secondary) ? list(kw.secondary, 15) : fallback.keywords.secondary,
      hashtags: Array.isArray(kw.hashtags) ? list(kw.hashtags, 10) : fallback.keywords.hashtags,
      questions: Array.isArray(kw.questions) ? list(kw.questions, 8) : fallback.keywords.questions,
    },
    image: fallback.image && o.image && typeof o.image === "object"
      ? { ...fallback.image, ...pickImage(o.image as Record<string, unknown>, fallback.image) }
      : fallback.image,
  };
}

function pickImage(o: Record<string, unknown>, f: ImagePrompt): Partial<ImagePrompt> {
  const str = (v: unknown, max: number, d: string) => (typeof v === "string" && v.trim() ? v.slice(0, max) : d);
  return {
    subject: str(o.subject, 300, f.subject),
    color_theme: str(o.color_theme, 60, f.color_theme),
    style: str(o.style, 300, f.style),
    alt_text: str(o.alt_text, 200, f.alt_text),
    filename: str(o.filename, 90, f.filename).replace(/[^a-z0-9._-]/gi, "-"),
    prompt: str(o.prompt, 2000, f.prompt),
    text_on_image: Array.isArray(o.text_on_image) ? (o.text_on_image as unknown[]).filter((x): x is string => typeof x === "string").slice(0, 4) : f.text_on_image,
  };
}

export { HANDRAW_CREDIT };

/** Approximate screen colours for the theme names, for Paperloop's own drawn designs. */
export const COLOR_HEX: Record<string, string> = {
  "Klein Blue": "#002fa7",
  "Sage Green": "#9caf88",
  "Persimmon Orange": "#ec6a2c",
  "Mustard Yellow": "#e1ad01",
  "Payne's Grey": "#536878",
  "Cinnabar Red": "#e34234",
  Lavender: "#a98fd6",
  "Mint Green": "#98d8b6",
};

/** True when dark text is readable on this background. */
export function lightBackground(hex: string): boolean {
  const n = parseInt(hex.replace("#", ""), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 150;
}

/** The prompt sent to an image model: same picture, but NO text (models misspell); Paperloop draws the headline. */
export function aiImagePrompt(img: ImagePrompt): string {
  return [
    `${img.purpose}, ${img.size.ratio} format.`,
    `Subject: ${img.subject}.`,
    `Composition: ${img.composition.replace(/(theme copy|headline|text|copy|title)[^.]*\./gi, "")}`,
    `Theme colour: ${img.color_theme}.`,
    `Style: ${img.style}.`,
    "Absolutely no text, letters, numbers, logos or watermarks anywhere in the image.",
    "Leave a calm, uncluttered area in the top third for a headline to be added later.",
  ].join(" ");
}
