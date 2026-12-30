import { provider } from "../../../lib/provider";
export const dynamic = "force-dynamic";
export function GET() {
  return Response.json(
    { aiConfigured: provider() !== null },
    { headers: { "Cache-Control": "no-store" } },
  );
}
