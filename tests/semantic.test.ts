import { it, expect } from "vitest";
import { inspectRelease } from "./semantic";
import { development } from "./development";
import { assemble } from "../lib/result";
import { createDraft, formatBrief } from "../lib/brief";
import type { Key } from "../lib/engine";
function fixture(index: number, rows: [Key, string, boolean?][]) {
  const ref = development[index];
  const a = assemble(
    ref.text,
    ref.template,
    rows.map(([key, quote, excluded]) => {
      const start = ref.text.indexOf(quote);
      return {
        key,
        quote,
        status: excluded ? "Excluded" : "Confirmed",
        start,
        end: start + quote.length,
        reason: "",
      };
    }),
    [],
    "ai",
  );
  return { ref, a, copy: formatBrief(createDraft(ref.text, a)) };
}
it("does not award 6/6 to the contradictory live clinic brief", () => {
  const { ref, a, copy } = fixture(4, [
    ["type", "5 page site"],
    ["other", "clinic"],
    ["pages", "Actually make that 7"],
    ["budget", "Rs. 40,000"],
    ["features", "About page"],
    ["features", "blog"],
  ]);
  const r = inspectRelease(ref, a, copy);
  expect(r.confirmed.hit).toBeLessThan(6);
  expect(r.corrections).toEqual([0, 1]);
  expect(r.contradiction).toBe(true);
  expect(r.exportOK).toBe(false);
});
it("counts different facts in one exact phrase and charges extras for duplicates", () => {
  const { ref, a, copy } = fixture(1, [
    ["type", "90 second video"],
    ["deliverables", "square for Instagram"],
    ["type", "90 second video"],
  ]);
  const r = inspectRelease(ref, a, copy);
  expect(r.confirmed).toEqual({ hit: 4, miss: 3, extra: 1 });
  expect(r.exportOK).toBe(false);
});
it("flags an assigned photographer under other, a reversed exclusion and invented export tasks", () => {
  const { ref, a, copy } = fixture(5, [
    ["other", "take them"],
    ["features", "login for customers"],
  ]);
  expect(inspectRelease(ref, a, copy + "\n☐ Invented store")).toMatchObject({
    confirmed: { hit: 0, extra: 2 },
    exclusions: [0, 1],
    exportOK: false,
  });
});
it("rejects an incorrect span, an invented deadline and stale scope even in edited output", () => {
  const { ref, a, copy } = fixture(10, [["deadline", "12 July 2027"]]);
  a.findings[0].span.start = 0;
  const r = inspectRelease(ref, a, copy.replace("12 July", "14 July"));
  expect(r.quotes).toEqual([0, 1]);
  expect(r.exportOK).toBe(false);
});
it("rejects a compound product filed as background and a missing decision", () => {
  const { ref, a, copy } = fixture(5, [
    ["other", "Online store for my sarees"],
  ]);
  const score = inspectRelease(ref, a, copy);
  expect(score.confirmed.hit).toBe(1);
  expect(score.exportOK).toBe(false);
});
