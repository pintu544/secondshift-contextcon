# GRILL — SecondShift (ContextCon)
1. Completion evidence? One demo: fresh Resolver agent resolves repeat ticket using only Meko retrieval, dashboard shows token/time delta vs stuffing baseline, Auditor trace replay. 
2. Stack? Next.js + TypeScript single app, API routes, Tailwind. No separate backend.
3. Meko access? Adapter interface; real MCP HTTP client when MEKO_API_KEY present, labelled in-memory fallback otherwise. UI must show which mode. Never claim fallback is Meko.
4. LLM? Deterministic resolver over fixture knowledge first (no key dependency); optional LLM env later. Correctness checked against fixture expected resolutions.
5. Data? Synthetic fixture tickets only, versioned in fixtures/, stable IDs, resettable. No real customer data.
6. Metrics honesty? Tokens estimated by documented chars/4 estimator, labelled estimate; latency measured. Baseline = full history in prompt context size.
7. Failure modes? Meko unreachable → fallback banner + error shown, demo still runs. Empty retrieval → agent says missing context, does not invent fix.
8. Deferred? Auth, multi-tenant, real helpdesk integrations, people's-choice campaign.
9. Submission? Video <5min + public repo + docs; filing only after Pintu review.
10. Deadline? 17 Jan 2027 23:59 PT; build now, polish later.
