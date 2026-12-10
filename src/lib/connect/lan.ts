// Who may use Paperloop: the laptop itself always; another device (your phone on the same Wi-Fi) only after opening
// the secret link from the Connect tab once. Pure logic (tested).

export const LAN_COOKIE = "paperloop_key";
export const KEY_RE = /^[a-f0-9]{48}$/;

/** True for requests from this same computer. */
export function isLoopback(ip: string | undefined | null): boolean {
  const s = String(ip ?? "").trim().toLowerCase();
  return s === "::1" || /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(s) || /^::ffff:127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(s);
}

/** Constant-time compare of two keys (both must look like keys). */
export function sameKey(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = String(a ?? "");
  const y = String(b ?? "");
  if (!KEY_RE.test(x) || !KEY_RE.test(y)) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}

export type Gate = { allow: true; setCookie?: string; redirect?: string } | { allow: false };

/**
 * Decides one request. `?key=` in the address (from the phone link) sets a cookie and redirects to the same page
 * without the key, so the key doesn't stay in the address bar or history.
 */
export function gate(o: { ip: string | null | undefined; url: string; cookieKey: string | null | undefined; key: string }): Gate {
  if (isLoopback(o.ip)) return { allow: true };
  let u: URL;
  try {
    u = new URL(o.url);
  } catch {
    return { allow: false };
  }
  const given = u.searchParams.get("key");
  if (given !== null && sameKey(given, o.key)) {
    u.searchParams.delete("key");
    return { allow: true, setCookie: o.key, redirect: `${u.pathname}${u.search}${u.hash}` || "/" };
  }
  return sameKey(o.cookieKey, o.key) ? { allow: true } : { allow: false };
}

export const LOCKED_PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Paperloop is locked</title>
<style>body{font-family:system-ui,sans-serif;max-width:32rem;margin:15vh auto;padding:0 1rem;line-height:1.5;color:#111;background:#fff}h1{font-size:1.5rem}</style></head>
<body><h1>Paperloop is locked on this device</h1><p>Paperloop only opens on the laptop it runs on, and on devices you've let in.</p>
<p>To use it on your phone: on the laptop open <b>Connect → Phone in the browser</b> and open that link on the phone (same Wi-Fi).</p></body></html>`;
