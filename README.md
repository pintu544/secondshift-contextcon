# SecondShift

SecondShift replays a synthetic support shift. Triage classifies each repeat ticket, a fresh Resolver uses either full prior history or a shared handoff, and the Auditor records what evidence drove the result.

**Live:** https://secondshift-contextcon.azurewebsites.net · **Repo:** https://github.com/pintu544/secondshift-contextcon

**Judge in 60 seconds:** open the live site → **Run comparison** (real Meko backend, ~13 s) → both modes 10/10 correct, 11,098 vs 1,156 estimated input tokens (~90% fewer) → click any ticket to see the cited Meko memory ID and audit trace → switch scenario to **Missing context** and re-run: shared drops to 9/10, SS-110 stays unresolved — no invented fix.

## Run locally

Requires Node.js 20.9 or later and npm.

```sh
npm ci
npm run dev
```

Open the local Next.js address, usually `http://localhost:3000`, and select **Run comparison**. Select a ticket to inspect its steps, retrieved memory IDs, and prior trace. Switch between **Baseline** and **Shared** to view either decision. Choose **Missing context** and run again to withhold the handoff for SS-110. The Resolver leaves the ticket unresolved and the baseline still has the original conversation. **Reset** clears local results and traces.

```sh
npm test
npm run typecheck
npm run build
```

## Context modes

| UI label | What ran |
| --- | --- |
| Baseline | The Resolver received all ten original ticket conversations on each repeat. It makes no Meko calls. |
| In-memory fallback | Shared retrieval used a process-local store. This is the default without a key and the recovery path after an MCP failure. A failed MCP attempt displays a notice and the shared run restarts with a fresh local store. |
| Meko configured | A server-side key is present. The first shared run checks the connection. |
| Live Meko | The shared run wrote and searched synthetic handoffs through the actual Meko MCP endpoint. Empty results leave the ticket unresolved. |

For the optional Meko path, copy `.env.example` to `.env.local` and set `MEKO_API_KEY` server-side. Use a key with permission to write and search memories. Set `MEKO_DATAPACK_ID` to direct the demo to a dedicated datapack. Otherwise Meko applies its account default. Restart Next.js after changing the environment. Authenticated Meko Cloud operation was verified live on 10 Dec 2026 with a real key from Doppler: a shared-mode run reported backend `meko` with no fallback notice, 10/10 repeat tickets resolved correctly, 1,156 estimated input tokens, and ~748 ms mean repeat-ticket latency including Meko search. Per-call MCP timeout is 30 s; an earlier 8 s cap caused fallback.

The Meko path uses `memory_add` for original-shift handoffs and `memory_search` for the second shift. Each run has a unique conversation scope. The client accepts matching synthetic handoffs from that run and shows the returned Meko memory ID. Conversations, runbook entries, resolution artifacts, and decision replay are stored in the app process for these slices. A new run replaces the previous app result and traces for its mode. Reset leaves remote handoff memories in the datapack.

## How the comparison is measured

- **Input token estimate** uses the sum of `Math.ceil(input.length / 4)` over the ten repeat tickets. Input includes the same instruction and incoming ticket in both modes, plus all ten prior conversations in baseline or the matching evidence in shared mode. This is a character-based estimate for deterministic agents. There is no LLM usage.
- **Resolution latency** is the mean elapsed time for a repeat ticket, from triage through the resolution decision. It includes shared search time. Preparing the prior shift, auditing, and browser rendering are outside that timer.
- **Correctness** is an exact string comparison with the expected fixture resolution. Missing or conflicting evidence leaves a ticket unresolved and counts as incorrect.
- **Fixture** uses a fixed fictional support shift dated 2026-12-10 UTC. `fixtures/tickets.json` has ten originals and ten repeats with stable IDs. `fixtures/runbook.json` has the first shift's fixes. Every run builds its own handoff context from the versioned fixtures.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/state` | Context configuration and latest run summaries |
| POST | `/api/run` | Run `{"mode":"baseline"}`, `{"mode":"shared"}`, or `{"mode":"compare"}` for both. Optionally set `"scenario":"missing-context"`. |
| GET | `/api/trace/<id>` | Replay a decision from a retained run |
| POST | `/api/reset` | Clear local results and traces |
