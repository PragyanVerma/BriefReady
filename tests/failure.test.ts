import { expect, it, vi, afterEach } from "vitest";
import { local, draft } from "../lib/engine";
import { POST } from "../app/api/analyze/route";
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
it.each([
  "login nahi chahiye",
  "We opened on 12 March 2019",
  "Our current website cost ₹80,000",
  "Our prior portal cost $700",
  "Launch by 20 June",
  "Add a gallery",
])("keyword suggestions are never commitments: %s", (text) => {
  const rows = local(text, "Website");
  expect(rows.length).toBeGreaterThan(0);
  for (const r of rows)
    expect(r).toMatchObject({
      status: "Unclear",
      reason: "Found by keyword. Not checked for meaning.",
    });
  expect(draft(text, "Website", rows).brief).not.toContain("☐");
});
it.each(["not_configured", "timeout", "busy", "context_failed"])(
  "returns only a safe error for %s",
  async (code) => {
    vi.stubEnv(
      "AI_PROVIDER",
      code === "not_configured" ? "local" : "anthropic",
    );
    vi.stubEnv("ANTHROPIC_MODEL", "mock-model");
    vi.stubEnv("ANTHROPIC_API_KEY", "test-placeholder");
    const mock = vi.fn(async () => {
      if (code === "timeout") throw new DOMException("", "TimeoutError");
      if (code === "context_failed")
        return Response.json({
          stop_reason: "end_turn",
          content: [
            {
              type: "text",
              text: '{"items":[{"key":"type","quote":"logo","sentence":"A logo."}]}',
            },
          ],
        });
      return new Response(null, { status: 503 });
    });
    vi.stubGlobal("fetch", mock);
    const res = await POST(
      new Request("https://example.org", {
        method: "POST",
        headers: { "content-type": "application/json", "x-real-ip": code },
        body: JSON.stringify({ text: "A logo.", template: "Auto" }),
      }),
    );
    expect(res.ok).toBe(false);
    expect(await res.json()).toEqual({
      ok: false,
      contract: "1.0",
      error: { code, message: expect.any(String), retry: true },
    });
    if (code === "not_configured") expect(mock).not.toHaveBeenCalled();
  },
);
