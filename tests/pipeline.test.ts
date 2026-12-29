import { it, expect, vi, afterEach, beforeEach } from "vitest";
import { review } from "../lib/ai";
beforeEach(() => {
  vi.stubEnv("AI_PROVIDER", "anthropic");
  vi.stubEnv("ANTHROPIC_MODEL", "test-model");
  vi.stubEnv("ANTHROPIC_API_KEY", "test-placeholder");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
const good = { key: "type", quote: "poster" };
const verdict = { id: 0, verdict: "explicit", reason: "", partial: false };
function reply(data: unknown, stop_reason = "end_turn") {
  return Response.json({
    stop_reason,
    content: [
      {
        type: "text",
        text: typeof data === "string" ? data : JSON.stringify(data),
      },
    ],
  });
}
function serve(...results: unknown[]) {
  const fn = vi.fn<typeof fetch>(async () => {
    const x = results.shift();
    if (x instanceof Error) throw x;
    return x instanceof Response ? x : reply(x);
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}
const run = () => review("Make a poster.", "General");
it("separates malformed and invented items and checks the valid one", async () => {
  const fn = serve(
    { items: [{}, good, { key: "budget", quote: "$4" }] },
    { checks: [verdict] },
  );
  const result = await run();
  expect(result.items).toHaveLength(1);
  expect(result.rejected.map((r) => r.reason)).toEqual([
    "Badly formed",
    "Quote not in the message",
  ]);
  for (const [, o] of fn.mock.calls)
    expect(JSON.parse(String(o?.body)).output_config.format.type).toBe(
      "json_schema",
    );
});
it("accepts prefaced JSON, a missing partial flag and long reasons", async () => {
  serve("Here is the output.\n" + JSON.stringify({ items: [good] }), {
    checks: [{ id: 0, verdict: "uncertain", reason: "x".repeat(300) }],
  });
  expect((await run()).items[0].reason.length).toBeLessThanOrEqual(200);
});
it("handles over 40 candidates without trimming quotations", async () => {
  const items = Array.from({ length: 41 }, (_, i) => ({
    key: "other",
    quote: "Tag " + i + ".",
  }));
  items.push({ key: "other", quote: "x".repeat(620) });
  serve({ items }, { checks: items.map((_, id) => ({ ...verdict, id })) });
  const result = await review(items.map((x) => x.quote).join(" "), "General");
  expect(result.items).toHaveLength(42);
  expect(result.items.at(-1)?.quote.length).toBe(620);
});
it("rejects truncation even with valid JSON", async () => {
  serve(reply({ items: [good] }, "max_tokens"), { checks: [verdict] });
  await expect(run()).rejects.toMatchObject({ code: "bad_output" });
});
it.each(
  [[], [verdict, verdict], [{ ...verdict, id: 11 }]].map((checks) => ({
    checks,
  })),
)("fails closed on a mismatched audit %j", async ({ checks }) => {
  serve({ items: [good] }, { checks });
  await expect(run()).rejects.toMatchObject({ code: "context_failed" });
});
it("shares one retry across both passes", async () => {
  const fn = serve(
    new TypeError("network"),
    { items: [good] },
    new Response(null, { status: 503 }),
    { checks: [verdict] },
  );
  await expect(run()).rejects.toMatchObject({ code: "busy" });
  expect(fn).toHaveBeenCalledTimes(3);
});
it("accepts a one-sentence preface on the same line, without accepting truncated objects", async () => {
  serve("Here are the results. " + JSON.stringify({ items: [good] }), {
    checks: [verdict],
  });
  expect((await run()).items[0]).toMatchObject({ quote: "poster" });
  serve('{"items":[{"key":"type","quote":"poster"}]');
  await expect(run()).rejects.toMatchObject({ code: "bad_output" });
});
