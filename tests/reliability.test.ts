import { expect, it, vi, afterEach } from "vitest";
import { verify, summarize, draft, type Proposal } from "../lib/engine";
import { review } from "../lib/ai";
import { assemble, toItems } from "../lib/result";
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
function audited(items: unknown[], uncertain = "") {
  vi.stubEnv("AI_PROVIDER", "adaption");
  vi.stubEnv("ADAPTION_MODEL", "mock");
  vi.stubEnv("ADAPTION_API_KEY", "test-placeholder");
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url, opts) => {
      const input = JSON.parse(JSON.parse(opts.body).messages[1].content);
      const result = input.items
        ? {
            checks: input.items.map((x: { id: number; quote: string }) => ({
              id: x.id,
              verdict: x.quote === uncertain ? "uncertain" : "explicit",
              reason: "",
              partial: false,
              question: "",
            })),
          }
        : { items };
      return Response.json({
        choices: [
          {
            finish_reason: "stop",
            message: { content: JSON.stringify(result) },
          },
        ],
      });
    }),
  );
}
it("uses unique original spans despite bad sentence hints and preserves UTF-16 coordinates", async () => {
  const text = "📦 We need inventory\t  reports.\r\nInclude live alerts.";
  audited([
    {
      key: "features",
      quote: "inventory reports",
      sentence: "We need inventory reports",
    },
    { key: "features", quote: "live alerts", sentence: "Include live alerts!" },
    { key: "features", quote: "stock forecasts" },
  ]);
  const { items, rejected } = await review(text, "Website");
  expect(rejected).toHaveLength(1);
  expect(items.map((i) => text.slice(i.start, i.end))).toEqual([
    "inventory\t  reports",
    "live alerts",
  ]);
  expect(items.every((i) => i.status === "Confirmed")).toBe(true);
});
it("does not pick the first of multiple occurrences when a hint is wrong", () => {
  expect(
    verify("No alerts. Add alerts.", [
      {
        key: "features",
        quote: "alerts",
        sentence: "alerts",
        verdict: "explicit",
      },
    ])[0].status,
  ).toBe("Unclear");
});
it("recovers omissions as evidence for audit, never as automatic commitments", async () => {
  const text =
    "We are building a website for a coffee roaster. The owner wants subscriptions and order history. Shoppers should be able to reschedule pickups.";
  audited(
    [
      { key: "other", quote: "coffee roaster" },
      {
        key: "features",
        quote: "subscriptions",
        sentence: "Owner wants subscriptions",
      },
    ],
    "order history",
  );
  const { items } = await review(text, "Website");
  expect(
    items.filter((i) => i.status === "Confirmed").map((i) => i.quote),
  ).toEqual([
    "website",
    "coffee roaster",
    "subscriptions",
    "reschedule pickups",
  ]);
  expect(items.find((i) => i.quote === "order history")?.status).toBe(
    "Unclear",
  );
});
it("keeps separate features when reducing redundant product context", async () => {
  const text =
    "I need a website for my company. Include wishlists and saved searches.";
  audited([
    { key: "type", quote: "website" },
    { key: "other", quote: "website for my company" },
    { key: "features", quote: "wishlists" },
    { key: "features", quote: "saved searches" },
  ]);
  const { items } = await review(text, "Website");
  expect(items.map((i) => i.quote)).toEqual([
    "website",
    "wishlists",
    "saved searches",
  ]);
  const result = assemble(text, "Website", items, [], "ai");
  expect(result.decisions.find((d) => d.key === "features")?.status).not.toBe(
    "Missing",
  );
  expect(draft(text, "Website", toItems(result)).questions).toMatch(
    /additional/i,
  );
});
it("distinguishes independent mobile gaps from generic goals", () => {
  const text = "A mobile app to increase sales.";
  const items = verify(text, [
    { key: "type", quote: "mobile app", verdict: "explicit" },
    { key: "audience", quote: "increase sales", verdict: "uncertain" },
  ] as Proposal[]);
  const { missing } = summarize(text, "General", items);
  expect(missing).toEqual(
    expect.arrayContaining([
      "Core features",
      "Target platform",
      "Business type",
      "Target audience",
      "Budget",
      "Deadline",
    ]),
  );
});
it("audits independent capabilities even when the model returns a combined list", async () => {
  const text = "We require saved filters and offline access.";
  audited([{ key: "features", quote: "saved filters and offline access" }]);
  expect((await review(text, "Website")).items.map((i) => i.quote)).toEqual([
    "saved filters",
    "offline access",
  ]);
});
it("does not split a qualified alternative into two commitments", async () => {
  const text = "We require a poster or a banner.";
  audited(
    [{ key: "deliverables", quote: "a poster or a banner" }],
    "a poster or a banner",
  );
  const { items } = await review(text, "General");
  expect(items).toHaveLength(1);
  expect(items[0].status).toBe("Unclear");
});
it("asks the context checker to distinguish existing assets from prohibited work", async () => {
  const text =
    "We already have all images and written descriptions. Build a website.";
  audited([{ key: "type", quote: "website" }]);
  const r = await review(text, "Website");
  const body = JSON.parse(String(vi.mocked(fetch).mock.calls[1][1]?.body));
  expect(body.messages[0].content).toMatch(/existing assets.*explicit/i);
  expect(
    r.items
      .filter((i) => i.key === "images" || i.key === "text")
      .map((i) => i.status),
  ).toEqual(["Confirmed", "Confirmed"]);
});
