import assert from "node:assert/strict";
import { test } from "node:test";
import { MekoContextStore } from "../lib/meko";
import type { Memory } from "../lib/types";

test("Meko SDK negotiates HTTP and returns only current-run handoffs with server-issued IDs", async () => {
  const runId = "01ab23456789abcdef0123456789abcd";
  const handoff: Memory = {
    id: "local-id", ticketId: "SS-001", issue: "AUTH-412", text: "Use the updated metadata", source: "original-trace",
  };
  const calls: string[] = [];
  const credential = "test-credential";
  const sessionId = "test-session";
  let published: string;
  const mockedFetch: typeof fetch = async (url, request) => {
    assert.equal(String(url), "https://mcp.mekodata.ai/mcp");
    const headers = new Headers(request?.headers);
    assert.equal(headers.get("authorization"), `Bearer ${credential}`);
    assert.ok(request?.signal);
    if (request.method === "DELETE") {
      calls.push("DELETE");
      assert.equal(headers.get("mcp-session-id"), sessionId);
      return new Response(null, { status: 204 });
    }
    const message = JSON.parse(String(request.body));
    const response = (result: object, headers?: HeadersInit) => Response.json({ jsonrpc: "2.0", id: message.id, result }, { headers });
    if (message.method === "initialize") {
      calls.push("initialize");
      return response({ protocolVersion: "2025-06-18", serverInfo: { name: "mock", version: "1" }, capabilities: { tools: {} } }, { "mcp-session-id": sessionId });
    }
    assert.equal(headers.get("mcp-session-id"), sessionId);
    assert.equal(headers.get("mcp-protocol-version"), "2025-06-18");
    if (message.method === "notifications/initialized") {
      calls.push(message.method);
      return new Response(null, { status: 202 });
    }
    const { name, arguments: args } = message.params;
    calls.push(name);
    assert.equal(args.conversation_id, runId);
    assert.equal(args.datapack_id, "test-datapack");
    if (name === "memory_add") {
      assert.equal(args.agent_id, "secondshift-shift1");
      published = args.text;
      const text = JSON.stringify({ results: [{ id: "remote-id", memory: published }] });
      return response({ content: [], structuredContent: { result: text } });
    }
    assert.equal(name, "memory_search");
    assert.equal(args.agent_id, "secondshift-shift2");
    assert.equal(args.run_id, runId);
    assert.equal(args.query, handoff.issue);
    return response({
      content: [{
        type: "text",
        text: JSON.stringify({ results: [
          { id: "noise", memory: "An unrelated datapack memory" },
          { id: "remote-id", memory: published },
        ] }),
      }],
    });
  };
  const store = new MekoContextStore(credential, runId, "test-datapack", mockedFetch);
  try {
    await store.publish(handoff);
    assert.deepEqual(await store.search(handoff.issue), [{ ...handoff, id: "remote-id" }]);
  } finally {
    await store.close();
  }
  assert.deepEqual(calls, ["initialize", "notifications/initialized", "memory_add", "memory_search", "DELETE"]);
});
