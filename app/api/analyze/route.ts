import { provider } from "../../../lib/provider";
import { z } from "zod";
import { analyze } from "../../../lib/ai";
export const maxDuration = 60;
const limits = new Map<string, { expires: number; count: number }>();
const input = z
  .object({
    text: z
      .string()
      .min(1)
      .max(4000)
      .refine((s) => !!s.trim()),
    template: z.enum(["Website", "General"]),
  })
  .strict();
function fail(status: number) {
  return Response.json({ error: "Analysis unavailable" }, { status });
}
export async function POST(req: Request) {
  if (!provider()) return fail(503);
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return fail(403);
  if (Number(req.headers.get("content-length")) > 25000) return fail(413);
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400);
  const ip =
    req.headers.get("x-real-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0] ||
    "local";
  const now = Date.now();
  for (const [k, v] of limits) if (v.expires < now) limits.delete(k);
  const rate = limits.get(ip) || { expires: now + 60000, count: 0 };
  limits.set(ip, rate);
  if (++rate.count > 6 || limits.size > 5000) return fail(429);
  try {
    const { text, template } = parsed.data;
    return Response.json(
      { items: await analyze(text, template) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return fail(502);
  }
}
