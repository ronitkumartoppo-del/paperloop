/**
 * The owner's rule book (docs/rulebook.md), in the short form that is fed to AI writers and asset collectors.
 * Keep this in step with docs/rulebook.md. Tested in rulebook.test.ts.
 */

export type ChannelId = "none" | "blackout" | "crazylegal";

export type Channel = {
  id: ChannelId;
  name: string;
  what: string;
  narration: string;
  /** How much of the anti-hero voice: when the jokes come. */
  humour: string;
  music: string;
  look: string;
  sources: string;
  disclaimer: string;
};

export const CHANNELS: Channel[] = [
  {
    id: "none",
    name: "No channel (general)",
    what: "General content",
    narration: "Clear, friendly, story-led",
    humour: "Situational only, where it fits",
    music: "Match the mood of each beat",
    look: "The platform's own style",
    sources: "Official sources first",
    disclaimer: "",
  },
  {
    id: "blackout",
    name: "BLACKOUT GDP",
    what: "Finance and economics investigations (long videos 15-18 min, Shorts cut from them)",
    narration: "Cynical, intelligent, deadpan anti-hero narrator",
    humour: "Planned dark-humour tone breaks, about one every 60-90 seconds as a guide, never forced",
    music: "Cinematic suspense, dark ambient, low drones, soft pulses, subtle hits on reveals. Nothing upbeat or comedic.",
    look: "Black #000000, #1a1a1a, red #cc0000 for loss or danger, white, green for money; Bebas Neue + Inter",
    sources: "Court records, SEC / DOJ / FTC, official reports, company filings, Federal Reserve data",
    disclaimer: "Educational only, not financial advice (in the description, not the narration)",
  },
  {
    id: "crazylegal",
    name: "CRAZYLEGAL4FUN",
    what: "Light, viral legal edutainment (mostly Shorts, 1-2 long compilations a month)",
    narration: "Upbeat, fast, playful anti-hero narrator",
    humour: "Comedy is the default, with serious beats for real consequences (jail, big fines)",
    music: "Quirky, bright; comedy sound effects are normal",
    look: "Bright, yellow-led",
    sources: "Statute text, government and legal sources. Many viral 'laws' are myths: verify every one.",
    disclaimer: "Not legal advice (in the description)",
  },
];

export const channelById = (id: unknown): Channel => CHANNELS.find((c) => c.id === id) ?? CHANNELS[0];
export const isChannel = (v: unknown): v is ChannelId => CHANNELS.some((c) => c.id === v);

const TRUTH = [
  "TRUTH: A boring true script beats an exciting false one. No source, no claim.",
  "Never invent numbers, quotes, studies, names, dates or links. Never cite a page you did not open.",
  "A number that can't be proven exactly is said as approximate ('around $2,600') with a small on-screen side note saying what it is. Never name a source that wasn't found.",
  "Say 'alleged' unless there is a conviction or official finding. Describe actions and incentives, not secret motives. Give the date a number describes; median is not average.",
  "Include the strongest counter-evidence fairly.",
];

const STORY = [
  "STORY CRAFT (think like the best film and TV storytellers; use their mechanics, never their words):",
  "- Stakes: someone wants something, something stops them, and the viewer must care what is lost.",
  "- Beats join with 'but' or 'therefore', never 'and then'. Every section ends somewhere different from where it began.",
  "- Suspense over surprise: show the danger (the hidden fee, the trap) before the people in the story see it.",
  "- Anything planted early pays off later. Every loop is closed except one final loop that points to the next video.",
  "- Show the slow slide: ordinary people or companies drifting into something awful one 'reasonable' step at a time.",
  "- Withhold and reveal: give one question the viewer can't stop thinking about; reveal pieces in the order that keeps them leaning in.",
  "- Cold open on the most gripping moment, then show how we got there.",
  "- Hook in the first 20 seconds: one specific, checkable, surprising fact or contradiction. No greeting, no channel name, no clichés. Confirm the title's promise by 0:10, open a loop by 0:18.",
  "- The loop through the video: FACT -> IMPACT on ordinary people -> ESCALATION -> TONE BREAK -> SNAP BACK.",
  "- Real case first, then one clearly labelled made-up example ('We'll call him Dan. He's made up. The numbers aren't.').",
  "- Myth -> evidence -> verdict. Ending: no recap; one reframing line, one open question, then the CTA.",
  "- A new fact, twist or question at least every 350 words; a micro-hook every 40-50 words; re-hook at every section break.",
  "- Grade-6 words, short spoken sentences, one idea each. Every line must earn its place. No staged rhythm ('No fluff. No filler.').",
];

const PERSONA = [
  "NARRATOR PERSONA: a fourth-wall-breaking, self-aware, sarcastic anti-hero (the style of Deadpool; never use that character's name, catchphrases or lines).",
  "- Talks straight to the viewer, knows it's a video, comments on its own story. Situational jokes delivered dead straight.",
  "- Lines are hitters: short, specific, visual, quotable after the video ends. Example: 'Meet Dan. Dan is heading towards obesity, his bank balance is doing a disappearing act, abracadabra, and Dan? Dan is thrilled. Dan has decided it's the government's fault.'",
  "- Punch at choices, greed, hypocrisy and absurd systems. Never at victims, real private people, bodies, race, religion, gender or disability for their own sake.",
  "- Never joke inside important evidence or legal facts; joke, then snap back. Never force a joke. A joke never changes a fact.",
  "- Persuade honestly: curiosity, stakes, loss, surprise. No fake urgency, no 'they don't want you to know'.",
];

const SENSES = [
  "VISUALS: evidence, not filler. Show proof (announcements, price pages, court papers, official charts, real video of the actual person or company). No random stock clips to fill a line. A screenshot, highlight, chart, prop or text card is enough.",
  "MOTION: smooth eased moves (never straight-line); group layers and move one camera over them. Stills come alive with 3-4 depth layers and blur-to-sharp openings. Evidence: cut text out of document screenshots, sweep a highlight over the key line, thin brackets around it. Numbers count up, graphs draw, timelines scrub, maps draw routes. One big hero word, words land on the spoken word (3-5 max), captions pop 90-105-100%. Text inside safe margins.",
  "CUTS: every cut has a reason (match cut, movement carry, sound drop then hard cut); no preset transition spam; do less. Narrator on transitions, visuals on explanations; line, moment, line, moment; 0.5-1.5 s rest where an idea ends; tension then release; re-hook mid-video with an escalation.",
  "SOUND: must match the mood of each beat (never cartoon sounds in a tense moment). Voice on top; music changes per chapter, never mid-sentence; few sound effects, synced to visuals; 0.5-1 s of silence before a big reveal.",
  "SOUND LAYERS: story first, ambience next, music last. Voice, music, ambience, effects, silence. Effects in passes: whooshes (peak on the fastest point of the move, about 5 dB down), texture, risers; big sounds stack low+mid+high; repeated sounds vary pitch slightly. Risers and pads in the music's key (pads -20 to -15 dB); reversed riser into a reveal; songs end clean or on a reverb tail. J/L cuts between scenes; sound pans with movement; music ducks under the voice; about -14 LUFS, peaks under -1 dB.",
  "VOICE: mic about 10 cm, 45 degrees off-axis, peaks -12 to -10 dB, room hum under -60 dB. Clean in order: edit, hum removal, gentle gate, light isolation; then cut mud, compress, de-ess; hide edits under breaths and consonants. Check on phone speaker, headphones and mono.",
  "Learn from the creators in the rule book's study list; never copy their edits, templates, presets, footage or sounds.",
];

/** Rules for anyone writing scripts or posts for a channel. */
export function writerRules(id: ChannelId): string {
  const c = channelById(id);
  const card =
    c.id === "none"
      ? []
      : [
          `CHANNEL: ${c.name}. ${c.what}.`,
          `Narration: ${c.narration}. Humour: ${c.humour}.`,
          `Music mood: ${c.music}`,
          `Main sources: ${c.sources}.`,
          c.disclaimer ? `Disclaimer: ${c.disclaimer}.` : "",
        ];
  return ["OWNER'S RULE BOOK (must follow):", ...card, ...TRUTH, ...STORY, ...PERSONA, ...SENSES].filter(Boolean).join("\n");
}

/** Rules for an AI collecting or making assets (pictures, clips, music, evidence). */
export function assetRules(id: ChannelId, video = "BGDP-001"): string {
  const c = channelById(id);
  const folder = c.id === "none" ? `Paperloop/<channel>/${video}` : `Paperloop/YouTube/${c.name}/${video}`;
  return [
    "OWNER'S RULE BOOK FOR ASSETS (must follow):",
    `- Save everything on the laptop in ${folder}/ with sub-folders evidence, props, frames, cutouts, thumbnail, data, music, voice. Same layout as Drive. Do NOT upload assets to Google Drive; Drive gets trackers only.`,
    "- Never delete or overwrite. A new version is a new file name.",
    "- Evidence only: proof of each claim (announcements, price pages, court papers, official charts, real video of the actual person or company). No filler stock clips. A missing stock clip is not a gap; missing proof is.",
    "- Label every asset SAFE / VERIFY / RISKY with its source link and licence. No unlicensed music, news footage or film clips.",
    c.id === "none" ? "" : `- Look: ${c.look}. Music: ${c.music}`,
    "- Report back only: what you saved (with paths), what you couldn't find, and why.",
  ]
    .filter(Boolean)
    .join("\n");
}

const SCRIPTS = new Set(["ytScript", "shortScript", "adScript", "youtube", "blog", "carousel", "thread", "reddit", "pinterest"]);

/** Lines added to a writing job. Off when no channel is picked and no script is wanted. */
export function rulebookLines(id: ChannelId | undefined, outputs: string[]): string[] {
  const wantsScript = outputs.some((o) => o === "ytScript" || o === "shortScript" || o === "adScript");
  if ((!id || id === "none") && !wantsScript) return [];
  if (!outputs.some((o) => SCRIPTS.has(o))) return [];
  return [writerRules(id ?? "none")];
}
