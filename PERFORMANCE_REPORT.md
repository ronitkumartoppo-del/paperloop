# Performance report (cloud audit, 2026-12-10)

Measured in the cloud container with Chromium. Dev server numbers, so the real app is usually faster.

| Measure | Result |
|---|---|
| First load, desktop (dev) | 1654 ms |
| First load, phone emulation (dev) | 1293 ms |
| Production build time | about 9 s |
| Main script | 438.8 kB (138.6 kB zipped) |
| Biggest pieces, loaded only when the drawing board opens | 662 kB, cytoscape 441.8 kB, katex 258.6 kB |
| Static output | 9.7 MB, 158 pieces |
| Memory after 28 screens | 60 MB desktop, 54 MB phone |
| 5 rounds × 28 screens | 5.5–6.2 s a round, 428 page nodes, 228 listeners, 0 errors |
| Memory after clean-up per round | 11 → 16.9 → 17.5 → 18 → 18.2 → 18.8 MB |
| 50 settings saves at once | all saved, no loss |
| 20 logins saves at once | all saved, no loss |
| 30 chat appends at once | all saved, header once |

Verdict: fine for one person. Slight memory growth (~0.5 MB a round) is worth a look if the app stays open all day.
Not measured: real AI response times (stand-ins answer instantly), Windows laptop speed.
