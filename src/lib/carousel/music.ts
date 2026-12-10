/**
 * Background music credits for YouTube descriptions (NCS = NoCopyrightSounds, ncs.io).
 * NCS asks for a credit in the description of every video that uses a track.
 * Always check the song's own page on ncs.io: its credit text wins over this one.
 */

export type MusicTrack = { title: string; artist: string; link: string };

const clip = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "");

/** Only http(s) links; anything else becomes empty. */
export function cleanLink(v: unknown): string {
  const s = clip(v, 300);
  if (!s) return "";
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : "";
  } catch {
    return "";
  }
}

export function cleanTrack(raw: unknown): MusicTrack | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const t = { title: clip(r.title, 120), artist: clip(r.artist, 120), link: cleanLink(r.link) };
  return t.title && t.artist ? t : null;
}

export function cleanTracks(raw: unknown): MusicTrack[] {
  return Array.isArray(raw) ? raw.map(cleanTrack).filter((t): t is MusicTrack => t !== null).slice(0, 10) : [];
}

export const isNcs = (t: MusicTrack) => /(^|\.)ncs\.io$/i.test(safeHost(t.link));

function safeHost(link: string): string {
  try {
    return new URL(link).hostname;
  } catch {
    return "";
  }
}

/** NCS's usual credit block for one track. */
export function ncsCredit(t: MusicTrack): string {
  const lines = [`Track: ${t.artist} - ${t.title} [NCS Release]`, "Music provided by NoCopyrightSounds."];
  if (t.link) lines.push(`Free Download / Stream: ${t.link}`);
  return lines.join("\n");
}

/** Credit for any track: NCS wording for NCS links, a plain line otherwise. */
export function creditFor(t: MusicTrack): string {
  return isNcs(t) || !t.link ? ncsCredit(t) : `Music: ${t.artist} - ${t.title}\n${t.link}`;
}

export const MUSIC_HEADING = "🎵 Music";

/** Add the credit block at the end of a description. Tracks already credited are not added twice. */
export function withMusicCredit(description: string, tracks: MusicTrack[]): string {
  const base = description.trimEnd();
  const missing = tracks.filter((t) => !base.toLowerCase().includes(`${t.artist} - ${t.title}`.toLowerCase()));
  if (!missing.length) return description;
  const block = missing.map(creditFor).join("\n\n");
  const head = base.includes(MUSIC_HEADING) ? "" : `${MUSIC_HEADING}\n`;
  return `${base}${base ? "\n\n" : ""}${head}${block}`.slice(0, 5000);
}
