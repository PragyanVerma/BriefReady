import type { Finding, Span } from "./contract";
import { overlaps, isPassageFinding } from "./review";

// Always slice the masked request. Overlapping evidence must never duplicate
// text or move offsets. Show uncertainty first if two labels overlap.
export function parts(range: Span, findings: Finding[]) {
  const evidence = findings.filter((f) => overlaps(f.span, range));
  const bounds = new Set([range.start, range.end]);
  for (const f of evidence) {
    bounds.add(Math.max(range.start, f.span.start));
    bounds.add(Math.min(range.end, f.span.end));
  }
  const cuts = [...bounds].sort((a, b) => a - b);
  return cuts.slice(1).map((end, i) => {
    const start = cuts[i];
    const covering = evidence.filter((f) => overlaps(f.span, { start, end }));
    // A whole passage chosen by the reviewer supplies context only where
    // no more specific extracted finding already covers the same words.
    const extracted = covering.filter((f) => !isPassageFinding(f.id));
    const state = (extracted.length ? extracted : covering).some(
      (f) => f.status === "Unclear",
    )
      ? "Unclear"
      : covering.length
        ? "Confirmed"
        : "unused";
    return { start, end, state };
  });
}
