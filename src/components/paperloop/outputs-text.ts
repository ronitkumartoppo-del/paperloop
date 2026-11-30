import { PLATFORMS, type Posts, type VideoReport } from "@/lib/carousel/types";

export const label = (id: string) => PLATFORMS.find((p) => p.id === id)?.label ?? id;

export function postsToText(posts: Posts): { id: string; text: string; postable: boolean }[] {
  const out: { id: string; text: string; postable: boolean }[] = [];
  if (posts.pinterest) {
    const p = posts.pinterest;
    out.push({ id: "pinterest", postable: true, text: `${p.title}\n\n${p.description}\n\nAlt text: ${p.altText}\nKeywords: ${p.keywords.join(", ")}` });
  }
  if (posts.thread) out.push({ id: "thread", postable: true, text: posts.thread.tweets.map((t, i) => `${i + 1}/ ${t}`).join("\n\n") });
  if (posts.reddit) {
    const r = posts.reddit;
    out.push({ id: "reddit", postable: true, text: `${r.title}\n\n${r.body}\n\nSubreddits to consider: ${r.subreddits.map((x) => `r/${x}`).join(", ")}` });
  }
  if (posts.blog) {
    const b = posts.blog;
    out.push({ id: "blog", postable: true, text: `# ${b.title}\nSlug: ${b.slug}\nMeta: ${b.metaDescription}\n\n${b.markdown}` });
  }
  if (posts.youtube) {
    const y = posts.youtube;
    out.push({ id: "youtube", postable: false, text: `${y.title}\n\n${y.description}\n\nTags: ${y.tags.join(", ")}` });
  }
  if (posts.ytScript) {
    const y = posts.ytScript;
    out.push({
      id: "ytScript",
      postable: false,
      text: [
        `TITLE: ${y.title}`,
        `THUMBNAIL TEXT: ${y.thumbnailText}`,
        "",
        `HOOK (0:00–0:15)\n${y.hook}`,
        ...y.sections.map((s, i) => `\n${i + 1}. ${s.heading.toUpperCase()}\n${s.script}${s.visuals ? `\n[Visuals: ${s.visuals}]` : ""}`),
        `\nCALL TO ACTION\n${y.cta}`,
      ].join("\n"),
    });
  }
  if (posts.shortScript) {
    const s = posts.shortScript;
    out.push({
      id: "shortScript",
      postable: false,
      text: [`HOOK: ${s.hook}`, "", ...s.beats.map((b) => `[${b.time}] ${b.line}${b.onScreen ? `\n   On screen: ${b.onScreen}` : ""}`), "", `CTA: ${s.cta}`, "", `CAPTION:\n${s.caption}`].join("\n"),
    });
  }
  if (posts.adScript) {
    const a = posts.adScript;
    out.push({
      id: "adScript",
      postable: false,
      text: [
        "HOOKS TO TEST:",
        ...a.hookVariants.map((h, i) => `${i + 1}. ${h}`),
        "",
        ...a.beats.map((b) => `[${b.time}] ${b.line}${b.visual ? `\n   Visual: ${b.visual}` : ""}`),
        "",
        `CTA: ${a.cta}`,
        a.disclosure ? `DISCLOSURE: ${a.disclosure}` : "",
      ].join("\n"),
    });
  }
  return out;
}

export function reportToText(r: VideoReport): string {
  const list = (title: string, xs: string[]) => (xs.length ? `\n${title}\n${xs.map((x) => `- ${x}`).join("\n")}` : "");
  return [
    `VIDEO BREAKDOWN: ${r.title}${r.channel ? ` (${r.channel})` : ""}`,
    r.format ? `Format: ${r.format}` : "",
    `\nHOOK ${r.hook.seconds}\n"${r.hook.text}"\nType: ${r.hook.type}\nWhy it works: ${r.hook.why}`,
    r.structure.length ? `\nSTRUCTURE\n${r.structure.map((s) => `[${s.time}] ${s.section}: ${s.purpose}`).join("\n")}` : "",
    `\nTone: ${r.tone}\nStyle: ${r.style}\nPacing: ${r.pacing}`,
    r.keywords.length ? `\nKEYWORDS\n${r.keywords.map((k) => `${k.word} × ${k.count}`).join("\n")}` : "",
    list("CALLS TO ACTION", r.ctas),
    list("TECHNIQUES", r.techniques),
    list("WORTH REUSING (in your own words)", r.copyThis),
    list("WEAK SPOTS", r.avoid),
  ]
    .filter(Boolean)
    .join("\n");
}
