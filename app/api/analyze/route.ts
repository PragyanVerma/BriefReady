import { AnalysisError, fail } from "../../../lib/errors";
import { detect } from "../../../lib/engine";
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
    template: z.enum(["Website", "General", "Auto"]),
  })
  .strict();
export async function POST(req: Request) {
  if (!provider()) return fail("not_configured", 503);
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return fail("invalid_input", 403);
  if (Number(req.headers.get("content-length")) > 25000)
    return fail("invalid_input", 413);
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("invalid_input", 400);
  const ip =
    req.headers.get("x-real-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0] ||
    "local";
  const now = Date.now();
  for (const [k, v] of limits) if (v.expires < now) limits.delete(k);
  const rate = limits.get(ip) || { expires: now + 60000, count: 0 };
  limits.set(ip, rate);
  if (++rate.count > 6 || limits.size > 5000) return fail("rate_limited", 429);
  try {
    const { text, template } = parsed.data;
    return Response.json(
      {
        items: await analyze(
          text,
          template === "Auto" ? detect(text) : template,
        ),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return fail(
      e instanceof AnalysisError
        ? e.code
        : e instanceof Error && e.name === "TimeoutError"
          ? "timeout"
          : "bad_output",
    );
  }
}
