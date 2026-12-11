import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { ContextStore } from "./context-store";
import type { Memory } from "./types";

const endpoint = "https://mcp.mekodata.ai/mcp";
const agent = "secondshift";

function object(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

export class MekoContextStore implements ContextStore {
  readonly mode = "meko";
  private readonly client = new Client({ name: agent, version: "0.1.0" });
  private readonly transport: StreamableHTTPClientTransport;
  private readonly allowed: Map<string, Omit<Memory, "id">> = new Map();
  private connecting: Promise<void> | null = null;

  constructor(
    apiKey: string,
    private readonly runId: string,
    private readonly datapackId?: string,
    fetcher?: typeof fetch,
  ) {
    this.transport = new StreamableHTTPClientTransport(new URL(endpoint), {
      requestInit: {
        headers: { Authorization: `Bearer ${apiKey}` },
        redirect: "error",
      },
      fetch: (url, init) => {
        // Cap HTTP calls including initialization and session teardown.
        const timeout = AbortSignal.timeout(30_000);
        const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
        return (fetcher ?? fetch)(url, { ...init, signal });
      },
    });
  }

  private async call(name: string, args: Record<string, unknown>) {
    // Memoize the handshake so concurrent publishes share one session.
    this.connecting ??= this.client.connect(this.transport);
    await this.connecting;
    const result = await this.client.callTool(
      {
        name,
        arguments: {
          ...args,
          ...(this.datapackId ? { datapack_id: this.datapackId } : {}),
          conversation_id: this.runId,
        },
      },
      undefined,
      { timeout: 30_000 },
    );
    if (result.isError) {
      const detail = Array.isArray(result.content)
        ? result.content.map(object).find((item) => item?.type === "text")?.text
        : undefined;
      throw new Error(`Meko ${name} rejected the request.${typeof detail === "string" ? ` ${detail.slice(0, 300)}` : ""}`);
    }
    const structured = object(result.structuredContent);
    const content = Array.isArray(result.content) ? result.content.map(object) : [];
    const text = structured?.result ?? content.find((item) => item?.type === "text")?.text;
    const payload = typeof text === "string" ? object(JSON.parse(text)) : structured;
    if (typeof payload?.error === "string") throw new Error(`Meko ${name} error: ${payload.error}`);
    if (!Array.isArray(payload?.results)) throw new Error(`Meko ${name} returned unexpected data.`);
    return payload.results.map(object);
  }

  async publish(memory: Memory) {
    const { ticketId, issue, text, source } = memory;
    const handoff = { ticketId, issue, text, source };
    const encoded = JSON.stringify(handoff);
    const results = await this.call("memory_add", { text: encoded, agent_id: `${agent}-shift1` });
    if (!results.some((item) => typeof item?.id === "string" && item.id.length > 0)) {
      throw new Error("Meko did not confirm the handoff write.");
    }
    this.allowed.set(encoded, handoff);
  }

  async search(issue: string) {
    const rows = await this.call("memory_search", {
      query: issue,
      run_id: this.runId,
      agent_id: `${agent}-shift2`,
      limit: 20,
    });
    const matches = new Map<string, Memory>();
    for (const row of rows) {
      const { id, memory } = row ?? {};
      if (typeof id !== "string" || !id || typeof memory !== "string") continue;
      const proof = this.allowed.get(memory);
      if (proof?.issue === issue) {
        // Accept only this run's synthetic handoffs. The evidence text and ID come from Meko.
        const handoff = JSON.parse(memory) as Omit<Memory, "id">;
        matches.set(handoff.source, { ...handoff, id });
      }
    }
    return [...matches.values()];
  }

  async close() {
    try {
      await this.transport.terminateSession();
    } finally {
      await this.client.close();
    }
  }
}
