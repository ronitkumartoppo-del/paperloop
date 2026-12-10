import { isChannel, writerRules } from "@/lib/carousel/rulebook";
import { createServerFn } from "@tanstack/react-start";
import { extractJson } from "./gemini.functions.ts";
import { generate, parseAuth, scrubKeys, type Auth, type EngineId, type Role } from "./engines.ts";
import { APPS, chooseApp, cleanRoutes, type AppId, type AppJob } from "../ai-apps/apps.ts";

// One server helper for every workspace tool: a named prompt + the JSON shape it must return.
type Spec = { role: Role; system: string; ask: (i: Record<string, string>) => string; shape: unknown };

const HONEST = "Never invent statistics, prices you can't know, sales numbers, reviews or quotes. Mark guesses as guesses.";

const SPECS: Record<string, Spec> = {
  ytTitles: {
    role: "write",
    system: `You write YouTube titles that get clicks honestly (no bait-and-switch). ${HONEST}`,
    ask: (i) => `Topic: ${i.topic}\nMain keyword: ${i.keyword}\nWrite 10 different titles, 40-70 characters, keyword near the start, mix of angles (number list, mistake, comparison, question, result).`,
    shape: { titles: ["title"] },
  },
  ytThumbText: {
    role: "write",
    system: `You write thumbnail text: 2-4 words, huge, emotional or curious, never repeating the title. ${HONEST}`,
    ask: (i) => `Video title: ${i.title}\nGive 6 thumbnail text options.`,
    shape: { options: ["2-4 words"] },
  },
  pinBoards: {
    role: "write",
    system: `You plan Pinterest boards that rank in Pinterest search. ${HONEST}`,
    ask: (i) => `Niche: ${i.niche}\nKeywords: ${i.keywords}\nSuggest 8 boards: keyword-rich name (under 50 chars) and a 1-2 sentence description using search phrases naturally.`,
    shape: { boards: [{ name: "", description: "" }] },
  },
  productIdeas: {
    role: "write",
    system: `You suggest digital products a faceless creator can make alone (printables, templates, guides, prompt packs, spreadsheets, mini-courses). ${HONEST}`,
    ask: (i) => `Niche: ${i.niche}\nAudience: ${i.audience || "general"}\nKnown keywords / popular posts: ${i.keywords || "none"}\nSuggest 8 product ideas.`,
    shape: { ideas: [{ name: "", type: "printable | template | ebook | prompt pack | spreadsheet | mini-course", why: "the need it meets", price: "suggested price range, a guess" }] },
  },
  productResearch: {
    role: "understand",
    system: `You help research a digital product idea from general knowledge. You have NO live marketplace data: label everything as an estimate to check. ${HONEST}`,
    ask: (i) => `Product: ${i.name} (${i.type})\nList: what buyers likely search for, what similar products usually include, common buyer complaints about such products (the gap to fill), a sensible price range (estimate), and a sharper angle.`,
    shape: { searches: ["phrase"], usuallyIncludes: ["item"], complaints: ["complaint"], priceRange: "estimate", angle: "sharper angle" },
  },
  productOutline: {
    role: "longWrite",
    system: `You outline digital products clearly so they can be built in a weekend. ${HONEST}`,
    ask: (i) => `Product: ${i.name} (${i.type})\nAudience: ${i.audience || "general"}\nWrite a complete outline: sections/pages in order, what goes on each, and the bonus that makes it better than free alternatives.`,
    shape: { outline: "markdown outline with ## headings and - bullets" },
  },
  productListing: {
    role: "write",
    system: `You write marketplace listings (Gumroad, Etsy, Payhip) that are searchable and honest. ${HONEST}`,
    ask: (i) => `Product: ${i.name} (${i.type})\nOutline / contents: ${i.outline || "n/a"}\nWrite the listing.`,
    shape: { title: "under 140 chars, keyword first", description: "benefit-led, what's included, who it's for, format/delivery", bullets: ["what's included"], tags: ["13 search tags, under 20 chars each"] },
  },
  productTests: {
    role: "write",
    system: `You design cheap tests that check interest in a digital product before it's fully built. ${HONEST}`,
    ask: (i) => `Product: ${i.name} (${i.type})\nPrice idea: ${i.price || "unknown"}\nWrite: 3 fake-door posts (pins/posts that point to a waitlist), 2 price-test post variants, a message inviting 5 beta testers, and 5 feedback questions.`,
    shape: { fakeDoorPosts: ["post"], priceTests: ["post"], betaInvite: "message", feedbackQuestions: ["question"] },
  },
  kdpListing: {
    role: "write",
    system: `You write Amazon KDP book listings that follow KDP rules (no 'bestseller', no other authors' names, no price talk). ${HONEST}`,
    ask: (i) => `Book idea: ${i.topic}\nBook type: ${i.type}\nWrite the listing.`,
    shape: { title: "", subtitle: "keyword-rich, natural", description: "HTML-free plain text, 3 short paragraphs + bullet-style lines", phrases: ["search phrase buyers type on Amazon"], categories: ["suggested category paths"] },
  },
  merchListing: {
    role: "write",
    system: `You write print-on-demand t-shirt listings. Never use trademarks, celebrity names, brands or copyrighted characters. ${HONEST}`,
    ask: (i) => `Design idea: ${i.idea}\nWrite the listing and the exact text to print.`,
    shape: { designText: "short, readable", brand: "made-up brand name", title: "", bullet1: "", bullet2: "" },
  },
};

// Katran tools (competitor comments + video packages). Quotes must be real comments, never invented.
SPECS.commentRead = {
  role: "understand",
  system: `You read audience comments under a successful short video and find what people really need. Quote only comments that are in the list, word for word. Separate what comments SAY from your own conclusion. ${HONEST}`,
  ask: (i) => `Video: ${i.video}\nComments (one per line):\n${i.comments}\nFind repeated pain points, questions, praise, disagreements and personal stories, then suggest original video angles (not copies of this video).`,
  shape: {
    painPoints: [{ point: "the problem in plain words", quote: "one real comment, word for word", count: "how many comments say this" }],
    questions: ["real question people ask"],
    mood: "overall reaction in one sentence (based on the comments only)",
    angles: ["original video angle that answers what people asked"],
  },
};
SPECS.videoPackage = {
  role: "longWrite",
  system: `You plan original faceless short videos (under 60 seconds). Learn WHY the reference worked; never copy its script, wording or structure line by line. Hooks land in the first 2 seconds. Image prompts describe a picture with NO text, letters or logos. ${HONEST}`,
  ask: (i) =>
    `Topic: ${i.topic}\nPlatform: ${i.platform}\nTarget length: ${i.seconds} seconds (about ${Math.round(Number(i.seconds || 45) * 2.5)} spoken words, never more than 59 seconds)\nNiche: ${i.niche}\nAudience: ${i.audience}\nWhy this topic (research): ${i.why}\nPain points: ${i.pains}\nEditing style: ${i.template}\nWrite the full production plan. Script: spoken words only, short sentences, blank line between scenes.\n\n${writerRules(isChannel(i.channel) ? i.channel : "none")}`,
  shape: {
    hooks: ["three different opening lines"],
    finalHook: "the best of the three",
    angle: "emotional / curiosity / myth-busting / story / problem-solution",
    structure: "hook → … → payoff, in one line",
    script: "spoken script, blank line between scenes",
    cta: "",
    originality: "what makes this different from the reference videos",
    scenes: [{ narration: "words spoken in this scene", visual: "what is on screen", imagePrompt: "picture with no text", motion: "zoom/pan/cut idea" }],
    pronunciation: "names or words the voice might say wrong, with how to say them",
    music: "mood + tempo",
    sfx: "sound effects and where",
  },
};

export const TOOL_IDS = Object.keys(SPECS);

function clean(v: unknown, depth = 0): unknown {
  if (depth > 4) return null;
  if (typeof v === "string") return v.trim().slice(0, 4000);
  if (typeof v === "number" || typeof v === "boolean") return v;
  if (Array.isArray(v)) return v.slice(0, 20).map((x) => clean(x, depth + 1));
  if (v && typeof v === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v).slice(0, 20)) out[k.slice(0, 40)] = clean(x, depth + 1);
    return out;
  }
  return null;
}

type Fail = { ok: false; error: string };

type AppsRequest = { routes: Record<AppJob, AppId>; used: Record<string, number>; limit: number };

function parseApps(o: Record<string, unknown>): AppsRequest | null {
  if (!o.apps || typeof o.apps !== "object") return null;
  const a = o.apps as Record<string, unknown>;
  const used: Record<string, number> = {};
  const u = (a.used && typeof a.used === "object" ? a.used : {}) as Record<string, unknown>;
  for (const k of ["chatgpt", "grok", "gemini"]) used[k] = Math.max(0, Number(u[k]) || 0);
  return { routes: cleanRoutes(a.routes), used, limit: Math.max(1, Math.min(500, Number(a.limit) || 25)) };
}

export const runTool = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    if (!input || typeof input !== "object") throw new Error("Bad request");
    const o = input as Record<string, unknown>;
    const tool = typeof o.tool === "string" && o.tool in SPECS ? o.tool : "";
    if (!tool) throw new Error("Unknown tool.");
    const raw = (o.input && typeof o.input === "object" ? o.input : {}) as Record<string, unknown>;
    const fields: Record<string, string> = {};
    for (const [k, v] of Object.entries(raw).slice(0, 10)) if (typeof v === "string") fields[k.slice(0, 30)] = v.slice(0, 3000);
    const apps = parseApps(o);
    // With "use my AI apps" on, keys are optional.
    let auth: Auth | null = null;
    try {
      auth = parseAuth(o);
    } catch (e) {
      if (!apps) throw e;
    }
    return { auth, apps, tool, fields };
  })
  .handler(
    async ({ data }): Promise<{ ok: true; result: Record<string, string | string[] | Record<string, string>[]>; engine: EngineId | AppId; app?: AppId; note?: string } | Fail> => {
      const spec = SPECS[data.tool];
      const system = `${spec.system} Return only JSON.`;
      const user = `${spec.ask(data.fields)}\nJSON shape: ${JSON.stringify(spec.shape)}`;
      const read = (text: string) => {
        const result = clean(extractJson(text)) as Record<string, string | string[] | Record<string, string>[]>;
        if (!result || typeof result !== "object") throw new Error("The AI returned nothing usable. Try again.");
        return result;
      };
      let appNote = "";
      if (data.apps) {
        // Your subscriptions first (official command-line tools on this computer), keys as the backup.
        const { askApp, findBin } = await import("../ai-apps/run.server.ts");
        const available: AppId[] = [];
        for (const a of ["grok", "codex", "gemini"] as AppId[]) if (await findBin(a)) available.push(a);
        const app = chooseApp(spec.role, data.apps.routes, available, data.apps.used, data.apps.limit);
        if (app) {
          const r = await askApp(app, `${system}\n\n${user}`, { label: data.tool });
          if (r.ok) {
            try {
              return { ok: true, result: read(r.text), engine: app, app, note: `Made by ${APPS[app].name} on ${APPS[app].plan}.` };
            } catch (e) {
              appNote = `${APPS[app].name}: ${e instanceof Error ? e.message : "unreadable answer"}`;
            }
          } else appNote = r.error;
        } else appNote = available.length ? "All your AI apps are used up for today." : "None of your AI apps is installed on this computer (laptop step).";
        if (!data.auth) return { ok: false, error: appNote };
      }
      const auth = data.auth as Auth;
      try {
        const out = await generate(auth, { role: spec.role, system, user, json: true });
        const note = [appNote ? `${appNote} Used your ${out.engine} key instead.` : "", out.note ?? ""].filter(Boolean).join(" ") || undefined;
        return { ok: true, result: read(out.text), engine: out.engine, note };
      } catch (e) {
        return { ok: false, error: scrubKeys(e instanceof Error ? e.message : "The tool failed.", auth) };
      }
    },
  );
