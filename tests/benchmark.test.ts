import assert from "node:assert/strict";
import { test } from "node:test";
import tickets from "../fixtures/tickets.json";
import { audit, resolve, triage } from "../lib/agents";
import { InMemoryContextStore } from "../lib/context-store";
import { estimateTokens, execute, runBenchmark } from "../lib/engine";
import { replayTrace } from "../lib/traces";
import type { Memory } from "../lib/types";

test("fixture has twenty stable tickets and every repeat refers to a same-issue original", () => {
  assert.equal(tickets.length, 20);
  assert.equal(new Set(tickets.map(({ id }) => id)).size, 20);
  const repeats = tickets.filter((ticket) => ticket.repeatOf);
  assert.equal(repeats.length, 10);
  for (const ticket of repeats) {
    const original = tickets.find(({ id }) => id === ticket.repeatOf);
    assert.ok(original);
    assert.equal(triage(ticket), triage(original));
    assert.equal(ticket.expectedResolution, original.expectedResolution);
  }
});

test("resolver requires matching, consistent evidence and the auditor uses exact answers", () => {
  const memory: Memory = { id: "m1", ticketId: "SS-001", issue: "SSO-100", text: "approve", source: "t1" };
  assert.equal(resolve("SSO-100", [memory]), memory);
  assert.equal(resolve("SSO-101", [memory]), undefined);
  assert.equal(resolve(null, [memory]), undefined);
  assert.equal(resolve("SSO-100", [memory, { ...memory, id: "m2", text: "deny" }]), undefined);
  assert.equal(audit("approve ", "approve"), false);
  assert.equal(audit(null, "approve"), false);
});

test("both modes use identical repeat tickets and report measured, reproducible input estimates", async () => {
  const baseline = await runBenchmark("baseline", "standard", {});
  const shared = await runBenchmark("shared", "standard", {});
  assert.deepEqual(shared.run.outcomes.map(({ ticketId }) => ticketId), baseline.run.outcomes.map(({ ticketId }) => ticketId));
  assert.equal(baseline.run.correct, 10);
  assert.equal(shared.run.correct, 10);
  assert.ok(shared.run.tokensEstimate < baseline.run.tokensEstimate);
  for (const { run } of [baseline, shared]) {
    assert.equal(run.tokensEstimate, run.outcomes.reduce((total, item) => total + item.tokensEstimate, 0));
    assert.equal(run.latencyMs, run.outcomes.reduce((total, item) => total + item.latencyMs, 0) / 10);
    assert.ok(run.outcomes.every(({ latencyMs }) => Number.isFinite(latencyMs) && latencyMs >= 0));
  }
  assert.deepEqual([estimateTokens(""), estimateTokens("1234"), estimateTokens("12345")], [0, 1, 2]);
});

test("trace replays agent decisions and opens the matching prior original", async () => {
  const shared = await execute("trace-demo", "shared", "standard", new InMemoryContextStore());
  const { traceId } = shared.run.outcomes[0];
  const replay = replayTrace([shared], traceId);
  assert.ok(replay?.sourceTraceId);
  assert.deepEqual(replay.steps.map(({ agent }) => agent), ["Triage", "Resolver", "Resolver", "Auditor"]);
  const original = replayTrace([shared], replay.sourceTraceId);
  assert.equal(original?.ticketId, "SS-001");
  assert.deepEqual(replay.retrievedIds, [original?.memory?.id]);
  assert.equal(replay.conversation.output, original?.artifact?.resolution);
  assert.equal(replay.artifact?.resolution, replay.knowledge?.resolution);
  assert.equal(replayTrace([shared], "unknown"), null);
});

test("a missing handoff never produces a resolution or fabricated citation", async () => {
  const { run, traces } = await runBenchmark("shared", "missing-context", {});
  const missing = run.outcomes.find(({ ticketId }) => ticketId === "SS-110");
  assert.equal(run.correct, 9);
  assert.equal(missing?.status, "missing-context");
  const trace = traces.find(({ id }) => id === missing?.traceId);
  assert.equal(trace?.resolution, null);
  assert.equal(trace?.conversation.output, null);
  assert.equal(trace?.sourceTraceId, null);
  assert.equal(trace?.artifact, null);
  assert.deepEqual(trace?.retrievedIds, []);
});

test("a blank key skips Meko and a failed Meko run restarts entirely in fallback", async () => {
  const skipped = await runBenchmark("shared", "standard", { MEKO_API_KEY: " " }, () => {
    assert.fail("Meko constructor should not run without a configured key");
  });
  assert.equal(skipped.run.backend, "fallback");
  assert.equal(skipped.run.notice, null);

  let closed = false;
  let searches = 0;
  const fallback = await runBenchmark("shared", "standard", { MEKO_API_KEY: "configured-in-test" }, () => ({
    mode: "meko",
    async publish() {},
    async search() {
      if (++searches > 1) throw new Error("private upstream response");
      return [];
    },
    async close() { closed = true; },
  }));
  assert.equal(searches, 2);
  assert.equal(closed, true);
  assert.equal(fallback.run.backend, "fallback");
  assert.equal(fallback.run.correct, 10);
  assert.match(fallback.run.notice ?? "", /in-memory fallback/);
  assert.doesNotMatch(JSON.stringify(fallback), /private upstream response/);
});

test("reachable Meko with empty results remains Meko and leaves tickets unresolved", async () => {
  const { run } = await runBenchmark("shared", "standard", { MEKO_API_KEY: "configured-in-test" }, () => ({
    mode: "meko",
    async publish() {},
    async search() { return []; },
  }));
  assert.equal(run.backend, "meko");
  assert.equal(run.notice, null);
  assert.equal(run.correct, 0);
  assert.equal(run.outcomes.every(({ status }) => status === "missing-context"), true);
});

test("handoffs publish concurrently and all land before the first search", async () => {
  let inFlight = 0;
  let maxInFlight = 0;
  let published = 0;
  let publishedAtFirstSearch = -1;
  const store = {
    mode: "meko" as const,
    async publish() {
      maxInFlight = Math.max(maxInFlight, ++inFlight);
      await new Promise((resolve) => setTimeout(resolve, 10));
      inFlight--;
      published++;
    },
    async search() {
      if (publishedAtFirstSearch < 0) publishedAtFirstSearch = published;
      return [];
    },
  };
  await execute("concurrent", "shared", "standard", store);
  assert.equal(published, 10);
  assert.ok(maxInFlight > 1, `expected concurrent publishes, saw max ${maxInFlight}`);
  assert.equal(publishedAtFirstSearch, 10);
});
