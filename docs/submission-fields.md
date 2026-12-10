# ContextCon submission fields — DRAFT, not filed
Deadline: 18 Jan 2027 13:29 IST. Themes: 02 agentic support, 07 auditability, 08 token efficiency.

**Title:** SecondShift — Never Solve It Twice

**Tagline:** Triage, Resolver and Auditor agents share one Meko context store so repeat support tickets resolve from retrieved handoffs, with a replayable decision trace.

**Problem:** Repeat issues get re-solved because prior fixes live in siloed chats; stuffing full history into prompts is costly and unauditable.

**Solution:** Shift 1 writes synthetic handoffs to Meko (`memory_add`). A fresh Resolver on shift 2 retrieves them (`memory_search`), cites memory IDs, and resolves; the Auditor replays each decision. Dashboard compares baseline history-stuffing vs shared retrieval on the same 10 repeat tickets. Missing context leaves tickets unresolved — no invented fix.

**Meko usage:** MCP memory write/search with per-run conversation scope, server-issued memory IDs shown in UI, labelled in-memory fallback when no key/failure (never presented as Meko).

**Results (verified live 10 Dec 2026):** backend `meko`, 10/10 repeat tickets correct in both modes, 1,156 vs 11,098 estimated input tokens (~90% fewer, chars/4 estimate), ~748 ms mean latency including Meko search. Synthetic fixture, deterministic agents, no LLM.

**Links:** Live https://secondshift-contextcon.azurewebsites.net · Repo https://github.com/pintu544/secondshift-contextcon · Video demo/secondshift-demo.mp4 (48.7s) in repo.

**Setup:** `npm ci && npm run dev`; optional `MEKO_API_KEY` in `.env.local` for live Meko.
