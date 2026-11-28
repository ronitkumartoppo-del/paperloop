import { formatLabel, type FormatId, type Project } from "@/lib/carousel/types";

export type DeskNote = { title: string; body: string };

export function loggedProjects(projects: Project[]): Project[] {
  return projects.filter((p) => p.metrics && p.metrics.reach > 0);
}

export function deskNotes(projects: Project[]): DeskNote[] {
  const rows = loggedProjects(projects);
  if (rows.length === 0) {
    return [
      {
        title: "Nothing to learn yet",
        body: "Post a carousel, then log reach and saves the next day. Three logged posts and the notes start meaning something.",
      },
    ];
  }

  const byFormat = new Map<FormatId, { saves: number; reach: number; shares: number; comments: number; n: number }>();
  for (const p of rows) {
    const m = p.metrics!;
    const cur = byFormat.get(p.brief.format) ?? { saves: 0, reach: 0, shares: 0, comments: 0, n: 0 };
    cur.saves += m.saves;
    cur.reach += m.reach;
    cur.shares += m.shares;
    cur.comments += m.comments;
    cur.n += 1;
    byFormat.set(p.brief.format, cur);
  }

  let best: FormatId | null = null;
  let bestRate = -1;
  for (const [format, cur] of byFormat) {
    const rate = cur.reach > 0 ? cur.saves / cur.reach : 0;
    if (rate > bestRate) {
      bestRate = rate;
      best = format;
    }
  }

  const notes: DeskNote[] = [];
  if (best) {
    notes.push({
      title: `${formatLabel(best)} is the one people keep`,
      body: `Save rate about ${Math.round(bestRate * 100)}% across ${byFormat.get(best)!.n} logged post${byFormat.get(best)!.n === 1 ? "" : "s"}. Make the next one in that shape unless you are testing on purpose.`,
    });
  }

  const totals = rows.reduce(
    (acc, p) => {
      const m = p.metrics!;
      acc.reach += m.reach;
      acc.saves += m.saves;
      acc.shares += m.shares;
      acc.comments += m.comments;
      return acc;
    },
    { reach: 0, saves: 0, shares: 0, comments: 0 },
  );

  if (totals.shares > totals.saves && totals.shares > 0) {
    notes.push({
      title: "These get forwarded more than saved",
      body: "Lead with the surprising line in the first five words. Definitions can wait until slide two.",
    });
  } else if (totals.reach > 0 && totals.saves / totals.reach >= 0.03) {
    notes.push({
      title: "People are bookmarking",
      body: "Keep numbered steps and a last slide that says what to do. That is the save.",
    });
  }

  if (totals.comments >= rows.length * 2) {
    notes.push({
      title: "Comments are doing the distribution",
      body: "Keep a one-word keyword on the last slide. Reply yourself, or paste the DM script into a saved reply.",
    });
  }

  const weak = [...rows].sort((a, b) => {
    const ar = a.metrics!.reach > 0 ? a.metrics!.saves / a.metrics!.reach : 0;
    const br = b.metrics!.reach > 0 ? b.metrics!.saves / b.metrics!.reach : 0;
    return ar - br;
  })[0];
  if (weak && rows.length >= 2) {
    notes.push({
      title: "Do not rerun this angle",
      body: `“${weak.brief.topic}” had the weakest save rate. Change the promise, not just the font.`,
    });
  }

  return notes.slice(0, 4);
}

export function nextFormat(projects: Project[]): FormatId | null {
  const rows = loggedProjects(projects);
  const score = new Map<FormatId, number>();
  for (const p of rows) {
    const m = p.metrics!;
    const rate = m.reach > 0 ? m.saves / m.reach : 0;
    score.set(p.brief.format, (score.get(p.brief.format) ?? 0) + rate);
  }
  let best: FormatId | null = null;
  let n = -1;
  for (const [k, v] of score) {
    if (v > n) {
      n = v;
      best = k;
    }
  }
  return best;
}
