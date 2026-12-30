import type { Example } from "./development";
export type Prediction = { quote: string; start: number; excluded: boolean };
type Counts = { hit: number; extra: number; miss: number };
const counts = (hit: number, predicted: number, expected: number): Counts => ({
  hit,
  extra: predicted - hit,
  miss: expected - hit,
});

export function score(
  ref: Example,
  confirmed: Prediction[],
  missing: string[],
) {
  const exact = confirmed.map(
    (p) =>
      p.start >= 0 &&
      !!p.quote.trim() &&
      ref.text.slice(p.start, p.start + p.quote.length) === p.quote,
  );
  // Match by evidence position and polarity. Neither an entire sentence nor
  // duplicate predictions can earn multiple hits on the same reference.
  const candidates = confirmed.map((p, i) =>
    ref.facts.flatMap((f, j) =>
      exact[i] &&
      p.excluded === f.excluded &&
      p.start <= f.start &&
      p.start + p.quote.length >= f.start + f.anchor.length
        ? [j]
        : [],
    ),
  );
  const assigned = new Map<number, number>();
  function place(i: number, seen: Set<number>): boolean {
    for (const j of candidates[i]) {
      if (seen.has(j)) continue;
      seen.add(j);
      const other = assigned.get(j);
      if (other === undefined || place(other, seen)) {
        assigned.set(j, i);
        return true;
      }
    }
    return false;
  }
  confirmed.forEach((_, i) => place(i, new Set()));
  return {
    confirmed: counts(assigned.size, confirmed.length, ref.facts.length),
    missing: counts(
      ref.missing.filter((k) => missing.includes(k)).length,
      missing.length,
      ref.missing.length,
    ),
    quotes: [exact.filter(Boolean).length, confirmed.length],
  };
}
// Adaption hosted model list prices in credits per million tokens.
// If cached tokens aren't disclosed, the regular input rate is an upper estimate.
export function credits(
  u: {
    input: number;
    output: number;
    cached: number;
    priced: number;
    calls: number;
  },
  provider: string,
  model: string,
) {
  if (
    provider !== "adaption" ||
    model !== "gemma-4-31b-it" ||
    !u.calls ||
    u.priced !== u.calls
  )
    return null;
  return (
    ((u.input - u.cached) * 0.09 + u.cached * 0.05 + u.output * 0.34) / 1e6
  );
}
export type Row = ReturnType<typeof score> & {
  ms: number;
  error: string | null;
  cost: number | null;
  tokens: number;
  calls: number;
};
export function summary(rows: Row[]) {
  if (!rows.length) throw Error("No attempts");
  const times = rows.map((r) => r.ms).sort((a, b) => a - b);
  function sum(key: "confirmed" | "missing") {
    const total = { hit: 0, miss: 0, extra: 0 };
    for (const r of rows)
      for (const field of ["hit", "miss", "extra"] as const)
        total[field] += r[key][field];
    const fraction = (n: number, d: number) =>
      d
        ? ((100 * n) / d).toFixed(1) + "% (" + n + "/" + d + ")"
        : "Not measured yet.";
    return {
      ...total,
      precision: fraction(total.hit, total.hit + total.extra),
      recall: fraction(total.hit, total.hit + total.miss),
    };
  }
  return {
    attempts: rows.length,
    confirmed: sum("confirmed"),
    missing: sum("missing"),
    quotes: [0, 1].map((i) => rows.reduce((n, r) => n + r.quotes[i], 0)),
    medianMs:
      (times[Math.floor((times.length - 1) / 2)] +
        times[Math.floor(times.length / 2)]) /
      2,
    maxMs: times.at(-1),
    failures: rows.filter((r) => r.error).length,
    calls: rows.reduce((n, r) => n + r.calls, 0),
    tokens: rows.reduce((n, r) => n + r.tokens, 0),
    averageCredits: rows.some((r) => r.cost === null)
      ? null
      : rows.reduce((n, r) => n + r.cost!, 0) / rows.length,
  };
}
