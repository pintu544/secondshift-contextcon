export type RunMode = "baseline" | "shared";
export type StoreMode = "fallback" | "meko";
export type Scenario = "standard" | "missing-context";

export type Ticket = {
  id: string;
  title: string;
  body: string;
  expectedResolution: string;
  repeatOf?: string;
};

export type Memory = {
  id: string;
  ticketId: string;
  issue: string;
  text: string;
  source: string;
};

export type TraceStep = {
  agent: "Triage" | "Resolver" | "Auditor";
  title: string;
  detail: string;
};

export type Outcome = {
  ticketId: string;
  traceId: string;
  title: string;
  status: "resolved" | "missing-context";
  resolution: string | null;
  correct: boolean;
  tokensEstimate: number;
  latencyMs: number;
};

export type Trace = Omit<Outcome, "tokensEstimate" | "latencyMs"> & {
  id: string;
  tokensEstimate: number | null;
  latencyMs: number | null;
  body: string;
  mode: RunMode;
  backend: RunResult["backend"];
  shift: 1 | 2;
  steps: TraceStep[];
  retrievedIds: string[];
  sourceTraceId: string | null;
  conversation: { id: string; input: string; output: string | null };
  knowledge: { id: string; issue: string; resolution: string } | null;
  artifact: { id: string; ticketId: string; resolution: string } | null;
  memory: Memory | null;
};

export type Execution = { run: RunResult; traces: Trace[] };

export type RunResult = {
  id: string;
  mode: RunMode;
  backend: StoreMode | "history";
  notice: string | null;
  scenario: Scenario;
  outcomes: Outcome[];
  tokensEstimate: number;
  latencyMs: number;
  correct: number;
};

export type DemoState = {
  configuredMode: StoreMode;
  ticketCount: number;
  repeatCount: number;
  runs: { baseline: RunResult | null; shared: RunResult | null };
};
