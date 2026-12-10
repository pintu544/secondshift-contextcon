import type { Memory, Ticket } from "./types";

export type Incident = Pick<Ticket, "id" | "title" | "body">;

export function triage(ticket: Incident) {
  return /Diagnostic code: ([A-Z]+-\d+)\./.exec(ticket.body)?.[1] ?? null;
}

export function resolve(issue: string | null, context: Memory[]): Memory | undefined {
  if (!issue) return undefined;
  const matches = context.filter((memory) => memory.issue === issue);
  // Conflicting evidence calls for human review.
  if (matches.some((memory) => memory.text !== matches[0]?.text)) return undefined;
  return matches[0];
}

export function audit(resolution: string | null, expectedResolution: string) {
  return resolution === expectedResolution;
}
