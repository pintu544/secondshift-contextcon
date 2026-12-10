import type { Execution, Memory, Outcome, RunResult, Ticket, Trace } from "./types";

export function recordTrace(
  ticket: Ticket,
  run: Pick<RunResult, "mode" | "backend">,
  shift: Trace["shift"],
  issue: string | null,
  outcome: Pick<Trace, keyof Outcome>,
  matches: Memory[],
  selected?: Memory,
): Trace {
  const { traceId: id, resolution, correct } = outcome;
  let decision: Trace["steps"][number];

  if (shift === 1) {
    decision = { agent: "Resolver", title: "Applied the fixture runbook", detail: resolution ?? "No runbook entry was available." };
  } else if (selected) {
    decision = {
      agent: "Resolver",
      title: run.mode === "shared" ? "Reused the prior resolution" : "Matched a prior conversation",
      detail: `Used the resolution from ${selected.ticketId}: ${selected.text}`,
    };
  } else {
    decision = {
      agent: "Resolver",
      title: "Missing context",
      detail: matches.length > 0
        ? "Retrieved handoffs disagree. The ticket was left unresolved for review."
        : "No matching handoff was found. The ticket was left unresolved for review.",
    };
  }

  return {
    ...outcome,
    id,
    body: ticket.body,
    mode: run.mode,
    backend: run.backend,
    shift,
    steps: [
      { agent: "Triage", title: "Classified the ticket", detail: issue ? `Matched diagnostic code ${issue}.` : "The ticket had no recognized diagnostic code." },
      ...(shift === 2 ? [{
        agent: "Resolver" as const,
        title: run.mode === "shared" ? "Searched shared context" : "Read full shift history",
        detail: run.mode === "shared"
          ? `Found ${matches.length} matching ${matches.length === 1 ? "memory" : "memories"}.`
          : `Loaded all prior conversations and found ${matches.length} matching ${matches.length === 1 ? "ticket" : "tickets"}.`,
      }] : []),
      decision,
      {
        agent: "Auditor",
        title: correct ? "Verified the resolution" : "Recorded the outcome",
        detail: correct ? "The resolution exactly matched the fixture answer."
          : resolution ? "The resolution differed from the fixture answer." : "There was no resolution to verify.",
      },
    ],
    retrievedIds: run.mode === "shared" ? matches.map(({ id }) => id) : [],
    sourceTraceId: shift === 2 ? selected?.source ?? null : null,
    conversation: { id: `${id}-conversation`, input: ticket.body, output: resolution },
    knowledge: issue && resolution ? { id: `${id}-knowledge`, issue, resolution } : null,
    artifact: resolution ? { id: `${id}-artifact`, ticketId: ticket.id, resolution } : null,
    memory: shift === 1 ? selected ?? null : issue && resolution
      ? { id: `${id}-memory`, ticketId: ticket.id, issue, text: resolution, source: id }
      : null,
  };
}

export function replayTrace(executions: (Execution | null)[], id: string) {
  for (const execution of executions) {
    const trace = execution?.traces.find((entry) => entry.id === id);
    if (trace) return trace;
  }
  return null;
}
