import { it, expect } from "vitest";
import { development } from "./development";
import { messages } from "./messages";
import { templates } from "../lib/engine";
it("uses the eight specified hand messages and four public pilot cases", () => {
  expect(development).toHaveLength(12);
  expect(development.slice(0, 8).map((d) => d.text)).toEqual(messages.slice(1));
  expect(new Set(development.map((d) => d.text)).size).toBe(12);
  for (const d of development) {
    for (const { anchor, start } of d.facts)
      expect(d.text.slice(start, start + anchor.length)).toBe(anchor);
    expect(new Set(d.missing).size).toBe(d.missing.length);
    for (const k of d.missing) expect(templates[d.template]).toContain(k);
  }
});
