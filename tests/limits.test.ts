import { beforeEach, afterEach, vi, it, expect } from "vitest";
import { provider } from "../lib/provider";
import { POST } from "../app/api/analyze/route";
beforeEach(() => {
  vi.stubEnv("AI_DAILY_LIMIT", "2");
  vi.stubEnv("AI_PROVIDER", "anthropic");
  vi.stubEnv("ANTHROPIC_API_KEY", "test-placeholder");
  vi.stubEnv("ANTHROPIC_MODEL", "test-model");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({
        stop_reason: "end_turn",
        content: [{ type: "text", text: '{"items":[]}' }],
      }),
    ),
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
function query(ip: string) {
  return POST(
    new Request("https://example.org", {
      method: "POST",
      headers: { "content-type": "application/json", "x-real-ip": ip },
      body: JSON.stringify({ text: "What do I need?", template: "Auto" }),
    }),
  );
}
it.each(["AI_PROVIDER", "ANTHROPIC_MODEL", "ANTHROPIC_API_KEY"])(
  "requires explicit %s",
  async (name) => {
    vi.stubEnv(name, " ");
    expect(provider()).toBeNull();
    expect(await (await query("test")).json()).toMatchObject({
      ok: false,
      error: { code: "not_configured" },
    });
    expect(fetch).not.toHaveBeenCalled();
  },
);
it("requires a specific hosted Adaption model", () => {
  vi.stubEnv("AI_PROVIDER", "adaption");
  vi.stubEnv("ADAPTION_API_KEY", "test-placeholder");
  vi.stubEnv("ADAPTION_MODEL", "");
  expect(provider()).toBeNull();
});
it("caps total attempts across clients and resets at midnight UTC", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-29T23:59:00Z"));
  expect((await query("a")).status).toBe(200);
  expect((await query("b")).status).toBe(200);
  expect((await query("c")).status).toBe(429);
  expect(fetch).toHaveBeenCalledTimes(2);
  vi.advanceTimersByTime(61000);
  expect((await query("c")).status).toBe(200);
});
it("keeps the per-client minute limit independent", async () => {
  vi.stubEnv("AI_DAILY_LIMIT", "50");
  for (let i = 0; i < 6; i++) expect((await query("z")).status).toBe(200);
  expect((await query("z")).status).toBe(429);
  expect((await query("other")).status).toBe(200);
});
