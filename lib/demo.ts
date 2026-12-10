import { repeatCount, runBenchmark, ticketCount } from "./engine";
import { replayTrace } from "./traces";
import type { DemoState, Execution, RunMode, Scenario } from "./types";

type Runtime = { runs: Record<RunMode, Execution | null>; busy: boolean };
const globalRuntime = globalThis as typeof globalThis & { secondShiftRuntime?: Runtime };
const runtime = (globalRuntime.secondShiftRuntime ??= {
  runs: { baseline: null, shared: null },
  busy: false,
});

export function getState(): DemoState {
  return {
    configuredMode: process.env.MEKO_API_KEY?.trim() ? "meko" : "fallback",
    ticketCount,
    repeatCount,
    runs: { baseline: runtime.runs.baseline?.run ?? null, shared: runtime.runs.shared?.run ?? null },
  };
}

export async function runDemo(mode: RunMode | "compare", scenario: Scenario) {
  if (runtime.busy) return null;
  runtime.busy = true;
  try {
    const config = {
      MEKO_API_KEY: process.env.MEKO_API_KEY,
      MEKO_DATAPACK_ID: process.env.MEKO_DATAPACK_ID,
    };
    if (mode === "compare") {
      const baseline = await runBenchmark("baseline", scenario, config);
      const shared = await runBenchmark("shared", scenario, config);
      runtime.runs = { baseline, shared };
      return getState();
    }
    const execution = await runBenchmark(mode, scenario, config);
    runtime.runs[mode] = execution;
    return execution.run;
  } finally {
    runtime.busy = false;
  }
}

export function getTrace(id: string) {
  return replayTrace(Object.values(runtime.runs), id);
}

export function resetDemo() {
  if (runtime.busy) return null;
  runtime.runs = { baseline: null, shared: null };
  return getState();
}
