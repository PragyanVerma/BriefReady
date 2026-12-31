import { createDraft, formatBrief, type Result } from "../lib/brief";
import type { Example } from "./development";
import { score } from "./scoring";
import { pageCount } from "../lib/coverage";

// The public reference anchors identify facts, not a vocabulary for the app.
// Only these annotated roles need extra constraints beyond span + polarity.
const roles: Record<string, string[]> = {
  site: ["type"],
  website: ["type"],
  "Online store": ["type"],
  "landing page": ["type"],
  "menu card": ["type"],
  video: ["type"],
  "About page": ["pages"],
  blog: ["features", "pages"],
  "take them": ["images"],
  "share them": ["images"],
  "send the footage": ["responsibilities"],
  "write their own introductions": ["text"],
  "update it herself": ["features"],
  "both check it": ["approval"],
  "12 July 2027": ["deadline"],
  "at least a week before it": ["deadline"],
  "40,000": ["budget"],
  "₹50,000": ["budget"],
  "only for my staff": ["features"],
  "login for customers": ["features"],
  GoDaddy: ["hosting"],
};
const owner: Record<string, RegExp> = {
  "take them": /\byou\b/i,
  "share them": /\bI\b/,
  "send the footage": /\bwe\b/i,
  "write their own introductions": /\bteachers\b/i,
  "update it herself": /\b(?:assistant|Kavya)\b/i,
};
export function inspectRelease(ref: Example, a: Result, copy: string) {
  const facts = ref.facts,
    firm = a.findings.filter((f) => f.status === "Confirmed");
  const draft = createDraft(ref.text, a);
  const expected = formatBrief(draft);
  const active = copy.split(
    /\n(?:NOT INCLUDED|TO BE CONFIRMED|CLIENT QUESTIONS)\n/,
  )[0];
  const tasks = active.split("\n").filter((s) => /^[☐☑]/.test(s));
  const rule = ref.correction;
  const corrected = ref.facts.find((f) => f.anchor === rule?.anchor);
  const old = rule?.previous;
  const stale = !!old && active.toLowerCase().includes(old.toLowerCase());
  const corrections =
    corrected && rule
      ? Number(
          !stale &&
            firm.some(
              (f) =>
                f.decision === rule.key &&
                f.span.start <= corrected.start &&
                f.span.end > corrected.start &&
                f.replaces !== null &&
                f.replaces.quote === old &&
                ref.text.slice(f.replaces.span.start, f.replaces.span.end) ===
                  old,
            ) &&
            active.toLowerCase().includes(rule.active.toLowerCase()),
        )
      : 0;
  const valid = (f: Result["findings"][number]) =>
    f.span.start >= 0 &&
    f.span.end <= ref.text.length &&
    !!f.quote.trim() &&
    ref.text.slice(f.span.start, f.span.end) === f.quote;
  let extra = 0,
    wrongRole = false;
  const found = new Set<number>();
  // Most specific evidence first. A single row may cover several distinct
  // anchors, but a second row claiming the same fact is an extra prediction.
  for (const f of [...firm].sort((x, y) => x.quote.length - y.quote.length)) {
    let hits = 0;
    for (const [i, k] of facts.entries()) {
      if (
        !valid(f) ||
        found.has(i) ||
        k.start < f.span.start ||
        f.span.end < k.start + k.anchor.length ||
        k.excluded !== (f.kind === "exclusion")
      )
        continue;
      if (
        (roles[k.anchor] && !roles[k.anchor].includes(f.decision ?? "")) ||
        (owner[k.anchor] && !owner[k.anchor].test(f.quote))
      ) {
        wrongRole = true;
        continue;
      }
      if ((k === corrected && !corrections) || (old && f.quote.includes(old)))
        continue;
      found.add(i);
      hits++;
    }
    if (!hits) extra++;
  }
  const exclusions = facts.filter((k) => k.excluded);
  const count = firm.filter((f) => f.kind === "exclusion").length;
  const missing = score(
    ref,
    [],
    a.decisions.filter((d) => d.status === "Missing").map((d) => d.key),
  ).missing;
  const confirmed = { hit: found.size, miss: facts.length - found.size, extra };
  const exclusionHits = [...found].filter((i) => facts[i].excluded).length;
  const contradiction =
    stale ||
    ["deadline", "budget", "pages"].some((k) => {
      const values = firm.filter(
        (f) =>
          f.decision === k &&
          f.kind !== "exclusion" &&
          (k !== "pages" || pageCount.test(f.quote)),
      );
      return new Set(values.map((f) => f.quote)).size > 1;
    }) ||
    firm.some(
      (f) =>
        f.kind === "exclusion" &&
        tasks.some((t) =>
          t.toLowerCase().includes(f.quote.toLowerCase().replace(/^no /, "")),
        ),
    );
  const sameText = copy.split("\n\nCLIENT QUESTIONS\n")[0] === expected;
  const exportOK =
    sameText &&
    !contradiction &&
    !wrongRole &&
    !missing.extra &&
    !missing.miss &&
    !extra &&
    !confirmed.miss &&
    (!corrected || !!corrections) &&
    !tasks.some((t) => /^.\s+(?:actually|correction|make that)\b/i.test(t)) &&
    firm.every(valid);
  return {
    confirmed,
    missing,
    quotes: [firm.filter(valid).length, firm.length],
    exclusions: [exclusionHits, Math.max(exclusions.length, count)],
    corrections: [corrections, Number(!!corrected)],
    contradiction,
    exportOK,
  };
}
