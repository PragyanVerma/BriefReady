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
