export function sentences(text: string) {
  const parts: { start: number; end: number; body: string }[] = [];
  let cursor = 0;
  function push(end: number) {
    const raw = text.slice(cursor, end),
      body = raw
        .trim()
        .replace(
          /^\[\d{1,2}\/\d{1,2}(?:\/\d{2,4})?,\s*\d{1,2}:\d\d(?:\s*[ap]m)?\]\s*[^:\n]{1,80}:\s*/i,
          "",
        )
        .trim();
    const start = cursor + raw.lastIndexOf(body);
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
    let end = i + m[0].length;
    while (
      end < text.length &&
      /["'’”»]/.test(text[end]) &&
      !/\s/.test(text[end - 1])
    )
      end++;
    push(end);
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

// A sentence hint can disambiguate repeats. A unique source span needs no hint.
export function locate(text: string, quote: string, sentence?: string) {
  const first = text.indexOf(quote);
  if (first >= 0 && text.indexOf(quote, first + 1) < 0)
    return { start: first, ambiguous: false };
  const inner = (line: string) =>
    /^(?:"[^"]+"|'[^']+'|“[^”]+”|‘[^’]+’)$/.test(line)
      ? line.slice(1, -1)
      : line;
  const scopes = sentences(text).filter(
    (s) =>
      s.body.includes(quote) &&
      (!sentence ||
        inner(s.body).replace(/\s+/g, " ").replace(/[.!]$/, "") ===
          inner(sentence.trim()).replace(/\s+/g, " ").replace(/[.!]$/, "")),
  );
  if (scopes.length === 1) {
    const { start, body } = scopes[0];
    const at = body.indexOf(quote);
    return { start: start + at, ambiguous: body.indexOf(quote, at + 1) >= 0 };
  }
  return { start: first, ambiguous: true };
}

const mixedWords =
  /\b(?:chahiye|chahie|nahi|nahin|jaldi|bhai|hai|karna|karo|mujhe|humko|hume|bana|banao|chahta|kaise|mat|hazaar|aur|dalna|liye|bhejna)\b/gi;
// Conservative cues for short messages. The context pass also checks language.
function foreignPhrase(body: string) {
  return (
    (body.match(
      /\b(?:necesito|quiero|una|un|para|mi|tienda|sitio|quisiera|je|voudrais|mon|pour|besoin|magasin|ich|brauche|einen|eine|für|meine|preciso|uma|loja|meu|você|quero)\b/gi,
    )?.length ?? 0) >= 3
  );
}
export function unsupported(body: string) {
  if (foreignPhrase(body)) return true;
  const words = body.match(/[\p{L}\p{M}]+/gu) ?? [];
  const foreign = words.filter((w) => !/^\p{Script=Latin}+$/u.test(w));
  // Allow names following an English preposition.
  if (
    foreign.length === 1 &&
    /\b(?:for|by|from|with|to|named)\s+[^\x00-\x7F]+/i.test(body) &&
    !body.match(mixedWords)?.length
  )
    return false;
  return (
    foreign.length > 0 ||
    (body.match(mixedWords)?.length ?? 0) >= 2 ||
    /\b(?:nahi|nahin|chahiye)\b/i.test(body)
  );
}
export function mostlyUnsupported(text: string) {
  const words = text.match(/[\p{L}\p{M}]+/gu) ?? [];
  const count = words.filter((w) => !/^\p{Script=Latin}+$/u.test(w)).length;
  const mixed = text.match(mixedWords)?.length ?? 0;
  return (
    (foreignPhrase(text) && !/[.!?]\s+/.test(text)) ||
    (count > 0 && count / words.length >= 0.5 && unsupported(text)) ||
    (mixed >= 3 && mixed / words.length >= 0.15)
  );
}

// Conservative vocabulary for connective words. New content words must come
// from the message, even when the provider returns a plausible-sounding name.
const neutral = new Set(
  "who what when where which how why is are do does can could will would should we i you your the a an it this that these those to at in on for by of with or and if so also as be need needed want like include add confirm clarify please provide provide share available launch later before after date time deadline budget range currency price cost exact prefer have required ready supply choose use handle arrange".split(
    " ",
  ),
);
export function safeQuestion(q: string | undefined, text: string) {
  const question = q?.trim();
  if (
    !question ||
    question.length >= 160 ||
    !/^([^?!.\n\r;:]+)\?$/.test(question)
  )
    return;
  const words = (s: string) =>
    s.match(/[\p{L}\p{M}]+|\d+(?:[./,-]\d+)*|[^\s]/gu) ?? [];
  const known = new Set(words(text));
  for (const [i, word] of words(question).entries()) {
    if (["?", ",", "“", "”", "'", "’"].includes(word)) continue;
    if (known.has(word)) continue;
    if (
      (i > 0 && word !== word.toLowerCase()) ||
      !neutral.has(word.toLowerCase())
    )
      return;
  }
  // Do not recombine isolated numbers into dates or substitute another amount.
  if (/\d/.test(question) && !text.includes(question.replace(/\?$/, "")))
    return;
  return question;
}
