import type { AnalyzeResponse, BriefLine, Finding } from "./contract";
import { fields, taskText } from "./engine";
import { toItems } from "./result";

export type Result = Extract<AnalyzeResponse, { ok: true }>;
export type Section = BriefLine["section"];
export const sections: Section[] = [
  "Details",
  "Deliverables",
  "Not included",
  "To be confirmed",
];
export type Draft = {
  originals: Record<string, Finding>;
  text: string;
  result: Result;
  lines: BriefLine[];
  questions: string;
};
export function newLine(id: string, section: Section): BriefLine {
  return {
    id,
    section,
    text: "",
    source: "user",
    quote: null,
    edited: false,
    checkedByUser: false,
    findingIds: [],
  };
}
// A user-added row has no client quote of its own. Its linked finding
// still holds the literal passage and offsets from the masked request.
export function evidenceQuote(line: BriefLine, doc?: Draft) {
  return (
    line.quote ??
    doc?.result.findings.find((f) => line.findingIds.includes(f.id))?.quote ??
    null
  );
}
export function editLine(
  line: BriefLine,
  text: string,
  doc?: Draft,
): BriefLine {
  const original = evidenceQuote(line, doc);
  return {
    ...line,
    text,
    edited: original !== null && text !== original,
  };
}
export function attribution(line: BriefLine, doc?: Draft) {
  return [
    line.source === "user" ? "Added by you" : "",
    line.edited
      ? "Edited by you"
      : line.source === "client"
        ? line.text === line.quote
          ? "Client's words"
          : "Combined from client wording"
        : "",
    doc?.originals[line.id] ? "Label set by you" : "",
    line.checkedByUser ? "Checked by you" : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
export function sectionFor(f: Finding, template: Result["template"]): Section {
  if (f.status === "Unclear") return "To be confirmed";
  if (f.kind === "exclusion") return "Not included";
  if (
    f.decision &&
    (["pages", "deliverables", "features"].includes(f.decision) ||
      (f.decision === "type" && template === "General"))
  )
    return "Deliverables";
  return "Details";
}
export function questionText(result: Result) {
  return result.questions
    .slice(0, 5)
    .map((q, i) => i + 1 + ". " + q.text)
    .join("\n");
}
export function createDraft(text: string, result: Result): Draft {
  const items = toItems(result);
  const lines = result.findings.map((f, i): BriefLine => {
    const section = sectionFor(f, result.template);
    return {
      ...newLine(f.id, section),
      source: "client",
      quote: f.quote,
      text:
        section === "Deliverables" ? taskText(text, items, items[i]) : f.quote,
      findingIds: [f.id],
    };
  });
  return {
    originals: {},
    text,
    result,
    lines,
    questions: questionText(result),
  };
}
export function gaps(result: Result) {
  return result.decisions
    .filter((d) => d.status !== "Confirmed")
    .flatMap((d) => {
      if (d.note.startsWith("Missing: ")) return d.note.slice(9).split(", ");
      if (d.status === "Unclear" && !d.note) return [];
      if (d.findingIds.length && d.key === "features")
        return ["Additional functionality"];
      return [
        fields[d.key][0] + (d.findingIds.length ? " (complete list)" : ""),
      ];
    });
}
export function formatBrief(doc: Draft) {
  const parts = ["PROJECT BRIEF"];
  for (const section of sections) {
    const rows = doc.lines
      .filter((l) => l.section === section && l.text.trim())
      .map((line) => {
        const mark =
          section === "Deliverables" ? (line.checkedByUser ? "☑" : "☐") : "•";
        const key = doc.result.findings.find((f) => f.id === line.id)?.decision;
        const label =
          key && (section === "Details" || section === "To be confirmed")
            ? fields[key][0] + ": "
            : "";
        return (
          mark +
          " " +
          label +
          line.text.replace(/\s*\n\s*/g, " ") +
          " [" +
          attribution(line, doc) +
          "]"
        );
      });
    if (section === "To be confirmed")
      rows.push(
        ...gaps(doc.result).map((g) => "• " + g + " — To be confirmed"),
      );
    if (rows.length) parts.push(section.toUpperCase() + "\n" + rows.join("\n"));
  }
  return parts.join("\n\n");
}
