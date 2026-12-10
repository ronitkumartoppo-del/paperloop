# Bug report (cloud audit, 2026-12-10)

Severity: Critical · High · Medium · Low. Every "Retest" below was run, not assumed.

## BUG-01 · Voting · High · FIXED
- Steps: start a round, send two owner votes at the same moment (tests/edge-int.ts).
- Expected: one vote counts, the second is refused.
- Actual: both were accepted; the last one silently won and the decision was handed on twice.
- Root cause: `ownerVote` read and wrote `rounds.jsonl` without a lock.
- Fix: `src/lib/team/vote.server.ts`: the vote runs inside one lock (`serialized`); hand-on runs after the lock so
  approve/reject can still drop the round (no deadlock). `dropRound` uses the same lock.
- Retest: edge-int 25/25, vote-int ALL PASS.

## BUG-02 · Network · High · FIXED
- Steps: run `npm run dev` (it listens on all network cards), open `http://<laptop-ip>:8080` from another device.
- Expected: only the owner's devices get in.
- Actual: any device on the same Wi-Fi could open the app and call server functions (team chat, logins list, posting).
- Root cause: no device check; the cross-site check does not stop a same-origin visitor.
- Fix: `src/start.ts` device lock + `src/lib/connect/lan.ts` / `lan.server.ts` / `lan-card.tsx`. This laptop always gets in.
  Other devices need the secret link from Connect → "Phone in the browser" (sets an HttpOnly cookie for a year).
  "New link" locks old devices out.
- Retest: laptop 200, stranger 401, wrong key 401, link 302 + cookie, cookie 200, cookie + evil origin 403, new link → 401.

## BUG-03 · Security · High · FIXED
- Steps: open any page, list scripts loaded from other sites.
- Expected: none (only Google Fonts).
- Actual: `https://grok.com/grok-app-builder/extensions.js` on every page. That script could read API keys kept in the browser.
- Root cause: leftover app-builder template setting, on unless set to "0".
- Fix: `scripts/grok-pwa-shared.mjs`: off unless `VITE_GROK_EXTENSIONS=1`.
- Retest: only fonts.googleapis.com / fonts.gstatic.com.

## BUG-04 · Article reader (SSRF) · Medium · FIXED
- Steps: ask the reader for `http://[::ffff:127.0.0.1]/` (the URL becomes `::ffff:7f00:1`).
- Expected: blocked as a local address.
- Actual: allowed (19 of 20 private addresses were blocked; this one wasn't).
- Root cause: `isPrivateAddress` didn't decode IPv4 written as hex inside IPv6.
- Fix: `src/lib/carousel/article.functions.ts` decodes it and strips brackets; new cases in `article.test.ts`.
- Retest: npm test 189/189.

## BUG-05 · Tests · Medium · FIXED
- Steps: `npm test`.
- Expected: pass.
- Actual: 16 failures, all from old template tests (`scripts/*.test.mjs`) looking for files removed long ago.
- Fix: `npm test` runs Paperloop's tests; the template ones moved to `npm run test:template`.
- Retest: 189/189.

## BUG-06 · Tests · Low · FIXED
- Actual: `connect.test.ts` crashed (ERR_MODULE_NOT_FOUND) because `vault.server.ts` imported json-store without `.ts`.
- Fix: import path with `.ts`. Retest: pass.

## BUG-07 · Accessibility · Low · FIXED
- Actual: Ask tab had 2 inputs with no name for screen readers ("New flow name", "Recipe name").
- Fix: `aria-label` in `flow-editor.tsx` and `ask.tsx`. Retest: 0 unnamed inputs on 28 screens.

## BUG-08 · Accessibility · Low · FIXED
- Actual: small grey text below 4.5 : 1 contrast. Studio 4.24, Peach 2.88.
- Fix: `src/styles.css` muted colour. Studio 5.3, Peach 5.4. Riso not measured.

## BUG-09 · Code quality · Low · FIXED
- Actual: 5 lint errors. Paperloop's (in `competitors.ts`, `planboard.ts`) fixed. One left in the unused template file `client.server.ts`.

## BUG-10 · Accessibility · Low · OPEN (owner's choice)
- Actual: white text on coral (#ff5a36) buttons and tiles is 3.10 : 1; white on blue #3b82f6 3.68; YouTube red 3.96.
- Fine for big bold text (3 : 1), below the 4.5 : 1 rule for small text. Changing it changes the look, so it waits for the owner.

## BUG-11 · Dependencies · Medium · OPEN
- `npm audit`: 26 → 15 after a safe `npm audit fix`. Left: better-auth (critical; the template login code, not used,
  upgrading breaks the build) and the drawing board's mermaid/langium/lodash-es chain (fix needs an older Excalidraw).
- Risk today: low, the login code is off and the drawing board only draws on your own computer.

## OBS-12 · Memory · Observation
- 5 rounds through 28 screens: memory after clean-up 11 → 16.9 → 17.5 → 18 → 18.2 → 18.8 MB. Slow growth of about
  0.5 MB a round. Not a problem at normal use; worth watching on a long day.
