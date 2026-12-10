import type { Memory, StoreMode } from "./types";

export interface ContextStore {
  readonly mode: StoreMode;
  publish(memory: Memory): Promise<void>;
  search(issue: string): Promise<Memory[]>;
  close?(): Promise<void>;
}

export class InMemoryContextStore implements ContextStore {
  readonly mode = "fallback";
  private readonly records = new Map<string, Memory>();

  async publish(memory: Memory) {
    this.records.set(memory.id, memory);
  }

  async search(issue: string) {
    return Array.from(this.records.values()).filter((entry) => entry.issue === issue);
  }
}
