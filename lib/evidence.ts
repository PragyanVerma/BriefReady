import { cover } from "./coverage";
import { negative, retain, doubtScope, history } from "./scope";
import { sentences, locate } from "./text";
import { unsafe, type Key, type Template } from "./engine";
type Candidate = { key: Key; quote: string; sentence?: string };

// Match spacing and typographic variants only. Always return a literal source slice.
export function sourceQuote(text: string, raw: string) {
  const q = raw.trim();
  if (!q || q.length > 8000) return;
  if (text.includes(q)) return q;
  const escaped = q
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\s+/g, "\\s+")
    .replace(/[’']/g, "['’]")
    .replace(/[“”"]/g, '["“”]');
  const matches = [...text.matchAll(new RegExp(escaped, "giu"))];
  if (matches.length === 1) return matches[0][0];
  if (/[.!]$/.test(q) && text.includes(q.slice(0, -1)) && q.length > 2)
    return q.slice(0, -1);
}
const generic =
  /^(?:(?:for|of)\s+)?(?:(?:my|our|the|a)\s+)?(?:business|company|organization|organisation)[.!]?$/i;
const product =
  /\b(?:building|creating|developing|need|want|require|build|create|design|develop)s?\s+(?:(?:a|an|the|new|completely|free|simple|modern|custom)\s+)*((?:e-commerce )?website|landing page|online store|mobile app(?:lication)?|logo|video|brochure)\b/i;
const service = /\b(?:hosting|domains?)\b/i;
const goal = /\b(?:attract|increase|improve|grow|boost|reach)\b/i;
// These patterns propose spans only. They cannot assign a verdict.
export function reconcile(text: string, template: Template, rows: Candidate[]) {
  const parts = sentences(text);
  const feature = template === "Website" ? "features" : "deliverables";
  const valid: Candidate[] = [];
  for (const r of rows) {
    const at = locate(text, r.quote, r.sentence);
    const s = parts.find(
      (p) => p.start <= at.start && p.end >= at.start + r.quote.length,
    );
    if (s && !at.ambiguous) r.sentence = s.body;
    if (generic.test(r.quote)) continue;
    // Counts must share a decision for the correction and conflict rules.
    if (
      template === "Website" &&
      /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)[ -]pages?\b/i.test(
        r.quote,
      ) &&
      ["features", "other"].includes(r.key)
    )
      r.key = "pages";
    if (r.key === "type" && s) {
      const name = product.exec(s.body)?.[1];
      if (
        name &&
        r.quote.includes(name) &&
        generic.test(r.quote.split(name).at(-1)!.trim())
      )
        r.quote = name;
    }
    if (
      template === "Website" &&
      /\bpaid\b/i.test(r.quote) &&
      service.test(r.quote) &&
      !/[₹$£€\d]/.test(r.quote)
    )
      r.key = "hosting";
    if (
      /\b(?:no recurring|not .*recurring|zero[ -]cost|completely free)\b/i.test(
        r.quote,
      )
    )
      r.key = "budget";
    if (
      template === "General" &&
      goal.test(r.quote) &&
      r.key === "deliverables"
    )
      r.key = "audience";
    valid.push(r);
  }
  for (const { body } of parts) {
    if (unsafe.test(body) || /[?█]/.test(body)) continue;
    const same = (r: Candidate) => r.sentence === body;
    function offer(key: Key, q: string) {
      if (!q || !body.includes(q) || valid.length >= 64) return;
      if (valid.some((r) => same(r) && r.key === key && r.quote === q)) return;
      valid.push({ key, quote: q, sentence: body });
    }
    const match = product.exec(body);
    if (match) {
      const name = match[1];
      if (
        !valid.some(
          (r) => r.key === "type" && same(r) && r.quote.includes(name),
        )
      )
        offer("type", name);
      const context = body
        .slice(match.index + match[0].length)
        .match(/^\s+for\s+([^.,;!?]+)[.!]?$/i)?.[1];
      if (
        context &&
        !generic.test(context) &&
        /^(?:a |an |selling |providing )/i.test(context) &&
        !/\b(?:and|with|or|by|before|after|to)\b/i.test(context) &&
        !valid.some(
          (r) =>
            same(r) &&
            r.key !== "type" &&
            (r.quote.includes(context) || context.includes(r.quote)),
        )
      )
        offer("other", context.replace(/^(?:a|an) /i, ""));
    }
    separateTargets(body, feature, valid);
    if (
      /\b(?:if|maybe|might|could|no|not|without|unless|or|except|instead|optional|previously|old|previous|used to|but|either)\b/i.test(
        body,
      )
    )
      continue;
    const list = body.match(
      /^(?:(?:however,?\s+)?(?:the [\w-]+|they|we|i)\s+(?:also )?(?:wants?|requires?|needs?)|(?:it|the [\w-]+) (?:must|should) (?:also )?(?:have|include|offer|support)|(?:[\w-]+) (?:must|should) be able to|(?:please )?include)\s+(.+?)[.!]?$/i,
    )?.[1];
    if (
      !list ||
      match ||
      /\b(?:both|between|budget|deadline|pages?|supply|will|send|assets|by|before|after)\b/i.test(
        list,
      ) ||
      /[₹$£€:]/.test(list)
    )
      continue;
    const pieces = list.split(/,\s+(?:and )?|\s+and\s+/i);
    if (pieces.length === 1 && !/\bbe able to\b/i.test(body)) continue;
    if (pieces.some((p) => !p || p.split(/\s+/).length > 10)) continue;
    if (new Set(pieces).size !== pieces.length || pieces.length > 16) continue;
    // Replace an entire list span with its constituent evidence before audit.
    for (let i = valid.length - 1; i >= 0; i--) {
      const r = valid[i];
      if (
        same(r) &&
        pieces.length > 1 &&
        r.quote.includes(list) &&
        ["features", "deliverables", "hosting", "other"].includes(r.key)
      )
        valid.splice(i, 1);
    }
    for (const q of pieces) {
      const key =
        template === "Website" && service.test(q) ? "hosting" : feature;
      const overlaps = valid.filter(
        (r) => same(r) && (q.includes(r.quote) || r.quote.includes(q)),
      );
      if (
        overlaps.some(
          (r) =>
            ![
              "budget",
              "features",
              "deliverables",
              "other",
              "audience",
              "hosting",
              "deadline",
            ].includes(r.key),
        )
      )
        continue;
      if (
        overlaps.some(
          (r) => pieces.filter((p) => r.quote.includes(p)).length > 1,
        )
      )
        continue;
      if (overlaps.length === 1) {
        const r = overlaps[0];
        if (q.includes(r.quote)) r.quote = q;
        r.key = key;
      } else if (!overlaps.length) offer(key, q);
    }
  }
  return cover(text, template, valid, unsafe).filter((r, i, valid) => {
    if (
      valid.some(
        (p, j) =>
          j < i &&
          p.sentence === r.sentence &&
          p.quote === r.quote &&
          p.key === r.key,
      )
    )
      return false;
    return !valid.some(
      (p) =>
        p !== r &&
        p.key === "type" &&
        p.sentence === r.sentence &&
        r.quote.includes(p.quote) &&
        (generic.test(
          r.quote
            .replace(p.quote, "")
            .replace(/^(?:a|an) /i, "")
            .trim(),
        ) ||
          (r.key === "other" && p.quote === r.quote)),
    );
  });
}
// Propose literal, independent targets for the same context audit as extracted rows.
// Only replace candidates contained in the new target or spanning both polarities.
function separateTargets(body: string, feature: Key, valid: Candidate[]) {
  const line = body.replace(/[.!;]+$/, "");
  const same = (r: Candidate) => r.sentence === body;
  function target(key: Key, quote: string) {
    if (!quote || !body.includes(quote) || valid.length >= 64) return;
    let index = valid.length;
    for (let i = valid.length - 1; i >= 0; i--) {
      const r = valid[i];
      if (!same(r)) continue;
      if (
        quote.includes(r.quote) ||
        (r.quote.includes(quote) &&
          (r.key === key || (r.key !== "budget" && negative.test(r.quote))))
      ) {
        index = i;
        valid.splice(i, 1);
      }
    }
    valid.splice(index, 0, { key, quote, sentence: body });
  }
  if (
    history.test(line) &&
    negative.test(line) &&
    !/\b(?:but|however)\b/i.test(line)
  ) {
    for (let i = valid.length - 1; i >= 0; i--)
      if (same(valid[i])) valid.splice(i, 1);
    return;
  }
  if (doubtScope.test(line)) {
    if (!valid.some(same))
      target(/\bbudget\b/i.test(line) ? "budget" : feature, line);
    return;
  }
  if (retain.test(line) && !/[,;]|\b(?:and|but|however)\b/i.test(line)) {
    target(feature, line);
    return;
  }
  const products =
    /\b(?:(?:e-commerce )?website|mobile app(?:lication)?|landing page|online store)\b/i;
  const restricted = negative.test(line) || /\bnot only\b/i.test(line);
  if (
    restricted ||
    /^(?:the |our )?(?:new )?(?:website|mobile app(?:lication)?) (?:should|must)\b/i.test(
      line,
    )
  ) {
    for (const m of line.matchAll(new RegExp(products.source, "gi"))) {
      const prefix = line.slice(0, m.index);
      if (
        /^(?:the|our) $/i.test(prefix) &&
        valid.some(
          (r) =>
            !same(r) &&
            r.key === "type" &&
            r.quote.toLowerCase().endsWith(m[0].toLowerCase()) &&
            !negative.test(r.sentence ?? ""),
        )
      )
        continue;
      if (/\b(?:for|from|on|of|to) (?:our |the |my )?$/i.test(prefix)) continue;
      if (
        !prefix ||
        /\b(?:build|need|want|create|develop|design|not|only|also|no|without|new|the)\b/i.test(
          prefix,
        )
      )
        target("type", m[0]);
    }
  }
  if (!restricted) return;
  const limit = line.match(
    /\b(?:no|zero) (?:additional )?(?:costs?|charges?|fees?)\b/i,
  );
  if (limit) target("budget", limit[0]);
  if (
    /^(?:no need for|no|skip|exclude|remove|omit|never|do not|don['’]t)\s/i.test(
      line,
    ) &&
    !/[;,]|\b(?:and|but|or|if|unless|have)\b/i.test(line) &&
    !limit &&
    !products.test(line) &&
    !valid.some(same)
  )
    target(feature, line);
  const groups = line.split(/,?\s+but\s+|,\s*(?=only\b)|\s+and\s+(?=with\b)/i);
  for (const group of groups) {
    const left = group.match(/^(.+?)\s+(?:without|with no|except)\s+/i)?.[1];
    if (left) {
      const positive = left.match(
        /\b(?:support|include|allow|offer)\s+(.+)$/i,
      )?.[1];
      if (positive) target(feature, positive);
    }
    const tail = group.match(
      /(?:^|\s)(without|with no|except|neither)\s+(.+)$/i,
    );
    if (
      tail &&
      !limit &&
      !products.test(tail[2]) &&
      !/\b(?:if|maybe|unless|but|include|add|only)\b/i.test(tail[2])
    ) {
      const phrases = tail[2].split(/\s+(?:or|nor)\s+/i);
      if (phrases.length === 1) target(feature, tail[0].trim());
      else
        for (const phrase of phrases)
          target(
            feature,
            phrase.replace(/\s+(?:is|are) (?:needed|required)$/i, ""),
          );
    }
    if (
      groups.length > 1 &&
      /^(?:only for|no |include |add |allow |with )/i.test(group) &&
      !products.test(group)
    )
      target(feature, group);
  }
}
