import { pageCount } from "./coverage";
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
// Supply the explicit event in a handoff without inferring a calendar date.
function deadlineText(text: string, f: Finding) {
  if (!/\b(?:before|after) it$/i.test(f.quote)) return f.quote;
  const sentence =
    text
      .slice(0, f.span.start)
      .split(/[.!?\n]/)
      .at(-1) ?? "";
  const matches = [
    ...sentence.matchAll(
      /\b(workshop|meeting|conference|concert|event|ceremony|festival) (?:is )?on (\d{1,2} [a-z]+(?: \d{4})?)\b/gi,
    ),
  ];
  if (
    matches.length !== 1 ||
    /\b(?:not|or|changed|cancelled|might|may be|if|previous)\b/i.test(sentence)
  )
    return f.quote;
  return f.quote.replace(
    /it$/i,
    "the " + matches[0][1] + " on " + matches[0][2],
  );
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
        section === "Deliverables"
          ? taskText(text, items, items[i])
          : f.decision === "deadline" && section === "Details"
            ? deadlineText(text, f)
            : f.decision === "text" &&
                /^(?:written )?(?:descriptions|copy|text)$/i.test(f.quote) &&
                /\bwe already have\b[^.!?]*\band\s*$/i.test(
                  text.slice(0, f.span.start),
                )
              ? "We already have " + f.quote
              : f.decision === "type" && /^site$/i.test(f.quote)
                ? "Website"
                : f.decision === "images" &&
                    /\b(?:take|edit|supply|provide|share|send) them\b/i.test(
                      f.quote,
                    ) &&
                    /\b(?:photos|pictures|images)\b/i.test(
                      text.slice(0, f.span.start),
                    )
                  ? f.quote.replace(
                      /\bthem\b/i,
                      text
                        .slice(0, f.span.start)
                        .match(/\b(?:product )?(?:photos|pictures|images)\b/gi)!
                        .at(-1)!,
                    )
                  : f.quote,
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
// Reviewer decisions stay intact. Warn in the same string used by clipboard,
// download and print, without rewriting anything the reviewer has entered.
export function warnings(doc: Draft) {
  const active = doc.lines.filter(
    (l) => l.section === "Details" || l.section === "Deliverables",
  );
  if (
    !active.some((l) => l.edited || l.source === "user" || doc.originals[l.id])
  )
    return [];
  const out: string[] = [];
  const counts = new Set(
    active
      .map((l) => l.text.match(pageCount)?.[0].split(/[ -]/)[0].toLowerCase())
      .filter(Boolean),
  );
  if (counts.size > 1) out.push("Check the page counts before sharing.");
  const names = active.map((l) => l.text.toLowerCase().trim()).filter(Boolean);
  if (new Set(names).size < names.length)
    out.push("Check duplicate lines before sharing.");
  const excluded = doc.lines
    .filter((l) => l.section === "Not included")
    .map((l) =>
      l.text
        .toLowerCase()
        .replace(/^(?:no|exclude|skip|without) /, "")
        .replace(/ needed$/, "")
        .trim(),
    );
  if (names.some((q) => excluded.some((e) => e && q.includes(e))))
    out.push("Check whether a task is also excluded.");
  if (
    active.some(
      (l) =>
        l.edited &&
        doc.result.findings.some(
          (f) =>
            f.id === l.id && f.replaces && l.text.includes(f.replaces.quote),
        ),
    )
  )
    out.push("Check the edit against the superseded wording.");
  return out;
}
export function formatBrief(doc: Draft) {
  const parts = ["PROJECT BRIEF", ...warnings(doc)];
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
