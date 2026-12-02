import { createServerFn } from "@tanstack/react-start";
import { extractJson } from "./gemini.functions.ts";
import { generate, parseAuth, scrubKeys, type Auth, type EngineId } from "./engines.ts";
import {
  EMPTY_NOTES,
  criticPrompt,
  mergeNotes,
  parseCritic,
  parseTeam,
  teamPrompt,
  type ChatMsg,
  type MemberId,
  type Notes,
  type ProductInfo,
  type Sample,
} from "./meeting.ts";

type In = { auth: Auth; product: ProductInfo; chat: ChatMsg[]; notes: Notes; go: boolean; board: string | null };

function cleanChat(x: unknown): ChatMsg[] {
  if (!Array.isArray(x)) return [];
  return x.slice(-60).flatMap((m) => {
    if (!m || typeof m !== "object") return [];
    const o = m as Record<string, unknown>;
    const s = o.sample && typeof o.sample === "object" ? (o.sample as Record<string, unknown>) : null;
    return [
      {
        who: String(o.who ?? "owner") as ChatMsg["who"],
        text: String(o.text ?? "").slice(0, 2000),
        at: Number(o.at) || 0,
        ...(s ? { sample: { kind: String(s.kind) as Sample["kind"], title: String(s.title ?? "").slice(0, 120), content: String(s.content ?? "").slice(0, 6000) } } : {}),
      },
    ];
  });
}

const list = (x: unknown) => (Array.isArray(x) ? x.map(String).slice(0, 30) : []);

export const meetingTurn = createServerFn({ method: "POST" })
  .validator((input: unknown): In => {
    if (!input || typeof input !== "object") throw new Error("Bad request");
    const o = input as Record<string, unknown>;
    const p = (o.product && typeof o.product === "object" ? o.product : {}) as Record<string, unknown>;
    const n = (o.notes && typeof o.notes === "object" ? o.notes : {}) as Record<string, unknown>;
    const board = typeof o.board === "string" && o.board.length < 6_000_000 ? o.board : null;
    return {
      auth: parseAuth(o),
      product: {
        name: String(p.name ?? "").slice(0, 200),
        type: String(p.type ?? "").slice(0, 80),
        notes: String(p.notes ?? "").slice(-4000),
        outline: String(p.outline ?? "").slice(0, 4000),
      },
      chat: cleanChat(o.chat),
      notes: { decided: list(n.decided), open: list(n.open), instructions: list(n.instructions), todo: list(n.todo) },
      go: o.go === true,
      board,
    };
  })
  .handler(
    async ({
      data,
    }): Promise<
      | {
          ok: true;
          messages: { who: MemberId; text: string; sample?: Sample; check?: "pass" | "fix" | "fail" }[];
          notes: Notes;
          engines: EngineId[];
          note?: string;
        }
      | { ok: false; error: string }
    > => {
      const auth = data.auth;
      try {
        const image = data.board ? { mime: "image/png", data: data.board } : undefined;
        const tp = teamPrompt(data.product, data.chat, data.notes ?? EMPTY_NOTES, { go: data.go, hasBoard: Boolean(image) });
        const team = await generate(auth, { role: "write", system: tp.system, user: tp.user, json: true, image });
        const t = parseTeam(extractJson(team.text));
        if (!t.messages.length) throw new Error("The team said nothing usable. Try again.");
        const notes = mergeNotes(data.notes, t.notes);
        const messages: { who: MemberId; text: string; sample?: Sample; check?: "pass" | "fix" | "fail" }[] = t.messages.map((m) => ({ ...m }));
        const engines: EngineId[] = [team.engine];
        let note = team.note;

        if (t.sample) {
          // Builder posts the sample; Critic tests it straight away on the reading engine (sees the board).
          const bi = messages.map((m) => m.who).lastIndexOf("builder");
          if (bi >= 0) messages[bi].sample = t.sample;
          else messages.push({ who: "builder", text: "Quick sample:", sample: t.sample });
          if (t.sample.kind !== "handoff") {
            try {
              const cp = criticPrompt(data.product, t.sample, notes);
              const c = await generate(auth, { role: "understand", system: cp.system, user: cp.user, json: true, image });
              const v = parseCritic(extractJson(c.text));
              engines.push(c.engine);
              note = note ?? c.note;
              const fixed = v.verdict === "fix" && v.fixed ? { ...t.sample, title: `${t.sample.title} (fixed)`, content: v.fixed } : undefined;
              messages.push({ who: "critic", text: v.text, check: v.verdict, ...(fixed ? { sample: fixed } : {}) });
            } catch {
              messages.push({ who: "critic", text: "Couldn't test this sample right now; will check next round.", check: "fix" });
            }
          }
        }
        return { ok: true, messages, notes, engines, note };
      } catch (e) {
        return { ok: false, error: scrubKeys(e instanceof Error ? e.message : "The meeting stalled.", auth) };
      }
    },
  );
