// Task loop on the laptop: lead member → its AI app → Critic checks on a different app → feedback back to the same app.
// Max 3 rounds; if it failed twice, round 3 goes to another app. Every round lands in the table chat as it happens.
import { randomUUID } from "node:crypto";
import { askApp } from "../ai-apps/run.server";
import type { AppId } from "../ai-apps/apps";
import type { Auth } from "../carousel/engines";
import { APP_LABEL, appFor, chooseTeamApp, cleanReply, countUse, dayOf, jsonFrom, member, pickSpeakers, table, usedToday, type ChatMsg, type MemberId, type TableId } from "./team";
import { MAX_ROUNDS, checkLine, checkPrompt, checkerApp, endLine, parseCheck, workPrompt, workerApp, type Attempt } from "./loop";
import { askMember, installedApps, readNotebook, readTeam, updateTeam } from "./team.server";

export function leadFor(job: string, tableId: TableId): MemberId {
  return pickSpeakers(job, tableId).find((x) => x !== "critic") ?? table(tableId).leads.find((x) => x !== "critic") ?? "writer";
}

export async function runTask(tableId: TableId, job: string, o: { keep: (m: ChatMsg) => Promise<void>; auth?: Auth | null }): Promise<Attempt[]> {
  const installed = await installedApps();
  const lead = leadFor(job, tableId);
  const say = (who: ChatMsg["who"], text: string, app?: string) => o.keep({ id: randomUUID(), at: Date.now(), who, text, ...(app ? { app } : {}) });
  const skill = await import("./improve.server").then((m) => m.readSkill(lead)).then((s) => s.text).catch(() => "");
  const notebook = await readNotebook(lead).catch(() => "");
  const cfg = await readTeam();
  const day = dayOf(Date.now());
  const own = chooseTeamApp(cfg, lead, installed, day)?.app;
  await say("system", `Task loop started. ${member(lead).name} does it, the Critic checks it on a different AI, up to ${MAX_ROUNDS} rounds.`);
  const done: Attempt[] = [];
  let fails = 0;
  for (let round = 1; round <= MAX_ROUNDS; round++) {
    const prompt = workPrompt(lead, job, skill, notebook, done);
    // Work: the member's app (stand-in if needed); keys only when no app is installed.
    let output = "";
    let by = "";
    let worker: AppId | null = null;
    if (own) {
      worker = workerApp(own, round, fails, installed.filter((a) => usedToday(cfg, a, day) < cfg.limit || a === own));
      await updateTeam((c) => countUse(c, worker!, day));
      const r = await askApp(worker, prompt, { label: `${member(lead).name} task r${round}` });
      if (r.ok) {
        output = r.text;
        by = `${APP_LABEL[worker]}${worker !== appFor(cfg, lead) ? " (stand-in)" : ""}`;
      } else {
        await say("system", `${member(lead).name} couldn't finish round ${round}: ${r.error}`);
        break;
      }
    } else {
      const r = await askMember(lead, prompt, { auth: o.auth, installed, label: `task r${round}` });
      if (!r.ok) {
        await say("system", `${member(lead).name} couldn't do the task: ${r.error}`);
        break;
      }
      output = r.text;
      by = r.by;
    }
    output = cleanReply(output, lead) || "(no answer)";
    await say(lead, `Round ${round}:\n${output}`, by);

    // Check: Critic on a different app than the worker.
    let check = parseCheck(null);
    let checkBy = "";
    if (worker) {
      const c = checkerApp(worker, appFor(cfg, "critic"), installed);
      await updateTeam((x) => countUse(x, c, day));
      const r = await askApp(c, checkPrompt(lead, job, output, round), { label: `critic check r${round}` });
      if (r.ok) check = parseCheck(jsonFrom(r.text));
      checkBy = `${APP_LABEL[c]}${c === worker ? " (same app: only one installed)" : ""}`;
      if (!r.ok) check = { ...check, problems: [`The check failed: ${r.error.slice(0, 160)}`] };
    } else {
      const r = await askMember("critic", checkPrompt(lead, job, output, round), { auth: o.auth, installed, label: `check r${round}` });
      if (r.ok) check = parseCheck(jsonFrom(r.text));
      checkBy = r.ok ? r.by : "";
    }
    const a: Attempt = { round, output, by, pass: check.pass, score: check.score, problems: check.problems, feedback: check.feedback };
    done.push(a);
    await say("critic", checkLine(a), checkBy || undefined);
    if (a.pass) break;
    fails++;
  }
  await say("system", endLine(done));
  return done;
}
