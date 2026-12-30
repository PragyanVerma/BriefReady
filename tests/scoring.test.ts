import { expect, it } from "vitest";
import { score, summary, credits, type Prediction } from "./scoring";
import type { Example } from "./development";
const text = "Build a menu and contact form. No ads.";
const ref: Example = {
  text,
  template: "Website",
  facts: ["menu", "contact form"].map((anchor) => ({
    anchor,
    start: text.indexOf(anchor),
    excluded: false,
  })),
  missing: ["budget", "approval"],
};
const pred = (quote: string, excluded = false): Prediction => ({
  quote,
  start: text.indexOf(quote),
  excluded,
});
it("charges for invented, duplicated and wrong-polarity requirements even within a field", () => {
  const a = score(
    ref,
    [pred("menu"), pred("contact form"), pred("chatbot")],
    ["budget", "features"],
  );
  expect(a.confirmed).toEqual({ hit: 2, extra: 1, miss: 0 });
  expect(a.quotes).toEqual([2, 3]);
  expect(a.missing).toEqual({ hit: 1, extra: 1, miss: 1 });
  expect(
    score(ref, [pred("menu"), pred("menu"), pred("contact form", true)], [])
      .confirmed,
  ).toEqual({ hit: 1, extra: 2, miss: 1 });
});
it("matches one prediction at most once and rejects incorrect offsets", () => {
  expect(score(ref, [pred("menu and contact form")], []).confirmed.hit).toBe(1);
  expect(
    score(ref, [pred("menu and contact form"), pred("menu")], []).confirmed.hit,
  ).toBe(2);
  expect(score(ref, [{ ...pred("menu"), start: 0 }], []).quotes).toEqual([
    0, 1,
  ]);
});
it("counts failed calls as misses and computes latency and cost only from available data", () => {
  const a = summary(
    [2, 4, 5, 7].map((ms) => ({
      ...score(ref, [], []),
      ms,
      error: ms === 2 ? "timeout" : null,
      cost: null,
      tokens: 0,
      calls: 1,
    })),
  );
  expect(a).toMatchObject({
    medianMs: 4.5,
    maxMs: 7,
    failures: 1,
    averageCredits: null,
    confirmed: { miss: 8 },
  });
  expect(
    credits(
      { input: 100, output: 20, cached: 50, priced: 1, calls: 1 },
      "adaption",
      "gemma-4-31b-it",
    ),
  ).toBeCloseTo(0.0000138, 8);
  expect(
    credits(
      { input: 100, output: 20, cached: 50, priced: 1, calls: 2 },
      "adaption",
      "gemma-4-31b-it",
    ),
  ).toBeNull();
});
