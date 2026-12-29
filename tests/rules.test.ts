import { it, expect } from "vitest";
import { verify, local } from "../lib/engine";
it.each([
  "My friend loved the logo.",
  "Our neighbour was happy with the menu you printed.",
])("leaves past compliments to context", (text) => {
  expect(
    verify(text, [{ key: "other", quote: text, verdict: "irrelevant" }]),
  ).toEqual([]);
});
it("keeps genuine requests even with incidental praise or an opening", () => {
  expect(
    local("My friend loved the logo.", "General").map((r) => r.quote),
  ).toContain("logo");
  expect(local("The shop opens.", "Website").map((r) => r.quote)).toContain(
    "shop",
  );
  for (const text of [
    "My friend will send photos",
    "I need a gallery of loved ones",
  ])
    expect(
      verify(text, [{ key: "other", quote: text, verdict: "explicit" }])[0]
        .status,
    ).toBe("Confirmed");
});
