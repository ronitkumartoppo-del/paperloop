import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Copy, Lock, RefreshCw } from "lucide-react";
import { lanLinkFn } from "@/lib/connect/connect.functions";
import { quietBtn } from "./ui";

/** Paperloop opens only on this laptop, and on devices that opened this secret link once. */
export function LanCard() {
  const get = useServerFn(lanLinkFn);
  const [links, setLinks] = useState<string[] | null>(null);
  const [note, setNote] = useState("");

  async function load(renew = false) {
    if (renew && !window.confirm("Make a new link? Every phone or device you let in before will be locked out until it opens the new link.")) return;
    const r = await get({ data: { renew } }).catch(() => null);
    if (!r?.ok) return setNote("Couldn't read the link. Is Paperloop running on this laptop?");
    setLinks(r.links);
    setNote(renew ? "New link made. Old devices are locked out." : "");
  }

  return (
    <section className="sheet flex flex-col gap-3 rounded-lg border border-ink/80 bg-surface p-5" aria-label="Phone in the browser">
      <h2 className="flex items-center gap-2 text-base font-bold">
        <Lock className="size-4" aria-hidden /> Phone in the browser (same Wi-Fi)
      </h2>
      <p className="text-sm text-muted">
        Paperloop opens on this laptop, and only on devices you let in. Anyone else on the same Wi-Fi sees a "locked" page. To let your phone in, open the link below on the phone once; it is remembered for a year. Keep the link private, like a password.
      </p>
      {links ? (
        links.length ? (
          <ul className="flex flex-col gap-2">
            {links.map((l) => (
              <li key={l} className="flex flex-wrap items-center gap-2">
                <code className="min-w-0 flex-1 break-all rounded-md bg-bg px-2 py-1 text-[0.75rem]">{l}</code>
                <button type="button" className={quietBtn} onClick={() => void navigator.clipboard?.writeText(l).then(() => setNote("Copied. Send it to yourself and open it on the phone."))}>
                  <Copy className="size-4" aria-hidden /> Copy
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm">This laptop isn't on a network right now.</p>
        )
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={quietBtn} onClick={() => void load()}>
          Show the phone link
        </button>
        <button type="button" className={quietBtn} onClick={() => void load(true)}>
          <RefreshCw className="size-4" aria-hidden /> New link (lock out old devices)
        </button>
      </div>
      {note ? <p className="text-sm text-muted">{note}</p> : null}
    </section>
  );
}
