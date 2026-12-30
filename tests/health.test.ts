import { afterEach, expect, it, vi } from "vitest";
import { GET } from "../app/api/health/route";
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
it.each([
  ["local", "demo", true, false],
  ["adaption", "demo", false, false],
  ["adaption", " ", true, false],
  ["adaption", "bad/model", true, false],
  ["adaption", "demo", true, true],
  ["anthropic", "demo", true, true],
] as const)(
  "reports only setup for %s / %s / credential present %s",
  async (name, model, present, expected) => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    vi.stubEnv("AI_PROVIDER", name);
    const prefix = name.toUpperCase();
    vi.stubEnv(prefix + "_MODEL", model);
    vi.stubEnv(prefix + "_API_KEY", present ? crypto.randomUUID() : undefined);
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(await response.json()).toStrictEqual({ aiConfigured: expected });
    expect(fetch).not.toHaveBeenCalled();
  },
);
