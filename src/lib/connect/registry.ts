// Every platform Paperloop knows about. Adding a platform = adding a row here (and a connector if it can post).

export type ConnectionStatus = "ready" | "later" | "write-only" | "needs-approval" | "paid";

export type Field = { key: string; label: string; secret: boolean; placeholder: string };

export type PlatformInfo = {
  id: string;
  name: string;
  status: ConnectionStatus;
  canPost: boolean;
  analytics: string;
  /** One-line plain-English summary of what connecting gives you. */
  blurb: string;
  /** Steps the owner follows to get the values for `fields`. */
  setup: string[];
  fields: Field[];
};

export const PLATFORMS: PlatformInfo[] = [
  {
    id: "telegram",
    name: "Telegram channel",
    status: "ready",
    canPost: true,
    analytics: "Views per post (later)",
    blurb: "Post straight to your Telegram channel.",
    setup: [
      "In Telegram, open @BotFather and send /newbot. Copy the token it gives you.",
      "Add your new bot to your channel as an admin (allow it to post).",
      "Channel ID: your channel's @name (public channel) or its number starting with -100 (private).",
    ],
    fields: [
      { key: "token", label: "Bot token", secret: true, placeholder: "123456:ABC-DEF…" },
      { key: "chat", label: "Channel", secret: false, placeholder: "@mychannel or -100…" },
    ],
  },
  {
    id: "bluesky",
    name: "Bluesky",
    status: "ready",
    canPost: true,
    analytics: "Likes and reposts (later)",
    blurb: "Post to Bluesky. Long posts become a thread automatically.",
    setup: [
      "In Bluesky: Settings → Privacy and security → App passwords → Add. Never use your real password here.",
      "Your handle is your username, like name.bsky.social.",
    ],
    fields: [
      { key: "handle", label: "Handle", secret: false, placeholder: "name.bsky.social" },
      { key: "password", label: "App password", secret: true, placeholder: "xxxx-xxxx-xxxx-xxxx" },
    ],
  },
  {
    id: "discord",
    name: "Discord channel",
    status: "ready",
    canPost: true,
    analytics: "None",
    blurb: "Post to a channel in your Discord server (good for deals or community).",
    setup: [
      "In Discord: Server settings → Integrations → Webhooks → New webhook. Pick the channel.",
      "Press 'Copy webhook URL' and paste it here.",
    ],
    fields: [{ key: "webhook", label: "Webhook URL", secret: true, placeholder: "https://discord.com/api/webhooks/…" }],
  },
  {
    id: "youtube",
    name: "YouTube",
    status: "later",
    canPost: false,
    analytics: "Views, watch time, subscribers",
    blurb: "Analytics from YouTube Studio. Free, one Google login. Next on the list.",
    setup: ["Coming next: a Google login button. No setup needed yet."],
    fields: [],
  },
  {
    id: "google",
    name: "Blog (Google Analytics + Search Console)",
    status: "later",
    canPost: false,
    analytics: "Visits, search ranking, top pages",
    blurb: "Shares the YouTube Google login.",
    setup: ["Coming with the YouTube connection."],
    fields: [],
  },
  {
    id: "instagram",
    name: "Instagram",
    status: "later",
    canPost: true,
    analytics: "Reach, saves, shares",
    blurb: "Posting and analytics through Meta. Facebook Page and Threads come with it.",
    setup: [
      "Switch Instagram to a Creator or Business account (free, in Instagram settings).",
      "Link it to a Facebook Page.",
      "Then Paperloop needs a small Meta developer app; we'll set it up together on the laptop.",
    ],
    fields: [],
  },
  {
    id: "facebook",
    name: "Facebook Page",
    status: "later",
    canPost: true,
    analytics: "Reach, engagement",
    blurb: "Comes with the Instagram (Meta) connection.",
    setup: ["Set up together with Instagram."],
    fields: [],
  },
  {
    id: "threads",
    name: "Threads",
    status: "later",
    canPost: true,
    analytics: "Views, likes, replies",
    blurb: "Comes with the Instagram (Meta) connection.",
    setup: ["Set up together with Instagram."],
    fields: [],
  },
  {
    id: "tumblr",
    name: "Tumblr",
    status: "later",
    canPost: true,
    analytics: "Notes (likes + reblogs)",
    blurb: "Official Tumblr API. One post at a time, only when you tap Post (Tumblr bans mass automated posting).",
    setup: ["Later, on the laptop: register a Tumblr app (tumblr.com/oauth/apps), then sign in once."],
    fields: [],
  },
  {
    id: "pinterest",
    name: "Pinterest",
    status: "needs-approval",
    canPost: true,
    analytics: "Impressions, saves, clicks",
    blurb: "Needs Pinterest to approve an app. Parked for now.",
    setup: ["Parked. Later: try trial access, or import the analytics export file."],
    fields: [],
  },
  {
    id: "tiktok",
    name: "TikTok",
    status: "needs-approval",
    canPost: true,
    analytics: "Views, likes",
    blurb: "Needs TikTok to approve an app.",
    setup: ["Parked."],
    fields: [],
  },
  {
    id: "x",
    name: "X (Twitter)",
    status: "paid",
    canPost: true,
    analytics: "Paid plan only",
    blurb: "Analytics need a paid plan (about $200 a month). Paperloop writes threads; you paste them.",
    setup: ["Parked."],
    fields: [],
  },
  {
    id: "reddit",
    name: "Reddit",
    status: "later",
    canPost: true,
    analytics: "Upvotes and comments only",
    blurb: "Free for personal use. Post by hand at first: subreddits are strict about automated posts.",
    setup: ["Later."],
    fields: [],
  },
  {
    id: "whatsapp",
    name: "WhatsApp",
    status: "write-only",
    canPost: false,
    analytics: "None",
    blurb: "No API for personal accounts or channels. Paperloop writes the message; you paste it.",
    setup: [],
    fields: [],
  },
  {
    id: "snapchat",
    name: "Snapchat",
    status: "write-only",
    canPost: false,
    analytics: "None",
    blurb: "No API for creators. Paperloop writes it; you paste it.",
    setup: [],
    fields: [],
  },
];

export function platformInfo(id: string): PlatformInfo | undefined {
  return PLATFORMS.find((p) => p.id === id);
}

/** Split long text into pieces a platform accepts, breaking at paragraphs, then sentences, then words. */
export function chunkText(text: string, max: number): string[] {
  const clean = text.replace(/\r/g, "").trim();
  if (!clean) return [];
  if ([...clean].length <= max) return [clean];
  const out: string[] = [];
  let cur = "";
  const len = (s: string) => [...s].length;
  const pieces = clean.split(/(?<=\n\n)|(?<=[.!?])\s+|\s+/);
  for (const raw of pieces) {
    let piece = raw;
    while (len(piece) > max) {
      if (cur) {
        out.push(cur.trim());
        cur = "";
      }
      out.push([...piece].slice(0, max).join(""));
      piece = [...piece].slice(max).join("");
    }
    const joiner = cur && !cur.endsWith("\n") ? " " : "";
    if (len(cur + joiner + piece) > max) {
      out.push(cur.trim());
      cur = piece;
    } else cur = cur + joiner + piece;
  }
  if (cur.trim()) out.push(cur.trim());
  return out.filter(Boolean);
}
