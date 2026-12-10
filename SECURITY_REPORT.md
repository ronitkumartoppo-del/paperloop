# Security report (cloud audit, 2026-12-10)

## Fixed
- **Other devices on the Wi-Fi could use the app** (BUG-02, High). Now locked: only this laptop, or a device opened
  with the secret phone link (Connect → "Phone in the browser"). Key file `~/.paperloop/lan-key.json`, mode 600.
  Cookie is HttpOnly and SameSite=Strict, not readable by page scripts.
- **Third-party script on every page** (BUG-03, High): grok.com extension script removed by default.
- **Article reader could reach a local address** written as `::ffff:7f00:1` (BUG-04, Medium). Fixed and tested.
- **Owner double vote** (BUG-01) could hand a decision on twice. Fixed with a lock.

## Checked and fine
- Calls from other websites: 403. Evil-origin preflight: no permission. Fake Host header: 403.
- No `innerHTML`, `eval`, `new Function`; links that open new tabs use `noopener`.
- No keys in code or git history (searched Google, Groq, NVIDIA, OpenAI, Telegram, Slack, GitHub patterns).
- Logins file and team settings are mode 600; the logins list sent to the browser has no secrets.
- Backup file has no keys; restoring keeps the keys already on that computer.
- AI apps get the question through a file or stdin, never on the command line; keys are stripped from their environment.
- Folder saving can't leave the Paperloop folder, never overwrites, and refuses symlinks.

## Open
- `npm audit`: 1 critical and 9 high remain in code that isn't used (template login library, drawing-board chain). See BUG-11.
- API keys pasted in the browser still live in browser storage (by design, CLAUDE.md). With the grok.com script gone
  and no `innerHTML`, nothing on the page reads them except Paperloop itself.

## Not tested (laptop)
- Real Telegram bot pairing against telegram.org, Windows file permissions (mode 600 means less on Windows),
  Windows `.cmd` app runs.
