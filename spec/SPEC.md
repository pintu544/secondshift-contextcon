# SPEC — SecondShift
Problem: support agents (human or AI) re-solve repeat issues because prior fixes live in siloed chats; stuffing history into prompts is costly and unauditable.
Users: support teams; hackathon judges evaluating shared memory.
Requirements:
- R1 System SHALL run Triage, Resolver, Auditor agents sharing one context store (Meko datapack when key present).
- R2 System SHALL seed a fixed synthetic fixture of tickets with expected resolutions.
- R3 Resolver SHALL search shared context before resolving and cite retrieved memory/trace IDs.
- R4 System SHALL record conversation, memory, knowledge, artifact, and decision trace for each resolution.
- R5 System SHALL run baseline (full-history stuffing) vs Meko/fallback retrieval on same repeat tickets and report token estimate, latency, correctness.
- R6 Auditor SHALL replay a decision trace in readable steps.
- R7 UI SHALL label live-Meko vs fallback mode clearly; fallback never presented as Meko.
- R8 Empty retrieval SHALL produce explicit missing-context state, no invented fix.
Non-functional: demo runs locally with one command; tests cover resolver, metrics, adapter fallback; no secrets in repo.
Out of scope: auth, real integrations, billing, production support.
Judging map: R1/R3/R4/R6 → Meko 30%; problem → Impact 25%; tests/demo → Tech 20%; shift-handover framing → Innovation 15%; dashboard/video → Presentation 10%.
