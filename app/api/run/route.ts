import { runDemo } from "../../../lib/demo";
import { fromDemoOrigin } from "../../../lib/request";

export async function POST(request: Request) {
  if (!fromDemoOrigin(request)) return Response.json({ error: "Use the SecondShift dashboard to start a run." }, { status: 403 });
  const body: unknown = await request.json().catch(() => null);
  const { mode, scenario = "standard" } = (body ?? {}) as Record<string, unknown>;
  if (mode !== "baseline" && mode !== "shared" && mode !== "compare") {
    return Response.json({ error: "Choose baseline, shared, or comparison mode." }, { status: 400 });
  }
  if (scenario !== "standard" && scenario !== "missing-context") {
    return Response.json({ error: "Choose a supported scenario." }, { status: 400 });
  }
  const run = await runDemo(mode, scenario);
  if (!run) return Response.json({ error: "Another run is in progress." }, { status: 409 });
  return Response.json(run);
}
