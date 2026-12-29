import { it, expect, vi, afterEach } from "vitest";
import { local, verify, summarize, draft, detect } from "../lib/engine";
import { analyze } from "../lib/ai";
import { POST } from "../app/api/analyze/route";
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
const cases = [
  ["Build a modern website quickly", "website", "Confirmed"],
  ["Build a modern website quickly", "quickly", "Unclear"],
  ["Maybe online ordering too.", "online ordering", "Unclear"],
  ["No login needed.", "No login needed", "Excluded"],
  ["Our previous website had a chatbot.", "chatbot", "Unclear"],
  ["Could you add a contact form?", "contact form", "Unclear"],
  ["Include checkout if we have time.", "checkout", "Unclear"],
  ["We need a blog. Actually remove the blog.", "blog", "Unclear"],
  ["Our budget is ₹40,000.", "Our budget is ₹40,000", "Confirmed"],
  ["Deadline is 12 January.", "Deadline is 12 January", "Confirmed"],
  [
    "My cousin will send the photos.",
    "My cousin will send the photos",
    "Confirmed",
  ],
  ["Add a menu page and a contact form.", "menu page", "Confirmed"],
];
it.each(cases)("%s → %s %s", (text, quote, status) => {
  expect(local(text, "Website")).toContainEqual(
    expect.objectContaining({ quote, status }),
  );
});
it("rejects invented evidence", () =>
  expect(
    verify("quickly", [
      { key: "deadline", quote: "two weeks", verdict: "explicit" },
    ]),
  ).toEqual([]));
it("uses exact offsets after emoji", () => {
  const text = "🍞 Need a website. Add a menu page. Nice chatting.";
  const rows = local(text, "Website");
  for (const i of rows) expect(text.slice(i.start, i.end)).toBe(i.quote);
  const result = summarize(text, "Website", rows);
  expect(result.unused.join(" ")).toContain("Nice chatting");
  expect(result.open.map((o) => o.key)).toContain("pages");
  expect(draft(text, "Website", rows).questions.split("\n")).toHaveLength(5);
});
it("has 7 and 10 distinct decisions", () => {
  expect(summarize("", detect("logo"), []).open).toHaveLength(7);
  expect(summarize("", detect("website"), []).open).toHaveLength(10);
});
function mock(...calls: unknown[]) {
  vi.stubEnv("AI_PROVIDER", "anthropic");
  vi.stubEnv("ANTHROPIC_API_KEY", "fake");
  const fetch = vi.fn(async () =>
    Response.json({ content: [{ text: JSON.stringify(calls.shift()) }] }),
  );
  vi.stubGlobal("fetch", fetch);
  return fetch;
}
it("checks context and rejects fabricated quotes before the second call", async () => {
  const fetch = mock(
    {
      items: [
        { key: "type", quote: "website" },
        { key: "budget", quote: "$50" },
      ],
    },
    { checks: [{ id: 0, verdict: "explicit", reason: "", partial: false }] },
  );
  const rows = await analyze("Need a website", "Website");
  expect(rows).toHaveLength(1);
  expect(rows[0].status).toBe("Confirmed");
  expect(JSON.stringify(fetch.mock.calls[1])).not.toContain("$50");
});
it("does not confirm if a verdict is missing", async () => {
  mock({ items: [{ key: "type", quote: "logo" }] }, { checks: [] });
  expect((await analyze("Need a logo", "General"))[0].status).toBe("Unclear");
});
it("rejects malformed data", async () => {
  mock({ items: [{}] });
  await expect(analyze("hello", "General")).rejects.toThrow();
});
it("rejects oversized messages before calling AI", async () => {
  vi.stubEnv("ANTHROPIC_API_KEY", "fake");
  const fetch = mock();
  expect(
    (
      await POST(
        new Request("https://example.org", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: "x".repeat(4001), template: "General" }),
        }),
      )
    ).status,
  ).toBe(400);
  expect(fetch).not.toHaveBeenCalled();
});
it("does not confuse maybe or marketing with a month", () => {
  const rows = local(
    "Maybe online ordering for a marketing website.",
    "Website",
  );
  expect(rows.some((i) => i.key === "deadline")).toBe(false);
  expect(local("Launch by May 12.", "Website")[0].status).toBe("Confirmed");
});
it("flags both conflicting budgets", () => {
  const rows = local("Budget is ₹500. Budget is ₹900.", "General");
  expect(rows.map((i) => i.status)).toEqual(["Unclear", "Unclear"]);
});
it("keeps optional items out of deliverables", () => {
  const text =
    "Need a website. Add a contact form. Maybe online ordering. No login.";
  const { brief } = draft(text, "Website", local(text, "Website"));
  expect(brief).toContain("☐ contact form");
  expect(brief).not.toContain("☐ online ordering");
  expect(brief).not.toContain("☐ login");
});
