import { expect, it } from "vitest";
import { assemble } from "../lib/result";
import { createDraft, editLine, formatBrief, newLine } from "../lib/brief";
const text = "A website. No chat. Maybe calls.";
const result = assemble(
  text,
  "Website",
  [
    {
      key: "type",
      quote: "website",
      start: 2,
      end: 9,
      status: "Confirmed",
      reason: "",
    },
    {
      key: "features",
      quote: "No chat",
      start: 11,
      end: 18,
      status: "Excluded",
      reason: "",
    },
    {
      key: "features",
      quote: "Maybe calls",
      start: 20,
      end: 31,
      status: "Unclear",
      reason: "Tentative",
    },
  ],
  [],
  "ai",
);
it("keeps the supplier, wording and check independent", () => {
  const doc = createDraft(text, result);
  const row = doc.lines[0];
  expect(formatBrief(doc)).toContain("website [Client's words]");
  const edited = editLine(row, "Site");
  expect(edited).toMatchObject({
    quote: "website",
    source: "client",
    edited: true,
    checkedByUser: false,
  });
  const extra = {
    ...editLine(newLine("x", "Deliverables"), "Extra shop"),
    checkedByUser: true,
  };
  expect(extra).toMatchObject({ quote: null, source: "user" });
  const exported = formatBrief({
    ...doc,
    lines: [edited, extra, ...doc.lines.slice(1)],
  });
  expect(exported).toContain("Site [Edited by you]");
  expect(exported).toContain("☑ Extra shop [Added by you · Checked by you]");
  expect(exported.match(/^[☑☐].+$/gm)).toHaveLength(1);
  expect(exported).toContain("NOT INCLUDED");
  expect(exported).toContain("TO BE CONFIRMED");
  expect(exported).toContain("Budget");
});
import { changeFinding, passageAction, removeLine } from "../lib/review";
it("reopens a removed source and keeps manually used text tentative", () => {
  const doc = createDraft(text, result);
  const removed = removeLine(doc, "f1");
  expect(removed.result.passages[0].state).toBe("Not reviewed yet");
  expect(removed.result.decisions[0].status).toBe("Missing");
  const used = passageAction(removed, "p1", "Use it");
  expect(used.lines.at(-1)).toMatchObject({
    source: "client",
    quote: "A website.",
    section: "To be confirmed",
  });
  expect(passageAction(removed, "p1", "Dismiss").result.passages[0].state).toBe(
    "Dismissed",
  );
  expect(
    passageAction(removed, "p1", "Mark read").result.passages[0].state,
  ).toBe("Reviewed by you");
});
it("retains edits and discloses overrides without changing the original", () => {
  const doc = createDraft(text, result);
  const updated = changeFinding(
    { ...doc, questions: "My custom question" },
    "f3",
    "Not included",
  );
  expect(updated.questions).toBe("My custom question");
  expect(updated.lines[2].section).toBe("Not included");
  expect(formatBrief(updated)).toContain("Label set by you");
  expect(doc.result.findings[2].status).toBe("Unclear");
});
import { parts } from "../lib/evidence-view";
it("slices whole passages at verified offsets and retains qualifiers", () => {
  const input = "Maybe a site for our café.";
  const f = {
    ...result.findings[0],
    quote: "site",
    span: { start: 8, end: 12 },
  };
  const ranges = parts({ start: 0, end: input.length }, [f]);
  expect(ranges.map((r) => input.slice(r.start, r.end))).toEqual([
    "Maybe a ",
    "site",
    " for our café.",
  ]);
  expect(ranges.map((r) => r.state)).toEqual(["unused", "Confirmed", "unused"]);
});
