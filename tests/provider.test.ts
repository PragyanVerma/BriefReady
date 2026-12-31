import { it, expect, vi, beforeEach, afterEach } from "vitest";
import { provider, ask } from "../lib/provider";
import { POST } from "../app/api/analyze/route";
beforeEach(() => {
  vi.stubEnv("AI_PROVIDER", "adaption");
  vi.stubEnv("ADAPTION_API_KEY", "test-placeholder");
  vi.stubEnv("ADAPTION_MODEL", "gemma-4-31b-it");
  vi.stubEnv("ANTHROPIC_API_KEY", "never-send");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it("passes only the configured credential and checks both Adaption responses", async () => {
  const chat = (data: unknown) =>
    Response.json({
      choices: [
        { finish_reason: "stop", message: { content: JSON.stringify(data) } },
      ],
    });
  const fn = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      chat({ items: [{ key: "features", quote: "No login" }] }),
    )
    .mockResolvedValueOnce(
      chat({
        checks: [
          {
            id: 0,
            verdict: "excluded",
            reason: "Explicit exclusion",
            partial: false,
          },
        ],
      }),
    );
  vi.stubGlobal("fetch", fn);
  const res = await POST(
    new Request("https://example.org", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: "No login.", template: "Website" }),
    }),
  );
  expect(res.status).toBe(200);
  expect((await res.json()).findings[0]).toMatchObject({
    quote: "No login",
    status: "Confirmed",
    kind: "exclusion",
    span: { start: 0, end: 8 },
  });
  expect(fn).toHaveBeenCalledTimes(2);
  for (const [url, opts] of fn.mock.calls) {
    expect(url).toBe(
      "https://api.prod.adaptionlabs.ai/api/v1/chat/completions",
    );
    expect(opts?.headers).toMatchObject({
      authorization: "Bearer test-placeholder",
    });
    expect(JSON.stringify(opts)).not.toContain("never-send");
    expect(JSON.parse(String(opts?.body))).not.toHaveProperty("tools");
    expect(JSON.parse(String(opts?.body))).not.toHaveProperty("tool_choice");
    expect(JSON.parse(String(opts?.body))).toMatchObject({
      store: false,
      response_format: { type: "json_schema", json_schema: { strict: true } },
      model: "gemma-4-31b-it",
    });
  }
});
it("does not switch to another available key or an agent stack", () => {
  vi.stubEnv("ADAPTION_MODEL", "stack/example");
  expect(provider()).toBeNull();
  vi.stubEnv("ADAPTION_MODEL", "");
  vi.stubEnv("ADAPTION_API_KEY", "");
  expect(provider()).toBeNull();
});
it("rejects incomplete JSON responses even if they contain parseable text", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({ status: "incomplete", output_text: '{"items":[]}' }),
    ),
  );
  await expect(ask("test", {})).rejects.toThrow();
});
it("never retries a quota failure", async () => {
  const fn = vi.fn(async () => new Response(null, { status: 429 }));
  vi.stubGlobal("fetch", fn);
  await expect(ask("test", {})).rejects.toThrow();
  expect(fn).toHaveBeenCalledTimes(1);
});
it("retries one transient error without switching providers", async () => {
  const fn = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(
      Response.json({ status: "completed", output_text: '{"ok":true}' }),
    );
  vi.stubGlobal("fetch", fn);
  expect(await ask("test", {})).toEqual({ ok: true });
  expect(fn).toHaveBeenCalledTimes(2);
  expect(fn.mock.calls[0][0]).toEqual(fn.mock.calls[1][0]);
});

it("preserves the unstructured benchmark path without enabling memory or tools", async () => {
  const fn = vi.fn<typeof fetch>().mockResolvedValue(
    Response.json({
      status: "completed",
      output: [
        { type: "reasoning" },
        {
          type: "message",
          content: [{ type: "output_text", text: '{"ok":true}' }],
        },
      ],
    }),
  );
  vi.stubGlobal("fetch", fn);
  expect(await ask("test", {})).toEqual({ ok: true });
  expect(fn.mock.calls[0][0]).toBe(
    "https://api.prod.adaptionlabs.ai/api/v1/responses",
  );
  expect(JSON.parse(String(fn.mock.calls[0][1]?.body))).toMatchObject({
    store: false,
    agentic_memory: false,
    self_improvement: false,
    tools: [],
  });
});
it("returns stage times and usage without message text or headers", async () => {
  const chat = (value: unknown) =>
    Response.json({
      usage: { prompt_tokens: 201, completion_tokens: 45, total_tokens: 246 },
      choices: [
        { finish_reason: "stop", message: { content: JSON.stringify(value) } },
      ],
    });
  const send = vi
    .fn()
    .mockResolvedValueOnce(chat({ items: [{ key: "type", quote: "logo" }] }))
    .mockResolvedValueOnce(
      chat({
        checks: [{ id: 0, verdict: "explicit", reason: "", partial: false }],
      }),
    );
  vi.stubGlobal("fetch", send);
  const r = await POST(
    new Request("https://example.org", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "I need a logo.", template: "General" }),
    }),
  );
  expect(r.headers.get("server-timing")).toMatch(
    /^extract;dur=\d+, audit;dur=\d+/,
  );
  expect(r.headers.get("x-brief-attempts")).toBe("2");
  expect(r.headers.get("x-brief-input")).toBe("402");
  expect(r.headers.get("x-brief-output")).toBe("90");
  expect(JSON.stringify([...r.headers])).not.toMatch(/logo|placeholder|Bearer/);
});
it("stops before sending a cancelled request", async () => {
  const send = vi
    .fn()
    .mockRejectedValue(new DOMException("aborted", "AbortError"));
  vi.stubGlobal("fetch", send);
  const r = await POST(
    new Request("https://example.org", {
      method: "POST",
      signal: AbortSignal.abort(),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "A brief", template: "General" }),
    }),
  );
  expect(r.status).toBe(504);
  expect(send).not.toHaveBeenCalled();
});
