# ContextCon win research — 10 Dec 2026

## Verified event facts (official HackerEarth page, crawled 10 Dec 2026)
- Source: https://www.hackerearth.com/lp/challenges/contextcon
- ContextCon: Remember Everything, hosted by YugabyteDB on HackerEarth, online/global, free, teams 1–4, 18+, ~2.2K registrations at check.
- Submissions due **17 Jan 2027 11:59 PM PT = 18 Jan 2027 13:29 IST**. Judging 18–24 Jan, finalists live demo (date TBD), winners Feb 2027.
- Prizes $10,000: grand $4,000, runner-up $2,500, second runner-up $1,500, best shared memory $1,000, people's choice $1,000. Solo and teams same prizes.
- Mail (10 Dec 2026, HackerEarth): Pintu registered, submission pending; $100 each Top 100 submissions (eligibility/shortlisting, separate from pool); Inspiration Guide = 8 sample projects, direct copying does not count.
- Submit: demo video <5 min, public/open-source GitHub repo with setup, optional docs with token/relevance metrics.
- Judging: Use of Meko 30% (all context parts: conversations, memory, learning, knowledge, artifacts, decision tracing; Postgres-in-context; sharing/collaboration), Impact 25%, Technical execution 20%, Innovation 15%, Presentation 10%.
- 8 themes: 01 coding agents/ADLC, 02 agentic support "Never Solve It Twice", 03 fraud, 04 marketing, 05 financial planning, 06 medical records, 07 auditability "Show Your Work", 08 token efficiency. Every project must use Meko as context layer; any model/MCP client.

## Meko (docs.mekodata.ai, checked 10 Dec 2026)
- Agent-native data layer: persistent memory, shared knowledge, decision traces on YugabyteDB; datapacks over MCP.
- Cloud: https://cloud.mekodata.ai free tier, no card. MCP endpoint https://mcp.mekodata.ai/mcp, Bearer API key `mko_tkn_...` from Settings > API Keys (shown once) — **Pintu must create/provide key (Doppler) for real integration**.
- Tools include datapack_list/search, memory_add/search, knowledgebase_search/upload_document/document_status, conversation_create/add_message, context_search (per docs index). REST datapack API + OpenAPI at api.mekodata.ai (per docs).
- Open source Apache-2.0 github.com/yugabyte/meko, local binary possible — not installed here; do not install without need. No general TS SDK; integrate via MCP HTTP / REST fetch.
- Inspiration Guide itself not publicly reachable from search; themes above are the 8 briefs. Concept below is original combination, not a sample copy.

## Win scoring (honest)
- Field: 2.2K registrations, global, 5 cash awards + Top-100 $100. Top-100 realistic; top-5 hard.
- Fit: solo TS full-stack, long runway (~38 days), measurable metrics explicitly welcomed in docs. Score **6.5/10** for a prize, **8/10** for Top-100 $100 if Meko integration is real and demo shows before/after numbers.
- What wins Meko 30%: use ALL context types visibly + shared-memory moment + decision trace replay + measured token delta. A chatbot with memory bolted on loses.

## Concept picked: SecondShift
Three support agents (Triage, Resolver, Auditor) on one Meko datapack for a synthetic SaaS helpdesk. Shift 1 resolves a ticket and writes memory+trace+artifact; Shift 2 (fresh agent, no chat history) gets the repeat variant, retrieves the prior fix via context_search, resolves faster with fewer tokens; Auditor replays why. Baseline mode stuffs full history into prompt. Dashboard shows tokens, latency, resolution correctness on a fixed 20-ticket fixture, baseline vs Meko.
- Measurable claim: repeat-ticket tokens and time-to-resolution, baseline vs Meko, same fixture, quality held by exact expected-resolution checks.
- Themes: 02 support + 07 auditability + 08 token efficiency.
