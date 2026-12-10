import { resetDemo } from "../../../lib/demo";
import { fromDemoOrigin } from "../../../lib/request";

export function POST(request: Request) {
  if (!fromDemoOrigin(request)) return Response.json({ error: "Use the SecondShift dashboard to reset the run." }, { status: 403 });
  const state = resetDemo();
  if (!state) return Response.json({ error: "Wait for the current run to finish." }, { status: 409 });
  return Response.json(state);
}
