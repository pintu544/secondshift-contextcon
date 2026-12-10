import { getTrace } from "../../../../lib/demo";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const trace = getTrace(id);
  if (!trace) return Response.json({ error: "This trace is no longer in the demo. Run the comparison again." }, { status: 404 });
  return Response.json(trace, { headers: { "Cache-Control": "no-store" } });
}
