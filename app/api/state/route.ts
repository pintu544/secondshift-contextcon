import { getState } from "../../../lib/demo";

export function GET() {
  return Response.json(getState(), { headers: { "Cache-Control": "no-store" } });
}
