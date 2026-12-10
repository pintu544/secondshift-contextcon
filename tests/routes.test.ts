import assert from "node:assert/strict";
import { test } from "node:test";
import { POST as run } from "../app/api/run/route";
import { POST as reset } from "../app/api/reset/route";
import { GET as state } from "../app/api/state/route";
import { GET as trace } from "../app/api/trace/[id]/route";
import { runDemo } from "../lib/demo";

const base = "http://localhost:3000";
const post = (path: string, body?: string, origin = base) => new Request(`${base}/api/${path}`, {
  method: "POST",
  headers: { "Content-Type": "application/json", Origin: origin },
  body,
});

test("a comparison publishes both modes together and rejects a reset while running", async () => {
  delete process.env.MEKO_API_KEY;
  const pending = runDemo("compare", "missing-context");
  assert.equal(reset(post("reset")).status, 409);
  await pending;
  const { runs } = await state().json();
  assert.equal(runs.baseline.scenario, "missing-context");
  assert.equal(runs.shared.scenario, "missing-context");
  assert.equal(runs.baseline.correct, 10);
  assert.equal(runs.shared.correct, 9);
});

test("route handlers validate mutations, return stored traces, and reset process state", async () => {
  assert.equal((await run(post("run", "{"))).status, 400);
  assert.equal((await run(post("run", '{"mode":"shared","scenario":"unknown"}'))).status, 400);
  assert.equal((await run(post("run", '{"mode":"baseline"}', "https://example.org"))).status, 403);
  assert.equal((reset(post("reset", undefined, "null"))).status, 403);
  const listenerUrl = new Request("http://localhost:3001/api/reset", {
    method: "POST", headers: { Host: "127.0.0.1:3001", Origin: "http://127.0.0.1:3001" },
  });
  assert.equal(reset(listenerUrl).status, 200);
  const response = await run(post("run", '{"mode":"baseline"}'));
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal((await state().json()).runs.baseline.id, result.id);
  const id = result.outcomes[0].traceId;
  const get = () => trace(new Request(`${base}/api/trace/${id}`), { params: Promise.resolve({ id }) });
  const replay = await get();
  assert.equal(replay.status, 200);
  assert.equal((await replay.json()).ticketId, "SS-101");
  assert.equal((await reset(post("reset")).json()).runs.baseline, null);
  assert.equal((await get()).status, 404);
});
