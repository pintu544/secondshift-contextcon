# TASKS — SecondShift
- [x] Slice 1 (demo core) builds the Next.js app, fixture, context adapter, agents, and comparison. Chromium showed 10/10 correct in both modes and 11,098 versus 1,156 estimated tokens with the fallback.
- [x] Slice 2 (trace/audit) records decisions, replays evidence, and shows missing context. Chromium verified replay, prior trace links, missing context, and reset. All 10 tests and the production build passed.
- [x] Slice 3 (real Meko) verified live 10 Dec 2026 with Pintu's Doppler key: shared run backend `meko`, no fallback notice, 10/10 correct, 1,156 estimated tokens, ~748 ms mean latency. Fix: MCP per-call timeout 8 s → 30 s, server error detail surfaced. Tests 10/10, typecheck and production build pass.
- [x] Slice 4 (submission pack) architecture doc, demo video (48.7s), submission fields, pre-submission review, Azure deploy, public repo. Filing pending Pintu review.
Approval: Pintu said build with Codex CLI after spec (10 Dec 2026) — gate satisfied for Slice 1-2; Slice 3 needs his Meko key; filing needs review.
