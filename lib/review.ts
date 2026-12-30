import { type Draft, questionText, sectionFor, newLine } from "./brief";
import { assemble, toItems } from "./result";
import type { Finding, Passage, Span } from "./contract";
export type Label = "Confirmed" | "Unclear" | "Not included";
export function label(f: Finding): Label {
  return f.status === "Unclear"
    ? "Unclear"
    : f.kind === "exclusion"
      ? "Not included"
      : "Confirmed";
}
export function overlaps(a: Span, b: Span) {
  return a.start < b.end && b.start < a.end;
}

// Reuse the decision engine after manual changes. Keep stable UI ids and any
// custom questions, without ever submitting a user's edits to the model.
function revise(doc: Draft, findings: Finding[], removed?: Finding): Draft {
  const current = doc.result;
  const items = toItems({ ...current, findings });
  const fresh = assemble(
    doc.text,
    current.template === "Website" ? "Website" : "General",
    items,
    current.rejected,
    current.mode,
  );
  const ids = new Map(fresh.findings.map((f, i) => [f.id, findings[i].id]));
  const remap = <T extends { findingIds: string[] }>(row: T) => ({
    ...row,
    findingIds: row.findingIds.map((id) => ids.get(id)!),
  });
  const passages = current.passages.map((p): Passage => {
    if (
      removed &&
      [removed.span, removed.replaces?.span].some(
        (s) => s && overlaps(p.span, s),
      )
    )
      return { ...p, state: "Not reviewed yet" };
    return p;
  });
  const result = {
    ...current,
    findings,
    passages,
    decisions: fresh.decisions.map(remap),
    questions: fresh.questions.map(remap),
  };
  return {
    ...doc,
    result,
    questions:
      doc.questions === questionText(current)
        ? questionText(result)
        : doc.questions,
  };
}
export function removeLine(doc: Draft, id: string): Draft {
  const originals = { ...doc.originals };
  delete originals[id];
  const without = {
    ...doc,
    originals,
    lines: doc.lines.filter((l) => l.id !== id),
  };
  const f = doc.result.findings.find((f) => f.id === id);
  return f
    ? revise(
        without,
        doc.result.findings.filter((row) => row !== f),
        f,
      )
    : without;
}
export function isOriginalExclusion(doc: Draft, f: Finding) {
  return (doc.originals[f.id] ?? f).kind === "exclusion";
}
export function changeFinding(doc: Draft, id: string, next: Label): Draft {
  const f = doc.result.findings.find((f) => f.id === id);
  if (!f || label(f) === next) return doc;
  if (next === "Confirmed" && isOriginalExclusion(doc, f)) return doc;
  const original = doc.originals[id] ?? f;
  const changed: Finding =
    next === label(original)
      ? original
      : {
          ...f,
          status: next === "Unclear" ? "Unclear" : "Confirmed",
          kind: next === "Not included" ? "exclusion" : "requirement",
          reason:
            next === "Unclear" ? "You marked this for clarification." : "",
        };
  const section = sectionFor(changed, doc.result.template);
  const updated = revise(
    doc,
    doc.result.findings.map((r) => (r === f ? changed : r)),
  );
  const originals = { ...doc.originals };
  if (changed === original) delete originals[id];
  else originals[id] = original;
  return {
    ...updated,
    originals,
    lines: doc.lines.map((l) =>
      l.id === id
        ? {
            ...l,
            section,
            checkedByUser: l.checkedByUser && section === "Deliverables",
          }
        : l,
    ),
  };
}
export const states: Passage["state"][] = [
  "Referenced",
  "Reviewed by you",
  "Dismissed",
  "Not reviewed yet",
];
// The pre-fix tab format used this same stable id but marked the line
// as client-supplied. Repair only those rows when loading an existing tab.
export function isPassageFinding(id: string) {
  return id.startsWith("used-");
}
export function recoverDraft(doc: Draft): Draft {
  const lines = doc.lines.map((l) =>
    isPassageFinding(l.id) && l.source === "client"
      ? { ...l, source: "user" as const, quote: null }
      : l,
  );
  const originals = Object.fromEntries(
    Object.entries(doc.originals).filter(([id]) =>
      lines.some((l) => l.id === id),
    ),
  );
  let recovered = { ...doc, lines, originals };
  // Earlier versions allowed promoting a verified exclusion to a task.
  for (const f of doc.result.findings) {
    if (originals[f.id]?.kind === "exclusion" && label(f) === "Confirmed") {
      recovered = changeFinding(recovered, f.id, "Not included");
    }
  }
  return recovered;
}
export type Action = "Mark read" | "Dismiss" | "Use it" | "Reopen";
export function passageAction(doc: Draft, id: string, action: Action): Draft {
  const p = doc.result.passages.find((p) => p.id === id);
  if (!p) return doc;
  const state: Passage["state"] =
    action === "Dismiss"
      ? "Dismissed"
      : action === "Mark read"
        ? "Reviewed by you"
        : action === "Reopen"
          ? "Not reviewed yet"
          : "Referenced";
  const result = {
    ...doc.result,
    passages: doc.result.passages.map((row) =>
      row === p ? { ...row, state } : row,
    ),
  };
  if (action !== "Use it") return { ...doc, result };
  const quote = doc.text.slice(p.span.start, p.span.end);
  const key = "used-" + p.id;
  if (
    result.findings.some(
      (f) =>
        f.id === key ||
        (f.span.start === p.span.start && f.span.end === p.span.end),
    )
  )
    return { ...doc, result };
  const finding: Finding = {
    id: key,
    status: "Unclear",
    reason: "You selected this passage. Check its meaning before including it.",
    kind: "requirement",
    value: quote,
    quote,
    span: p.span,
    replaces: null,
    decision: null,
  };
  return {
    ...doc,
    result: { ...result, findings: [...result.findings, finding] },
    lines: [
      ...doc.lines,
      {
        ...newLine(key, "To be confirmed"),
        text: quote,
        findingIds: [key],
      },
    ],
  };
}
