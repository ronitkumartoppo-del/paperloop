import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, CircleAlert, Copy, Sparkles } from "lucide-react";
import { copyText, field, quietBtn } from "@/components/paperloop/ui";
import { APP_IDS, APP_JOBS, APPS, chooseApp, trendsPrompt, type AppId } from "@/lib/ai-apps/apps";
import { askAppFn, getAppStatus } from "@/lib/ai-apps/apps.functions";
import { parseResearchAnswer, todayUse } from "@/lib/files/handoff";
import { useDesk } from "@/lib/carousel/store";

type Status = { app: AppId; installed: boolean; path?: string; version?: string };

/** Your AI subscriptions as workers: Grok, ChatGPT (Codex), Gemini Pro through their official command-line tools, plus Antigravity job cards. */
export function AiAppsPanel() {
  const desk = useDesk();
  const check = useServerFn(getAppStatus);
  const ask = useServerFn(askAppFn);
  const [status, setStatus] = useState<Status[] | null>(null);
  const [where, setWhere] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<Record<string, string>>({});
  const [niche, setNiche] = useState(desk.brief.niche ?? "");
  const [trends, setTrends] = useState<{ trends: string[]; keywords: string[]; questions: string[]; by: string } | null>(null);
  const [trendErr, setTrendErr] = useState("");
  const [trendOk, setTrendOk] = useState("");
  const used = todayUse(desk.handoffUse);
  const installed = (status ?? []).filter((s) => s.installed).map((s) => s.app);

  async function refresh() {
    setBusy("check");
    const r = await check().catch(() => null);
    setBusy("");
    if (!r?.ok) return setWhere("Couldn't check. Is Paperloop running?");
    setStatus(r.apps);
    setWhere(r.folder);
  }

  async function test(app: AppId) {
    setBusy(app);
    const t = Date.now();
    const r = await ask({ data: { app, prompt: "Reply with exactly this sentence and nothing else: OK, Paperloop can reach me.", label: "test" } }).catch((e: unknown) => ({
      ok: false as const,
      app,
      error: e instanceof Error ? e.message : "Failed.",
    }));
    setBusy("");
    if (r.ok) desk.useHandoff(APPS[app].counter);
    setMsg((m) => ({ ...m, [app]: r.ok ? `Replied in ${Math.round((Date.now() - t) / 1000)}s: “${r.text.slice(0, 120)}”` : r.error }));
  }

  async function checkTrends() {
    const app = chooseApp("trends", desk.appRoutes, installed.length ? installed : APP_IDS, used, desk.handoffLimit);
    if (!app) return setTrendErr("All your AI apps are used up for today.");
    setBusy("trends");
    setTrendErr("");
    const r = await ask({ data: { app, prompt: trendsPrompt(niche || "my niche", []), label: "trends" } }).catch((e: unknown) => ({
      ok: false as const,
      app,
      error: e instanceof Error ? e.message : "Failed.",
    }));
    setBusy("");
    if (!r.ok) return setTrendErr(r.error);
    desk.useHandoff(APPS[app].counter);
    setTrends({ ...parseResearchAnswer(r.text), by: APPS[app].name });
  }

  return (
    <section className="sheet rounded-lg border border-ink/80 bg-surface p-5" aria-label="Your AI apps">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl italic leading-none">Your AI apps</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Your subscriptions do the work, no API keys: Paperloop asks Grok, ChatGPT and Gemini Pro through their official command-line tools on the laptop,
            reads the answer and carries on. Antigravity gets job cards in a folder.
          </p>
        </div>
        <button type="button" className={quietBtn} onClick={refresh} disabled={busy === "check"}>
          {busy === "check" ? "Checking…" : status ? "Check again" : "Check this computer"}
        </button>
      </div>

      <label className="mt-4 flex items-start gap-3 rounded-lg border border-line bg-bg p-3 text-sm">
        <input type="checkbox" className="mt-1 size-4" checked={desk.toolsVia === "apps"} onChange={(e) => desk.setToolsVia(e.target.checked ? "apps" : "keys")} />
        <span>
          <span className="font-semibold">Run AI tools on my apps first</span>
          <span className="block text-muted">
            Workspace tools, comment reading and video packages use your subscriptions (by the table below). If an app is missing, busy or used up, a key
            takes over when you have one.
          </span>
        </span>
      </label>

      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {APP_IDS.map((id) => {
          const a = APPS[id];
          const s = status?.find((x) => x.app === id);
          const count = used[a.counter];
          return (
            <article key={id} className="flex flex-col gap-2 rounded-lg border border-line bg-bg p-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold">{a.name}</p>
                <span className="font-mono text-[0.6875rem] tabular-nums text-muted">
                  {count}/{desk.handoffLimit} today
                </span>
              </div>
              <p className="text-[0.8125rem] text-muted">{a.good}</p>
              {s ? (
                s.installed ? (
                  <p className="flex items-center gap-1.5 text-[0.8125rem]">
                    <CheckCircle2 className="size-4 text-cobalt" /> Installed {s.version ? `· ${s.version}` : ""}
                  </p>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    <p className="flex items-center gap-1.5 text-[0.8125rem]">
                      <CircleAlert className="size-4 text-clay" /> Not installed on this computer
                    </p>
                    <InstallLine label="Windows (PowerShell)" cmd={a.install.windows} />
                    <InstallLine label="Mac / Linux" cmd={a.install.mac} />
                    <p className="text-[0.75rem] text-muted">{a.signIn}</p>
                    <a className="text-[0.75rem] underline" href={a.repo} target="_blank" rel="noreferrer">
                      Official repo (read before installing)
                    </a>
                  </div>
                )
              ) : (
                <p className="text-[0.75rem] text-muted">Press “Check this computer”.</p>
              )}
              <button type="button" className={`${quietBtn} min-h-9 self-start text-[0.6875rem]`} disabled={!s?.installed || Boolean(busy)} onClick={() => void test(id)}>
                {busy === id ? "Asking…" : "Test"}
              </button>
              {msg[id] ? <p className="break-words text-[0.75rem]">{msg[id]}</p> : null}
            </article>
          );
        })}
      </div>
      {where ? <p className="mt-2 break-all font-mono text-[0.6875rem] text-muted">Questions and answers are kept in {where}/AI apps/</p> : null}

      <div className="mt-5">
        <p className="label">Who does what</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {APP_JOBS.map((j) => (
            <label key={j.id} className="flex flex-col gap-1 rounded-lg border border-line bg-bg p-2 text-sm">
              <span className="font-semibold">{j.label}</span>
              <span className="text-[0.75rem] text-muted">{j.note}</span>
              <select className={`${field} py-2 text-sm`} value={desk.appRoutes[j.id]} onChange={(e) => desk.setAppRoute(j.id, e.target.value as AppId)}>
                {APP_IDS.map((a) => (
                  <option key={a} value={a}>
                    {APPS[a].name}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <p className="mt-2 text-[0.75rem] text-muted">
          If the chosen app is missing or has used its {desk.handoffLimit} for today, the one with the most room left takes the job.
        </p>
      </div>

      <div className="mt-5 rounded-lg border border-line bg-bg p-3 text-sm">
        <p className="font-semibold">Antigravity (Nano Banana Pro)</p>
        <p className="mt-1 text-muted">
          No command line, so image cards have an “Antigravity job” button: it leaves a job card in Paperloop/Jobs/Antigravity/. Open Antigravity in your
          Paperloop folder and say “Do every TODO job card in Jobs/Antigravity.” Paperloop picks the finished picture up from the done/ folder.
        </p>
      </div>

      <div className="mt-5 flex flex-col gap-2">
        <p className="label">Trends right now (asks your “Trends” app)</p>
        <div className="flex flex-wrap gap-2">
          <input className={`${field} max-w-sm py-2 text-sm`} value={niche} onChange={(e) => setNiche(e.target.value)} placeholder="Your niche, e.g. personal finance India" aria-label="Niche" />
          <button type="button" className={quietBtn} disabled={Boolean(busy) || !niche.trim()} onClick={() => void checkTrends()}>
            <Sparkles className="size-4" /> {busy === "trends" ? "Asking…" : "Check trends"}
          </button>
        </div>
        {trendErr ? <p className="text-[0.8125rem] text-clay">{trendErr}</p> : null}
        {trendOk ? <p className="text-[0.8125rem]">{trendOk}</p> : null}
        {trends ? (
          <div className="grid gap-3 rounded-lg border border-line bg-bg p-3 text-[0.8125rem] md:grid-cols-3">
            <List title={`Trends (from ${trends.by}; check the sources)`} items={trends.trends} />
            <List title="What people type" items={trends.keywords} />
            <div>
              <List title="Questions people post" items={trends.questions} />
              {trends.questions.length ? (
                <button
                  type="button"
                  className={`${quietBtn} mt-2 min-h-9 text-[0.6875rem]`}
                  onClick={() => {
                    for (const q of trends.questions.slice(0, 8)) desk.addIdea(`Answer: ${q}`);
                    setTrendOk(`${Math.min(8, trends.questions.length)} questions put on the table as ideas.`);
                  }}
                >
                  → On the table
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}

function InstallLine({ label, cmd }: { label: string; cmd: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="flex items-center gap-2">
      <code className="min-w-0 flex-1 truncate rounded bg-surface px-2 py-1 font-mono text-[0.6875rem]" title={`${label}: ${cmd}`}>
        {cmd}
      </code>
      <button type="button" className="shrink-0 text-muted hover:text-ink" aria-label={`Copy ${label} command`} onClick={async () => setDone(await copyText(cmd))}>
        {done ? <CheckCircle2 className="size-4" /> : <Copy className="size-4" />}
      </button>
    </div>
  );
}

function List({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <p className="label">{title}</p>
      {items.length ? (
        <ul className="mt-1 list-disc pl-5">
          {items.slice(0, 15).map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-muted">Nothing found.</p>
      )}
    </div>
  );
}
