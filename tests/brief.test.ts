import { expect, it } from "vitest";
import { assemble } from "../lib/result";
import { createDraft, editLine, formatBrief, newLine } from "../lib/brief";
import {
  recoverDraft,
  changeFinding,
  passageAction,
  removeLine,
} from "../lib/review";
import { parts } from "../lib/evidence-view";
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
it("reopens a removed source and keeps manually used text tentative", () => {
  const doc = createDraft(text, result);
  const removed = removeLine(doc, "f1");
  expect(removed.result.passages[0].state).toBe("Not reviewed yet");
  expect(removed.result.decisions[0].status).toBe("Missing");
  const used = passageAction(removed, "p1", "Use it");
  expect(used.lines.at(-1)).toMatchObject({
    source: "user",
    quote: null,
    section: "To be confirmed",
  });
  const entry = used.lines.at(-1)!;
  const evidence = used.result.findings.find((f) =>
    entry.findingIds.includes(f.id),
  )!;
  expect(evidence).toMatchObject({
    quote: "A website.",
    span: { start: 0, end: 10 },
    status: "Unclear",
  });
  expect(used.text.slice(evidence.span.start, evidence.span.end)).toBe(
    evidence.quote,
  );
  expect(used.result.passages[0].state).toBe("Referenced");
  expect(formatBrief(used)).toContain("A website. [Added by you]");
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

it("discloses a manual inclusion, edit and relabel together and forgets removed overrides", () => {
  const base = removeLine(createDraft(text, result), "f1");
  const used = passageAction(base, "p1", "Use it");
  const line = used.lines.at(-1)!;
  const updated = changeFinding(
    {
      ...used,
      lines: used.lines.map((l) =>
        l === line ? editLine(l, "Site redesign", used) : l,
      ),
    },
    line.id,
    "Confirmed",
  );
  expect(formatBrief(updated)).toContain(
    "Site redesign [Added by you · Edited by you · Label set by you]",
  );
  expect(updated.originals[line.id].status).toBe("Unclear");
  expect(updated.result.findings.at(-1)?.quote).toBe("A website.");
  const removed = removeLine(updated, line.id);
  expect(removed.originals[line.id]).toBeUndefined();
  const readded = passageAction(
    passageAction(removed, "p1", "Use it"),
    "p1",
    "Use it",
  );
  expect(readded.lines.filter((l) => l.id === line.id)).toHaveLength(1);
  expect(readded.result.findings.filter((f) => f.id === line.id)).toHaveLength(
    1,
  );
  expect(formatBrief(readded)).toContain("A website. [Added by you]");
});

it("keeps an original exclusion out of the checklist even through an intermediate label", () => {
  const doc = createDraft(text, result);
  for (const before of [doc, changeFinding(doc, "f2", "Unclear")]) {
    const after = changeFinding(before, "f2", "Confirmed");
    expect(after.lines[1].section).not.toBe("Deliverables");
    expect(formatBrief(after)).not.toMatch(/^☐ No chat/m);
  }
  const promoted = changeFinding(doc, "f3", "Confirmed");
  expect(promoted.lines[2].section).toBe("Deliverables");
  expect(promoted.originals.f3.status).toBe("Unclear");
  const restored = editLine(
    editLine(promoted.lines[2], "Calls"),
    "Maybe calls",
  );
  const checked = { ...restored, checkedByUser: true };
  const copy = formatBrief({ ...promoted, lines: [checked] });
  expect(copy).toContain(
    "☑ Maybe calls [Client's words · Label set by you · Checked by you]",
  );
  expect(copy).not.toContain("Edited by you");
});
it("keeps overlapping original evidence independent of a manually selected sentence", () => {
  const input = "A website for the cooperative. Send proofs.";
  const data = assemble(
    input,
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
    ],
    [],
    "ai",
  );
  const doc = createDraft(input, data);
  const used = passageAction(
    passageAction(doc, "p1", "Reopen"),
    "p1",
    "Use it",
  );
  expect(
    parts(data.passages[0].span, used.result.findings).find(
      (p) => p.start === 2,
    )?.state,
  ).toBe("Confirmed");
  const removed = removeLine(used, used.lines.at(-1)!.id);
  expect(removed.result.findings).toEqual(doc.result.findings);
  expect(removed.result.passages[0].state).toBe("Not reviewed yet");
  expect(removed.result.passages[1]).toEqual(doc.result.passages[1]);
  expect(
    parts(data.passages[0].span, removed.result.findings).map((p) => p.state),
  ).toEqual(["unused", "Confirmed", "unused"]);
});
it("discloses a composed role checklist while preserving the source fragments", () => {
  const input = "No login for customers, only for staff.";
  const data = assemble(
    input,
    "Website",
    [
      {
        key: "features",
        quote: "No login for customers",
        start: 0,
        end: 22,
        status: "Excluded",
        reason: "",
      },
      {
        key: "features",
        quote: "only for staff",
        start: 24,
        end: 38,
        status: "Confirmed",
        reason: "",
      },
    ],
    [],
    "ai",
  );
  const doc = createDraft(input, data);
  expect(doc.lines[1].quote).toBe("only for staff");
  expect(formatBrief(doc)).toContain(
    "☐ login only for staff [Combined from client wording]",
  );
  expect(formatBrief(doc)).not.toContain(
    "login only for staff [Client's words]",
  );
  expect(
    doc.result.findings.map((f) => input.slice(f.span.start, f.span.end)),
  ).toEqual(["No login for customers", "only for staff"]);
});
it("repairs pre-fix tab copies without losing edits, questions or evidence", () => {
  const base = passageAction(
    removeLine(createDraft(text, result), "f1"),
    "p1",
    "Use it",
  );
  const excluded = base.result.findings.find((f) => f.id === "f2")!;
  const legacy: typeof base = {
    ...base,
    questions: "Who approves?",
    originals: { f2: excluded },
    lines: base.lines.map((l) =>
      l.id === "used-p1"
        ? {
            ...l,
            quote: "A website.",
            source: "client",
            edited: true,
            text: "A portal",
          }
        : l.id === "f2"
          ? { ...l, section: "Deliverables", checkedByUser: true }
          : l,
    ),
    result: {
      ...base.result,
      findings: base.result.findings.map((f) =>
        f.id === "f2" ? { ...f, kind: "requirement" } : f,
      ),
    },
  };
  const restored = recoverDraft(legacy);
  expect(formatBrief(restored)).toContain(
    "A portal [Added by you · Edited by you]",
  );
  expect(restored.result.findings.at(-1)?.quote).toBe("A website.");
  expect(restored.questions).toBe("Who approves?");
  expect(restored.lines.find((l) => l.id === "f2")).toMatchObject({
    section: "Not included",
    checkedByUser: false,
  });
  expect(recoverDraft(restored)).toEqual(restored);
});
