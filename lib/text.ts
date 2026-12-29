export function sentences(text: string) {
  const parts: { start: number; end: number; body: string }[] = [];
  let cursor = 0;
  function push(end: number) {
    const raw = text.slice(cursor, end),
      body = raw.trim();
    const start = cursor + raw.indexOf(body);
    if (body) parts.push({ start, end: start + body.length, body });
    cursor = end;
  }
  for (const m of text.matchAll(/[.!?;\n]+/g)) {
    const i = m.index;
    if (
      m[0] === "." &&
      (/\b(?:Rs|Dr|Mr|Mrs|Ms|Prof)$/i.test(text.slice(0, i)) ||
        (/\d/.test(text[i - 1] || "") && /\d/.test(text[i + 1] || "")))
    )
      continue;
    push(i + m[0].length);
  }
  push(text.length);
  return parts;
}
const months =
  "January February March April May June July August September October November December".split(
    " ",
  );
const dated =
  /\b(?:\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\s+\d{1,2}|\d{4}-\d{2}-\d{2})\b/i;
export function dateReason(q: string, source: string) {
  const match = q.match(/\b(\d{1,2})\/(\d{1,2})(\/\d{4})?\b/);
  if (match) {
    const a = Number(match[1]),
      b = Number(match[2]),
      y = match[3] ? " " + match[3].slice(1) : "";
    if (!a || !b || a > 31 || b > 31 || Math.min(a, b) > 12)
      return "The date is invalid.";
    if (a !== b && a <= 12 && b <= 12)
      return (
        "Does this mean " +
        a +
        " " +
        months[b - 1] +
        y +
        " or " +
        b +
        " " +
        months[a - 1] +
        y +
        "?"
      );
    return "";
  }
  if (dated.test(q)) return "";
  if (
    /\b(?:an?|one|two|three|\d+)\s+(?:days?|weeks?|months?)\s+(before|after)\b/i.test(
      q,
    )
  )
    return dated.test(source) ? "" : "Which date is this relative to?";
  return /\b\d+\s+(?:days?|weeks?|months?)\b/i.test(q)
    ? ""
    : "Please confirm the exact date or duration.";
}
export function budgetReason(q: string) {
  if (!/\d/.test(q)) return "No amount specified.";
  return /[₹$€£¥]|\b(?:rs\.?|inr|usd|cad|eur|gbp|aud|aed|rupees?|dollars?|euros?|pounds?)(?![a-z])/i.test(
    q,
  )
    ? ""
    : "Which currency applies to this amount?";
}

// A sentence is evidence only when it occurs verbatim and uniquely identifies the quote.
export function locate(text: string, quote: string, sentence?: string) {
  const first = text.indexOf(quote);
  const scopes = sentences(text).filter(
    (s) => s.body.includes(quote) && (!sentence || s.body === sentence),
  );
  if (scopes.length === 1) {
    const { start, body } = scopes[0];
    const at = body.indexOf(quote);
    return { start: start + at, ambiguous: body.indexOf(quote, at + 1) >= 0 };
  }
  return { start: first, ambiguous: true };
}
