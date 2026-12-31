import type {
  AnalyzeResponse,
  Decision,
  Finding,
  Passage,
  Rejected,
  Question,
} from "./contract";
import {
  summarize,
  templates,
  unsafe,
  useful,
  type Item,
  type Key,
  type Template,
} from "./engine";
import { sentences, unsupported, mostlyUnsupported } from "./text";

type Success = Extract<AnalyzeResponse, { ok: true }>;
const priority: Decision["priority"][] = [
  "Blocks the build",
  "Changes price or timeline",
  "Lower priority",
];
const decision = (key: Key) =>
  key === "other" || key === "style" ? null : key;
export function assemble(
  text: string,
  template: Template,
  items: Item[],
  rejected: Rejected[],
  mode: Success["mode"],
): Success {
  const { open } = summarize(text, template, items);
  const findings: Finding[] = items.map((i, index) => ({
    id: "f" + (index + 1),
    decision: decision(i.key),
    kind:
      i.status === "Excluded"
        ? "exclusion"
        : i.key === "style" && i.status === "Unclear"
          ? "vague-word"
          : "requirement",
    value:
      i.replaces &&
      i.key === "pages" &&
      i.quote.match(/^(?:actually\s+)?(?:make that\s+)?(\w+)$/i)
        ? i.quote.split(/\s+/).at(-1) + " pages"
        : i.quote
            .replace(/^(?:a |an |maybe |perhaps )/i, "")
            .replace(/^(?:add |include )/i, "")
            .replace(/(^.)/, (m) => m.toUpperCase()) || i.quote,
    quote: i.quote,
    span: { start: i.start, end: i.end },
    status: i.status === "Unclear" ? "Unclear" : "Confirmed",
    reason: i.reason,
    replaces: i.replaces ?? null,
  }));
  function ids(key: Key, onlyUnclear = false) {
    return findings
      .filter(
        (f, i) =>
          items[i].key === key && (!onlyUnclear || f.status === "Unclear"),
      )
      .map((f) => f.id);
  }
  const decisions: Decision[] = templates[template].map((key, index) => {
    const row = open.find((o) => o.key === key);
    const findingIds = ids(key);
    return {
      key: decision(key)!,
      status: !row ? "Confirmed" : row.missing ? "Missing" : "Unclear",
      priority:
        priority[
          row?.priority ??
            (index < 4 ? 0 : index < (template === "Website" ? 8 : 6) ? 1 : 2)
        ],
      findingIds,
      note: row?.gaps?.length
        ? "Missing: " + row.gaps.join(", ")
        : row?.incomplete && findingIds.length
          ? "Some details are confirmed. The complete list is still open."
          : "",
    };
  });
  const unknown = !findings.some(
    (f) => f.decision === "type" && f.status === "Confirmed",
  );
  const questions: Question[] = open
    .filter(
      (o) =>
        !unknown ||
        o.key === "type" ||
        o.costConflict ||
        (o.key === "deadline" && /Which deadline is final/i.test(o.question)),
    )
    .map((o, i) => {
      const unclear = ids(o.key, true);
      return {
        id: "q" + (i + 1),
        text: o.question,
        decision: decision(o.key),
        findingIds: unclear.length ? unclear : ids(o.key),
      };
    });
  const passages: Passage[] = sentences(text)
    .filter((s) => useful(s.body))
    .map((s, i) => {
      const flag = unsafe.test(s.body)
        ? "Gives orders to the tool"
        : unsupported(s.body)
          ? "Language not supported"
          : "";
      const referenced = findings.some((f) =>
        [f.span, f.replaces?.span].some(
          (span) => span && span.start >= s.start && span.end <= s.end,
        ),
      );
      return {
        id: "p" + (i + 1),
        span: { start: s.start, end: s.end },
        state: referenced && !flag ? "Referenced" : "Not reviewed yet",
        flag,
      };
    });
  const notices: string[] = [];
  if (
    mostlyUnsupported(text) ||
    passages.some((p) => p.flag === "Language not supported")
  )
    notices.push(
      "This message mixes languages. We cannot check it reliably yet.",
    );
  if (rejected.length)
    notices.push(
      rejected.length + " suggestion(s) failed validation and were removed.",
    );
  return {
    ok: true,
    contract: "1.0",
    mode,
    template,
    findings,
    decisions,
    questions,
    passages,
    rejected,
    notices,
  };
}
// Keep the current editor usable while it migrates to BriefLine in Part 3.
export function toItems(result: Success): Item[] {
  return result.findings.map((f) => ({
    key: f.decision ?? (f.kind === "vague-word" ? "style" : "other"),
    quote: f.quote,
    ...f.span,
    status:
      f.status === "Unclear"
        ? "Unclear"
        : f.kind === "exclusion"
          ? "Excluded"
          : "Confirmed",
    reason: f.reason,
    replaces: f.replaces,
    question: result.questions.find((q) => q.findingIds.includes(f.id))?.text,
  }));
}
