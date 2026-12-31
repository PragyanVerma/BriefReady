import { describe, it, expect } from "vitest";
import { detect, draft, verify, type Key, type Proposal } from "../lib/engine";
import { reconcile } from "../lib/evidence";
type Example = [string, string, string, Key?];
const cases: Example[] = [
  ["We want a website without ads.", "website", "Confirmed", "type"],
  [
    "Build an e-commerce website with no customer login.",
    "customer login",
    "Excluded",
  ],
  [
    "I need a website but I don't need online payments.",
    "online payments",
    "Excluded",
  ],
  [
    "The website should support Hindi and English without requiring users to register.",
    "Hindi and English",
    "Confirmed",
  ],
  [
    "Build a mobile app without advertisements or in-app purchases.",
    "in-app purchases",
    "Excluded",
  ],
  [
    "I don't want a website. I need a mobile application.",
    "website",
    "Excluded",
    "type",
  ],
  ["No login for customers, only for staff.", "only for staff", "Confirmed"],
  ["We need a website, not a mobile app.", "website", "Confirmed", "type"],
  [
    "We need not only a website but also a mobile app.",
    "website",
    "Confirmed",
    "type",
  ],
  ["We don't have a budget yet.", "budget", "Unclear", "budget"],
  [
    "We don't know whether we need online payments.",
    "online payments",
    "Unclear",
  ],
  [
    "Don't remove the existing contact form.",
    "existing contact form",
    "Confirmed",
  ],
  [
    "Our old website had no payment gateway. The new website must support online payments.",
    "online payments",
    "Confirmed",
  ],
  [
    "Build a website without ads, but include promotional banners for our own products.",
    "promotional banners",
    "Confirmed",
  ],
  [
    "I want a free website with no costs. I need paid premium hosting, a paid domain and a third-party payment gateway.",
    "website",
    "Confirmed",
    "type",
  ],
  ["Do not include a forum, but include a directory.", "forum", "Excluded"],
  ["Never show tracking pixels.", "tracking pixels", "Excluded"],
  ["No need for a map.", "map", "Excluded"],
  ["Allow all downloads except archives.", "archives", "Excluded"],
  ["We need neither analytics nor cookies.", "cookies", "Excluded"],
  ["Use a map, skip the video and add directions.", "directions", "Confirmed"],
  [
    "The new website must not require an account.",
    "website",
    "Confirmed",
    "type",
  ],
  ["The site should not include ads.", "ads", "Excluded"],
  ["Only staff may access reports.", "staff", "Confirmed"],
  ["We are not sure whether to remove the gallery.", "gallery", "Unclear"],
  ["Please do not exclude the footer.", "footer", "Confirmed"],
  ["Build a website and exclude comments.", "comments", "Excluded"],
  ["We cannot decide whether to remove the blog.", "blog", "Unclear"],
];
describe("requirement scope", () => {
  it.each(cases)("%s — %s", (text, quote, status, key = "features") => {
    const verdict: Proposal["verdict"] =
      status === "Unclear" || status === "Excluded" ? "excluded" : "explicit";
    const [item] = verify(text, [{ key, quote, verdict }]);
    expect(item?.status).toBe(status);
    expect(text.slice(item.start, item.end)).toBe(item.quote);
  });
  it("does not switch to an excluded project", () =>
    expect(detect(cases[5][0])).toBe("General"));
  it("does not let a spurious AI exclusion borrow another target’s negative marker", () => {
    expect(
      verify(cases[0][0], [
        { key: "type", quote: "website", verdict: "excluded" },
      ])[0].status,
    ).toBe("Unclear");
  });
  it("keeps an unresolved polarity out of scope", () => {
    expect(
      verify("I don't think we should skip the gallery.", [
        { key: "features", quote: "gallery", verdict: "excluded" },
      ])[0].status,
    ).toBe("Unclear");
  });
  it("splits coordinated exclusions and preserves the independent task", () => {
    const text = "Create a mobile app without analytics or popups.";
    const candidates = reconcile(text, "General", [
      {
        key: "type",
        quote: "mobile app without analytics or popups",
        sentence: text,
      },
    ]);
    const items = verify(
      text,
      candidates.map((c) => ({
        ...c,
        verdict: c.key === "type" ? "explicit" : "excluded",
      })),
    );
    expect(items.map((i) => i.status)).toEqual([
      "Confirmed",
      "Excluded",
      "Excluded",
    ]);
    const brief = draft(text, "General", items).brief;
    expect(brief).toContain("☐ mobile app");
    expect(brief.split("EXCLUSIONS")[0]).not.toMatch(/analytics|popups/);
    expect(brief.split("EXCLUSIONS")[1]).toMatch(/analytics[\s\S]*popups/);
  });
});
it.each(["no costs", "no additional fees", "zero charges"])(
  "identifies plural expense constraints: %s",
  (limit) => {
    const text = "Build a portal with " + limit + ". We require paid hosting.";
    const items = verify(text, [
      { quote: limit, key: "budget", verdict: "explicit" },
      { quote: "paid hosting", key: "hosting", verdict: "explicit" },
    ]);
    expect(items[0].reason).toMatch(/possible cost conflict/i);
    expect(items[1].status).toEqual("Confirmed");
    expect(draft(text, "Website", items).questions).toContain("who would pay");
  },
);
it("keeps the shared object readable in the checklist without altering source spans", () => {
  const text = "No downloads for guests, only for members.";
  const rows = verify(text, [
    { quote: "No downloads for guests", key: "features", verdict: "excluded" },
    { quote: "only for members", key: "features", verdict: "explicit" },
  ]);
  expect(draft(text, "Website", rows).brief).toContain(
    "☐ downloads only for members",
  );
  expect(rows[1].quote).toBe("only for members");
});
it("never treats an exception to a prohibition as another prohibition", () => {
  const text = "No messages except alerts.";
  const rows = verify(text, [
    { quote: "alerts", key: "features", verdict: "excluded" },
  ]);
  expect(rows[0].status).toBe("Unclear");
});
it("keeps a new coordinated positive phrase independent", () => {
  const text = "Build a directory without ratings and with a map.";
  expect(
    verify(text, [{ quote: "a map", key: "features", verdict: "explicit" }])[0]
      .status,
  ).toBe("Confirmed");
});
it("preserves corrections when explicit page counts arrive under functionality", () => {
  const text = "Build four pages. Actually make that six pages. No shop.";
  const rows = reconcile(text, "Website", [
    { key: "features", quote: "four pages" },
    { key: "features", quote: "six pages" },
    { key: "features", quote: "No shop" },
  ]);
  const result = verify(
    text,
    rows.map((r) => ({
      ...r,
      verdict: r.quote === "No shop" ? "excluded" : "explicit",
    })),
  );
  expect(result.map((i) => i.quote)).toEqual(["six pages", "No shop"]);
  expect(result[0].replaces?.quote).toBe("four pages");
});
it("does not add a second type for a subject referring to the same project", () => {
  const rows = reconcile(
    "Build an e-commerce website. The website must not require registration.",
    "Website",
    [{ key: "type", quote: "e-commerce website" }],
  );
  expect(rows.filter((r) => r.key === "type")).toHaveLength(1);
});
