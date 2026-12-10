# SecondShift — Architecture

## Problem
Support agents re-solve repeat issues because prior fixes live in siloed chats. Stuffing full history into every prompt is costly and unauditable.

## System
Next.js (App Router, TypeScript) dashboard + API routes → deterministic agent engine → ContextStore adapter → Meko MCP (`https://mcp.mekodata.ai/mcp`) or labelled in-memory fallback.

```
Dashboard (app/dashboard.tsx, trace-inspector.tsx)
  → POST /api/run {mode: compare|baseline|shared, scenario?}
  → Engine (lib/engine.ts): Triage → Resolver → Auditor
  → ContextStore (lib/context-store.ts, lib/meko.ts)
      ├─ Meko MCP: memory_add (shift-1 handoffs), memory_search (shift-2 retrieval)
      └─ In-memory fallback (labelled, never presented as Meko)
  → Traces (lib/traces.ts) → GET /api/trace/:id replay
```

## Agents
- **Triage** classifies each repeat ticket.
- **Resolver** (fresh, no chat history) searches shared context before resolving and cites retrieved memory IDs. Empty/conflicting evidence → explicit unresolved, no invented fix.
- **Auditor** records and replays the decision trace: steps, retrieved IDs, prior-ticket link.

## Context types used
Conversation (fixture tickets), memory (Meko handoffs), knowledge (runbook fixture), artifact (resolution), decision trace (auditor replay). Each run uses a unique conversation scope; only current-run handoffs with server-issued Meko IDs are accepted.

## Measurement (honest labels)
- Fixture: 10 originals + 10 repeats, fixed synthetic shift, exact expected-resolution checks.
- Token figure is a chars/4 estimate over repeat-ticket inputs (same instruction + ticket both modes; baseline adds all 10 prior conversations, shared adds matched evidence). No LLM is used; agents are deterministic for reproducibility.
- Latency is measured mean per repeat ticket, triage→decision, including Meko search.
- Verified live 10 Dec 2026: backend `meko`, 10/10 correct, 1,156 vs 11,098 estimated tokens (~90% fewer), ~748 ms mean latency.

## Failure handling
Blank key → fallback. MCP failure → notice shown, shared run restarts in fresh local store. Reachable Meko with empty results stays Meko and leaves tickets unresolved. Per-call MCP timeout 30 s.

## Security
`MEKO_API_KEY` server-side only (env/Doppler/Azure app settings), never in repo or client bundle. Synthetic data only.
