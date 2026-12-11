import { randomUUID } from "node:crypto";
import tickets from "../fixtures/tickets.json";
import runbook from "../fixtures/runbook.json";
import { audit, resolve, triage, type Incident } from "./agents";
import { InMemoryContextStore, type ContextStore } from "./context-store";
import { MekoContextStore } from "./meko";
import { recordTrace } from "./traces";
import type { Execution, Memory, Outcome, RunMode, RunResult, Scenario, Ticket } from "./types";

const fixture: Ticket[] = tickets;
const knowledge: Readonly<Partial<Record<string, string>>> = runbook;
const firstShift = fixture.filter((ticket) => !ticket.repeatOf);
const secondShift = fixture.filter((ticket) => ticket.repeatOf);
export const withheldTicketId = "SS-010";
export const ticketCount = fixture.length;
export const repeatCount = secondShift.length;
const resolverInstruction = "Use only the supplied matching support evidence. Leave the ticket unresolved if evidence is missing or conflicting.";

export function estimateTokens(input: string) {
  return Math.ceil(input.length / 4);
}

function handoff(ticket: Ticket, runId: string): Memory {
  const issue = triage(ticket);
  const resolution = issue && knowledge[issue];
  if (!issue || !resolution) throw new Error("The original shift ticket is missing a runbook entry.");
  return {
    id: `${runId}-memory-${ticket.id}`,
    ticketId: ticket.id,
    issue,
    text: resolution,
    source: `${runId}-${ticket.id}`,
  };
}

export async function execute(
  id: string,
  mode: RunMode,
  scenario: Scenario,
  store?: ContextStore,
  notice: string | null = null,
): Promise<Execution> {
  if (mode === "shared" && !store) throw new Error("Shared mode requires a context store.");
  const backend = store?.mode ?? "history";
  const runContext: Pick<RunResult, "mode" | "backend"> = { mode, backend };
  const history = firstShift.map((ticket) => ({ ticket, memory: handoff(ticket, id) }));
  // Baseline gets every original conversation. Shared runs never use this input.
  const fullHistory = mode === "baseline"
    ? JSON.stringify(history.map(({ ticket, memory }) => ({
      ticketId: ticket.id, title: ticket.title, input: ticket.body, output: memory.text,
    })))
    : "";
  if (store) {
    // Publish handoffs concurrently; searches below stay sequential so the
    // per-ticket latency metric measures one retrieval, not queueing.
    await Promise.all(history
      .filter(({ memory }) => !(scenario === "missing-context" && memory.ticketId === withheldTicketId))
      .map(({ memory }) => store.publish(memory)));
  }

  const traces = history.map(({ ticket, memory }) => recordTrace(ticket, runContext, 1, memory.issue, {
    traceId: memory.source, ticketId: ticket.id, title: ticket.title, status: "resolved",
    resolution: memory.text, correct: audit(memory.text, ticket.expectedResolution), tokensEstimate: null, latencyMs: null,
  }, [], memory));
  const outcomes: Outcome[] = [];
  for (const ticket of secondShift) {
    const incident: Incident = { id: ticket.id, title: ticket.title, body: ticket.body };
    const start = performance.now();
    const issue = triage(incident);
    const evidence = mode === "baseline"
      ? history.map(({ memory }) => memory)
      : issue && store ? await store.search(issue) : [];
    const context = mode === "baseline"
      ? fullHistory
      : JSON.stringify(evidence.map(({ ticketId, issue, text }) => ({ ticketId, issue, text })));
    const input = [resolverInstruction, JSON.stringify(incident), context].join("\n");
    const result = resolve(issue, evidence);
    const tokensEstimate = estimateTokens(input);
    const latencyMs = performance.now() - start;
    const resolution = result?.text ?? null;
    const outcome = {
      traceId: `${id}-${ticket.id}`,
      ticketId: ticket.id, title: ticket.title, status: result ? "resolved" : "missing-context",
      resolution, correct: audit(resolution, ticket.expectedResolution), tokensEstimate, latencyMs,
    } satisfies Outcome;
    outcomes.push(outcome);
    traces.push(recordTrace(ticket, runContext, 2, issue, outcome, evidence.filter((memory) => memory.issue === issue), result));
  }

  return {
    traces,
    run: {
      id, mode, backend, notice, scenario, outcomes,
      tokensEstimate: outcomes.reduce((total, item) => total + item.tokensEstimate, 0),
      latencyMs: outcomes.reduce((total, item) => total + item.latencyMs, 0) / outcomes.length,
      correct: outcomes.filter((item) => item.correct).length,
    },
  };
}

type StoreFactory = (key: string, id: string, datapack?: string) => ContextStore;

export async function runBenchmark(
  mode: RunMode,
  scenario: Scenario,
  config: { MEKO_API_KEY?: string; MEKO_DATAPACK_ID?: string },
  createMeko: StoreFactory = (key, id, datapack) => new MekoContextStore(key, id, datapack),
) {
  const id = randomUUID().replaceAll("-", "");
  if (mode === "baseline") return execute(id, mode, scenario);

  const key = config.MEKO_API_KEY?.trim();
  if (!key) return execute(id, mode, scenario, new InMemoryContextStore());

  let store: ContextStore | undefined;
  try {
    store = createMeko(key, id, config.MEKO_DATAPACK_ID?.trim());
    if (store.mode !== "meko") throw new Error("Invalid Meko context store.");
    return await execute(id, mode, scenario, store);
  } catch {
    return execute(id, mode, scenario, new InMemoryContextStore(),
      "The Meko request failed. This run used the in-memory fallback. Check the server’s API key, datapack permissions, and network.");
  } finally {
    await store?.close?.().catch(() => undefined);
  }
}
