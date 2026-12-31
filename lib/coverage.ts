import type { Key, Template } from "./engine";
import { sentences } from "./text";
import { history, clause } from "./scope";
type Row = { key: Key; quote: string; sentence?: string };
export const numberWord = String.raw`(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)`;
export const pageCount = new RegExp("\\b" + numberWord + "[ -]pages?\\b", "i");
export const eventPurpose =
  /\b(?:opening|launch|anniversary|ceremony|fundraiser|conference|festival|fair|exhibition)$/i;
export const changeCue =
  /\b(?:actually|instead|scratch that|changed my mind|correction|on second thought|make that|make it|sorry,? i meant|updated requirement|replace|change .{1,55} to|increase (?:it )?to|reduce (?:it )?to|rather than|no longer need|finali[sz]e)\b/i;
const assets = /\b(?:photos?|photographs?|pictures?|images?|logos?|footage)\b/i;
const writing =
  /\b(?:copy|text|descriptions?|introductions?|content|articles?)\b/i;
const commitment =
  /\b(?:will|shall|must|need to|have to|already have|can supply)\b/i;
const role = /\b(?:we|i|you|my [\w-]+|our [\w-]+|the [\w-]+)\b/i;
// Propose only contiguous source slices. Every row still goes through the
// context audit. Don't reassign uncertain repeated occurrences to a new sentence.
export function cover(
  text: string,
  template: Template,
  original: Row[],
  unsafe: RegExp,
) {
  const rows = original.slice(),
    website = template === "Website",
    action = website ? "features" : "deliverables";
  let hadCount = false;
  for (const { body } of sentences(text)) {
    const s = body.replace(/[.!;]+$/, "");
    if (unsafe.test(body) || body.includes("█")) continue;
    const here = (r: Row) => r.sentence === body;
    function offer(key: Key, q?: string, replace = false) {
      if (
        !q?.trim() ||
        !s.includes(q) ||
        rows.length >= 100 ||
        history.test(clause(s, q))
      )
        return;
      q = q.trim();
      if (s.indexOf(q) !== s.lastIndexOf(q)) return;
      const same = rows.filter(
        (r) =>
          here(r) &&
          (q!.includes(r.quote) || r.quote.replace(/[.!]$/, "").includes(q!)),
      );
      if (!replace && same.length) return;
      if (same.length) {
        Object.assign(same[0], { key, quote: q });
        for (const row of same.slice(1)) rows.splice(rows.indexOf(row), 1);
      } else rows.push({ key, quote: q, sentence: body });
    }
    if (
      /\b(?:ignore|withdraw|cancel|drop) (?:the |our )?(?:earlier|previous|prior) (?:request|requirement|instruction)\b/i.test(
        s,
      )
    ) {
      offer("other", s, true);
      continue;
    }
    const currentSite = s.match(
      /\bnew (?:web)?site(?= (?:only )?(?:needs?|must|should)\b)/i,
    )?.[0];
    if (website && currentSite && history.test(s))
      offer("type", currentSite, true);
    const heading = s.match(
      /^(?:an? )?((?:e-commerce )?website|online store|landing page|mobile app(?:lication)?|brochure|poster|logo|video)(?: for [^,:;!?]+)?$/i,
    );
    if (
      heading &&
      !rows.some((r) => here(r) && r.key === "type") &&
      !/\b(?:might|maybe|or|if|instead|previous)\b/i.test(s)
    )
      offer("type", s, true);
    const count = s.match(pageCount)?.[0];
    if (count && website) {
      hadCount = true;
      const product = s.match(
        new RegExp(pageCount.source + "\\s+((?:web)?site)\\b", "i"),
      )?.[1];
      offer("pages", count, true);
      if (product) offer("type", product, true);
    } else if (hadCount && changeCue.test(s)) {
      const value = s.match(
        new RegExp(
          "(?:make (?:that|it)|increase (?:it )?to|reduce (?:it )?to|i meant|correction:?)\\s+(" +
            numberWord +
            ")(?: instead)?$",
          "i",
        ),
      )?.[1];
      if (value) offer("pages", value, true);
    }
    for (const row of rows.filter(here)) {
      if (
        /\b(?:no longer need|no longer want|no longer require)\b/i.test(s) &&
        !/\b(?:but|and|or)\b/i.test(s)
      )
        row.quote = s;
      const q = row.quote.replace(/[.!]$/, "");
      const capability = q.match(
        /^(?:an? )?((?:online )?(?:booking|ordering|reservation|ticketing)) ((?:web)?site)$/i,
      );
      if (website && row.key === "type" && capability) {
        row.quote = capability[2];
        offer("features", capability[1]);
      }
      if (
        /\b(?:will|must|shall) (?:approve|sign off)\b/i.test(q) &&
        !/\band\b/i.test(q)
      )
        row.key = "approval";
      if (
        website &&
        /^(?:a |an )?(?:blog|forum|search|shopping cart|booking system|newsletter signup)$/i.test(
          q,
        ) &&
        ["pages", "other", "deliverables"].includes(row.key)
      )
        row.key = "features";
      if (
        !website &&
        row.key === "other" &&
        eventPurpose.test(q) &&
        /\bfor\s/i.test(s)
      )
        row.key = "audience";
      if (
        !website &&
        /^(?:A[0-9]|square|portrait|landscape|vertical|horizontal)\b/i.test(q)
      )
        row.key = "deliverables";
      if (/\b(?:deadline|due|by)\s+\d{1,2}\/\d{1,2}/i.test(q))
        row.key = "deadline";
      if (/\b(?:must|should) be able to sign in\b/i.test(q)) row.key = action;
      if (
        website &&
        /\bpage$/i.test(q) &&
        !pageCount.test(q) &&
        !/\blanding page$/i.test(q)
      )
        row.key = "pages";
      if (
        row.key === "type" &&
        /^(?:a |an )?(?:modern|clean|sleek|professional|simple) (?:web)?site$/i.test(
          q,
        )
      ) {
        row.quote = q.split(" ").at(-1)!;
        offer("style", q.split(" ").at(-2));
      }
      if (
        row.key === "features" &&
        /^\w+(?: \w+)?$/.test(q) &&
        s.includes("a " + q) &&
        !s.includes("a " + q + " for ") &&
        /\b(?:form|blog)\b/i.test(q)
      )
        row.quote = "a " + q;
      if (
        /^(?:(?:(?:we |i )?need (?:it|this) |(?:it )?(?:must be |should be )?(?:due|ready|delivered|finished) )?by )?(?:(?:next|this) )?(?:mon|tues|wednes|thurs|fri|satur|sun)day$/i.test(
          q,
        )
      )
        row.key = "deadline";
      if (/^(?:nothing|not too) (?:complex|complicated|fancy|busy)$/i.test(q))
        row.key = "style";
      if (
        /\b(?:new|revised|updated) (?:prices?|rates?|fees?)\b/i.test(q) &&
        /\bbut (?:with )?/i.test(q)
      ) {
        const [reference, update] = q.split(/\s+but (?:with )?/i);
        row.quote = reference;
        row.key = "other";
        offer(action, update, true);
      }
    }
    // Expand clipped alternatives before the audit, including a noun phrase
    // that ends with the first option. Never synthesize part of the source.
    for (const option of s.matchAll(
      /\b[A-Z][A-Z0-9]{1,7}(?:\s+or\s+[A-Z][A-Z0-9]{1,7})+\b/g,
    )) {
      const end = option.index + option[0].length;
      for (const row of rows.filter(here)) {
        if (!["deliverables", "other", "features"].includes(row.key)) continue;
        const start = s.indexOf(row.quote);
        if (
          start < 0 ||
          start !== s.lastIndexOf(row.quote) ||
          start >= end ||
          start + row.quote.length <= option.index
        )
          continue;
        offer(
          action,
          s.slice(
            Math.min(start, option.index),
            Math.max(end, start + row.quote.length),
          ),
          true,
        );
        break;
      }
    }
    const reference = s.match(
      /^((?:the )?same as (?:before|last time|previously|the last one))\s+but\s+(.+)/i,
    );
    if (
      reference &&
      rows.some((r) => here(r) && reference[2].includes(r.quote))
    )
      offer("style", reference[1]);
    if (history.test(s) && !/\bbut\b/i.test(s)) continue;
    for (const m of s.matchAll(
      /\b(?:quickly|asap|urgently|as soon as possible|soon)\b/gi,
    ))
      offer("deadline", m[0], true);
    const relative = s.match(
      /\b(?:(?:at least |no later than )?(?:an?|one|two|three|\d+) (?:days?|weeks?|months?) )?(?:before|after) (?!it was\b)[^,.!?;]+$/i,
    )?.[0];
    if (
      relative &&
      !/\b(?:approve|review|check|sign off)\b/i.test(s) &&
      /\b(?:live|launch|ready|due|deliver|finish|need|website|deadline|complete|by)\b/i.test(
        s,
      ) &&
      !/\b(?:last|previous|until|ago)\b/i.test(s)
    )
      offer("deadline", relative, true);
    const dependency = s.match(
      /\bwithin (?:\d+|an?|one|two|three|four|five|six|seven|eight|nine|ten) (?:days?|weeks?|months?) (?:of|from|after) .+$/i,
    )?.[0];
    if (dependency) offer("deadline", dependency, true);
    const by = s.match(/\bby (\d{1,2} [A-Za-z]+(?: \d{4})?)\b/i)?.[1];
    if (by && !/\b(?:workshop|event)\b/i.test(s)) offer("deadline", by, true);
    if (
      /\b(?:if|unless)\b/i.test(s) &&
      /\b(?:below|under|less than|exceeds?|above)\b/i.test(s) &&
      /[₹€$£]/.test(s)
    ) {
      for (const r of rows.filter(here))
        if (r.key === "budget")
          r.quote = s.slice(s.search(/\b(?:if|unless)\b/i));
    }
    if (/[?]/.test(body)) continue;
    if (
      /^(?:we |i )?(?:do not|don['’]t) need\b.*\b(?:hosting|domain)\b.*\balready have\b/i.test(
        s,
      )
    )
      offer("hosting", s, true);
    const editing =
      s.match(
        /\b(?:[\w-]+ )?(?:must|should|will|need to|needs to) be able to (?:update|edit|change|upload|manage|add|remove|publish)\b.*$/i,
      )?.[0] ??
      s.match(
        /\b(?:i|we) (?:need|want) to (?:update|edit|change|upload|manage|publish)\b.*$/i,
      )?.[0];
    if (editing) {
      const parts = editing.split(
        /\s+and (?=(?:upload|add|edit|change|manage|update|publish)\b)/i,
      );
      for (const q of parts) offer(action, q, true);
      continue;
    }
    const hasAssets = assets.test(s);
    const sections = s.split(
      /,\s*(?:but |and )?|\s+but\s+|\s+and\s+(?=(?:i |you |we |my |our |the |written |product |add |keep |upload |update ))/i,
    );
    for (const [idx, q] of sections.entries()) {
      const prior = sections[idx - 1] || "";
      if (
        /\b(?:update|change|revise|keep|add)\b/i.test(q) &&
        /\b(?:prices?|layout|phone number|rates?)\b/i.test(q) &&
        !/\b(?:if|maybe|could|possibly|unless)\b/i.test(s)
      ) {
        offer(action, q, true);
        continue;
      }
      if (!commitment.test(q) && !(idx && /already have/i.test(prior)))
        continue;
      if (!role.test(q) && !commitment.test(prior)) continue;
      const pronoun = /\b(?:them|these|those|it)\b/i.test(q);
      const image =
        assets.test(q) || (pronoun && hasAssets && assets.test(prior));
      const words = writing.test(q) || (pronoun && writing.test(prior));
      if (!image && !words) continue;
      const key = website ? (image ? "images" : "text") : "responsibilities";
      if (
        !/\b(?:send|share|take|supply|provide|write|edit|create|deliver|prepare|already have|upload|produce|bring|give)\b/i.test(
          q + " " + prior,
        )
      )
        continue;
      if (pronoun && /\b(?:don['’]t|do not) have\b/i.test(prior))
        offer(key, q, true);
      else if (pronoun && image && /\b(?:share|send)\b/i.test(q)) {
        for (const r of rows.filter(here))
          if (assets.test(r.quote) && !r.quote.includes(q))
            rows.splice(rows.indexOf(r), 1);
        offer(key, q, true);
      } else offer(key, q, true);
    }
  }
  return rows;
}
