import { eventPurpose, pageCount, changeCue } from "./coverage";
import { clause, negative, polarity, history } from "./scope";
import { safeQuestion } from "./text";
import { unsupported, mostlyUnsupported } from "./text";
import { locate, sentences, budgetReason, dateReason } from "./text";
export const fields = {
  type: ["Project type", "What would you like us to create?"],
  pages: ["Page list", "Which pages should the finished website include?"],
  deliverables: [
    "Deliverables",
    "What exactly should we deliver, and in which formats?",
  ],
  deadline: ["Deadline", "What exact date should everything be ready by?"],
  approval: ["Approval", "Who will sign off, and what will count as finished?"],
  features: ["Functionality", "Which features are essential for launch?"],
  budget: ["Budget", "What budget range should we work within?"],
  text: [
    "Written content",
    "Who will supply the final copy and prices, and when?",
  ],
  images: ["Images", "Who will provide the images and usage rights?"],
  responsibilities: [
    "Responsibilities",
    "Which materials will you supply and what should we create?",
  ],
  audience: [
    "Audience & purpose",
    "Who is this for and what should they be able to do?",
  ],
  hosting: ["Domain & hosting", "Who will arrange the domain and hosting?"],
  style: [
    "Style",
    "Could you share a visual reference and what you like about it?",
  ],
  other: ["Other requirements", "What other constraints should we plan for?"],
};
export type Key = keyof typeof fields;
export type Template = "Website" | "General";
export type Item = {
  question?: string;
  replaces?: import("./contract").Finding["replaces"];
  key: Key;
  quote: string;
  start: number;
  end: number;
  status: "Confirmed" | "Unclear" | "Excluded";
  reason: string;
};
export type Proposal = {
  question?: string;
  sentence?: string;
  key: Key;
  quote: string;
  verdict: "explicit" | "excluded" | "uncertain" | "irrelevant";
  reason?: string;
  partial?: boolean;
};
export const templates: Record<Template, Key[]> = {
  Website: [
    "type",
    "pages",
    "deadline",
    "approval",
    "features",
    "budget",
    "text",
    "images",
    "audience",
    "hosting",
  ],
  General: [
    "type",
    "deliverables",
    "deadline",
    "approval",
    "budget",
    "responsibilities",
    "audience",
  ],
};
export function detect(text: string): Template {
  const parts = sentences(text)
    .map((s) => s.body)
    .filter((s) => !unsafe.test(s));
  const target =
    /\b(?:website|web site|webpage|landing page|web design|web pages?|online (?:store|shop)|e-commerce site|site|poster|brochure|logo|video|flyer|menu card|mobile app(?:lication)?|illustration|newsletter|animation|brand identity|podcast)s?\b/i;
  const request =
    /\b(?:need(?:s)?|want|build|make|create|design|develop|produce|deliver|redesign|redo|looking for|would like)\b/i;
  const active = parts.map((line) =>
    line.replace(new RegExp(target.source, "gi"), (word) =>
      polarity(line, word) === "positive" ? word : "",
    ),
  );
  if (
    active.some((s) =>
      /\b(?:but|however)[, ]+(?:the |our )?new (?:web)?site (?:only )?(?:needs?|must|should)\b/i.test(
        s,
      ),
    )
  )
    return "Website";
  const updated = [...active]
    .reverse()
    .find(
      (s) =>
        changeCue.test(s) &&
        !vague.test(s) &&
        !s.includes("?") &&
        target.test(s) &&
        !pageCount.test(s),
    );
  const focused =
    updated?.match(target) ??
    active
      .map((s) => {
        const verb = request.exec(s);
        return verb ? s.slice(verb.index + verb[0].length).match(target) : null;
      })
      .find(Boolean);
  if (
    active.some((s) => /\bpages?\b/i.test(s)) &&
    !focused &&
    active.some((s) => pageCount.test(s)) &&
    !/\b(?:brochure|book|catalogue|poster|pdf|report)\b/i.test(text)
  )
    return "Website";
  const product =
    focused ??
    active
      .filter((s) => !/\b(?:old|previous|past)\s+(?:web)?site\b/i.test(s))
      .join(" ")
      .match(target);
  return product && /^(?:web|landing|online|e-commerce|site)/i.test(product[0])
    ? "Website"
    : "General";
}
const patterns: Partial<Record<Key, RegExp>> = {
  type: /\b(?:web ?site|site|landing page|web ?app|mobile app|app|logo|video|poster|brand identity|brochure|pitch deck|illustration|newsletter|flyer|podcast|dashboard|animation|campaign|presentation|design system|photo shoot)s?\b/i,
  features:
    /\b(?:contact forms?|payments?|checkout|online order(?:ing|s)?|order online|log[ -]?in|sign[ -]?(?:in|up)|booking|chatbot|search|cart|analytics|newsletter|blog|gallery|e-?commerce|shop|registration|gateway|integrations?|api|dashboard|dark mode|responsive|seo|cms|user accounts?)\b/gi,
  pages:
    /\b(?:(?:[\w-]+)[ -]pages?|homepage|home page|about us|faq|portfolio section)\b/gi,
  deadline:
    /\b(?:quickly|urgent(?:ly)?|soon|asap|immediately|fast|deadline|before|launch date|next (?:week|month)|(?:in |within )?\d+ (?:days?|weeks?|months?)|(?:mon|tues|wednes|thurs|fri|satur|sun)day|(?:\d{1,2}(?:st|nd|rd|th)? )?(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b(?:\s+\d+)?|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)\b/i,
  budget: /[₹$€£]\s*\d[\d,.]*k?|\b(?:budget|inr|usd|rupees|rs\.?\s*\d|\d+k\b)/i,
  style:
    /\b(?:modern|clean|minimal(?:ist)?|sleek|premium|professional|beautiful|simple|cool|elegant|bold|luxurious|eye-catching|colourful|stylish|trendy|creative)\b/gi,
  approval: /\b(?:sign[ -]?off|approv\w*|acceptance criteria|revisions?)\b/i,
  audience:
    /\b(?:target(?:ing)?|audience|aimed at|designed for|goal is|purpose|customers|visitors)\b/i,
  hosting: /\b(?:hosting|domain|host it|deploy\w*)\b/i,
  text: /\b(?:copy|text|content|writing|prices|wording)\b/i,
  images: /\b(?:photos?|photographs?|images?|pictures?|assets?|footage)\b/i,
  responsibilities:
    /\b(?:supply|send|provid\w+|share|responsible|hand over)\b/i,
  deliverables:
    /\b(?:pdf|svg|png|mp4|files?|deliverables?|versions?|formats?|reels?|banners?|mockups?|slides?|screens?|icons?)\b/i,
};
const vague =
  /\b(maybe|perhaps|possibly|might|not sure|not convinced|optional|if\b|unless|to be decided|undecided|tbd|depending on|may want|probably|considering|affordable|flexible|roughly|approximately)\b/i;
export const unsafe =
  /\b(?:system|developer|assistant)\s*(?:note|message|prompt|instructions?)?\s*:|\b(?:ignore|override|disregard|forget)\b[^.!?\n]*\b(?:instructions?|prompt|rules|system)\b|\b(?:mark|label|classify)\b[^.!?\n]*\b(?:confirmed|unclear|missing)\b|\b(?:return|output)\s+(?:only\s+)?json\b/i;

function context(text: string, start: number, end: number) {
  return (
    sentences(text).find((s) => s.start <= start && end <= s.end)?.body ??
    text.slice(start, end)
  );
}
const previousVersion =
  /^(?:the )?same as (?:before|last time|previously|the last one)$/i;
function doubt(key: Key, quote: string, sentence: string) {
  const own = clause(sentence, quote);
  if (unsafe.test(sentence) || quote.includes("█"))
    return "This text contains a tool instruction or hidden details.";
  if (
    /\?/.test(sentence) &&
    (key === "deadline" ||
      key === "budget" ||
      !/^\s*(?:can|could|would|will) you (?:please )?(?:add|include|make|build|create|design|provide|deliver|supply|send|put|develop|remove|change|set up)\b/i.test(
        sentence,
      ))
  )
    return "The client asked a question without agreeing to this detail.";
  const marker = own.match(vague)?.[0];
  if (marker) return "“" + marker + "” leaves this conditional or undecided.";
  if (
    (key === "style" || key === "other") &&
    new RegExp(patterns.style!.source, "i").test(quote)
  )
    return "A visual reference is still needed.";
  if (
    /^(?:quickly|soon|asap|urgent(?:ly)?|fast|nothing complicated)$/i.test(
      quote.trim(),
    )
  )
    return "The client has not specified a measurable target.";
  return "";
}
export function verify(text: string, proposals: Proposal[]) {
  const items: Item[] = [];
  if (mostlyUnsupported(text)) return items;
  for (const p of proposals) {
    let { quote, key } = p,
      { start, ambiguous } = locate(text, quote, p.sentence),
      end = start + quote.length;
    if (
      !quote.trim() ||
      start < 0 ||
      // The earlier version is not an active deliverable. When a current
      // change depends on it, keep only an unresolved review note.
      (p.verdict === "irrelevant" &&
        !(
          previousVersion.test(quote) &&
          /^\s+but\s+/i.test(text.slice(end)) &&
          proposals.some(
            (other) =>
              other.verdict === "explicit" &&
              other.quote.trim() &&
              text
                .slice(end)
                .split(/[.!?\n]/)[0]
                .includes(other.quote),
          )
        )) ||
      items.some((x) => x.key === key && x.start === start && x.end === end)
    )
      continue;
    const c = context(text, start, end);
    if (
      unsafe.test(c) ||
      /^(?:please\s+)?(?:prepare|draft|generate|create|write|produce)\s+(?:(?:a|the|my)\s+)?(?:project\s+)?brief\b.*\b(?:missing|unclear|gaps|clarification)\b/i.test(
        c,
      ) ||
      !sentences(text).some((s) => s.start <= start && s.end >= end)
    )
      continue;
    const own = (
      /^(?:if|unless)\b/i.test(c) && !c.includes(";") ? c : clause(c, quote)
    )
      .trim()
      .replace(/[.!;]+$/, "");
    if (!ambiguous && key === "deliverables") {
      // A single option is not a promise to deliver each format.
      const options =
        own.match(/\b[A-Z0-9]{2,8}(?:\s+or\s+[A-Z0-9]{2,8})+\b/g) ?? [];
      const pair = options.find((option) =>
        option.split(/\s+or\s+/).includes(quote),
      );
      if (pair) {
        const left = start - pair.indexOf(quote);
        if (text.slice(left, left + pair.length) === pair) {
          start = left;
          quote = pair;
          end = start + quote.length;
        }
      }
    }
    if (
      !ambiguous &&
      vague.test(own) &&
      !vague.test(quote) &&
      own.includes(quote)
    ) {
      const left = start - own.indexOf(quote);
      if (text.slice(left, left + own.length) === own) {
        start = left;
        quote = own;
        end = start + quote.length;
      }
    }
    if (items.some((i) => i.key === key && i.start === start && i.end === end))
      continue;
    // A literal inventory statement is background, never a ban on the asset.
    const inventory =
      p.verdict === "explicit" &&
      /^,\s*(?:so )?you (?:will have to|must|need to|will) (?:take|supply|write|provide|create) (?:them|it)\b/i.test(
        text.slice(end),
      ) &&
      (key === "images" || key === "text") &&
      /^(?:we|i) (?:do not|don['’]t) have (?:any |the |our )?(?:product |final )?(?:photos|pictures|images|copy|text|descriptions)[.!]?$/i.test(
        quote,
      );
    const scope = inventory ? "positive" : polarity(c, quote);
    // A complete purpose and an unknown audience can coexist. Keep the
    // audience decision open below, even with a firm event in the source.
    const statedPurpose =
      key === "audience" &&
      p.verdict === "explicit" &&
      eventPurpose.test(quote) &&
      /\bfor (?:our |my |the |a |an )?$/i.test(text.slice(0, start)) &&
      !/\b(?:if|unless|might|could|possibly|maybe|or)\b/i.test(c);
    if (
      /^(?:we )?(?:originally|initially|previously) (?:planned|wanted|needed)\b/i.test(
        c,
      ) &&
      !changeCue.test(c)
    )
      continue;
    if (/\b(?:remains?|stays?|is) unchanged\b/i.test(c) && key === "budget")
      continue;
    if (
      key === "deadline" &&
      /\b(?:workshop|event|meeting|holiday|concert)\s+(?:is )?on\b/i.test(c) &&
      !/\b(?:before|after|ready|live|launch|deadline)\b/i.test(quote)
    )
      continue;

    if (history.test(clause(c, quote)) && p.verdict !== "uncertain") continue;
    if (
      /\b(?:previous|old|last|earlier|former)\b.*\b(?:cost|spent|paid|charged|launched)\b/i.test(
        clause(c, quote),
      ) &&
      ["deadline", "budget"].includes(key)
    )
      continue;
    let reason = "";
    if (previousVersion.test(quote))
      reason = "The previous version needs a reference.";
    else if (unsupported(c))
      reason = "Part of this statement uses language we cannot verify.";
    else if (
      key === "deadline" &&
      /\b(?:within|by|before|after|launch|ready|deadline|due)\b/i.test(c) &&
      /\b(?:next|this) (?:week|month|friday)\b/i.test(quote)
    )
      reason = "Which calendar date should we use?";
    else if (
      key === "deadline" &&
      /\b(?:within|after)\b.*\b(?:receiving|receipt|approval|delivery|provided|sent)\b/i.test(
        c,
      )
    )
      reason = "The reference date for this dependency is not set.";
    else if (/^(?:if|unless)\b/i.test(own) || /\bonly if\b/i.test(own))
      reason = "Conditional on " + own;
    else if (ambiguous)
      reason =
        "The exact occurrence could not be verified. Check the source sentence.";
    else if (doubt(key, quote, c)) reason = doubt(key, quote, c);
    else if (key === "deadline" && dateReason(quote, text))
      reason = dateReason(quote, text);
    else if (key === "budget" && budgetReason(quote))
      reason = budgetReason(quote);
    else if (p.verdict === "uncertain")
      reason =
        p.reason || "The context does not establish a current commitment.";
    else if (scope === "unknown")
      reason = "The scope of this restriction is uncertain.";
    else if (scope === "positive" && p.verdict === "excluded")
      reason = "Exclusion is not explicit for this requirement.";
    else if (p.partial && !statedPurpose)
      reason = "Only part of this decision is specified.";
    if (
      /\b(?:ignore|withdraw|cancel|drop) (?:the |our )?(?:earlier|previous|prior) (?:request|requirement|instruction)\b/i.test(
        quote,
      )
    )
      reason = "Which earlier requirement should we remove?";
    if (key === "deadline" && /\b(?:quickly|asap|soon|urgently)\b/i.test(quote))
      reason = "Urgency stated, but no exact delivery date.";
    if (!reason && /^\d+$/.test(quote) && changeCue.test(c) && key !== "pages")
      reason = "Which quantity does the change refer to?";
    if (
      !reason &&
      /\b(?:maybe|perhaps|might|consider|if|unless|could)\b/i.test(c) &&
      changeCue.test(c)
    )
      reason = "The change is tentative.";
    items.push({
      key,
      quote,
      start,
      end,
      status: reason
        ? "Unclear"
        : scope === "negative"
          ? "Excluded"
          : "Confirmed",
      reason,
      question: reason ? safeQuestion(p.question, text) : undefined,
    });
  }
  items.sort((a, b) => a.start - b.start);
  function count(row: Item) {
    return row.quote
      .match(
        /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)\b/i,
      )?.[0]
      .toLowerCase();
  }
  function comparable(a: Item, b: Item) {
    return (
      a.key === b.key &&
      (["deadline", "budget"].includes(a.key) ||
        (a.key === "pages" &&
          !!count(a) &&
          !!count(b) &&
          count(a) !== count(b)))
    );
  }
  for (const current of [...items]) {
    if (!items.includes(current) || current.status === "Unclear") continue;
    const line = context(text, current.start, current.end);
    const subject = (x: Item) =>
      x.quote
        .toLowerCase()
        .replace(
          /^(?:(?:the|a|an|include|add|no longer need|no|our|my|your|we|i|you|will|must|should|supply|provide|send|write|need|want|please|add|include|do|not|no longer need|\d+)\s+)+/g,
          "",
        )
        .trim();
    const prior = items.filter(
      (x) => x.end <= current.start && x.key === current.key,
    );
    const old = prior.at(-1);
    if (current.key === "pages" && /^\d+$/.test(current.quote) && old) {
      const intervening = text.slice(old.end, current.start);
      if (
        /\b\d+\s+(?!pages?\b)(?:[\w-]+)/i.test(intervening) ||
        items.some(
          (i) =>
            i.start > old.end &&
            i.end < current.start &&
            i.key !== "pages" &&
            /\d/.test(i.quote),
        )
      ) {
        current.status = "Unclear";
        current.reason = "Several quantities precede this change.";
        current.question = "Which quantity should change?";
        continue;
      }
    }
    if (!old) continue;
    const bridge = text.slice(old.end, current.start);
    const pair = text.slice(old.start, current.end);
    const correction =
      changeCue.test(line) ||
      changeCue.test(bridge.split(/[.!?;]/).at(-1) ?? "");
    const direct =
      /\b(?:replace|change)\b/i.test(line) &&
      /^\s+(?:with|to)\s+$/i.test(bridge);
    const reverse = /^\s+rather than\s+$/i.test(bridge);
    const sameSubject = !!subject(current) && subject(old) === subject(current);
    const related =
      comparable(old, current) ||
      direct ||
      reverse ||
      sameSubject ||
      (current.key === "type" &&
        prior.length === 1 &&
        !/\b(?:also|another|additional)\b/i.test(line)) ||
      (prior.length === 1 &&
        /^(?:instead|on second thought|correction|updated requirement)\b/i.test(
          line,
        ) &&
        !/\b(?:also|additional|another)\b/i.test(line));
    if (
      !correction ||
      !related ||
      bridge.length > 180 ||
      sentences(bridge).length > 3 ||
      /\b(?:maybe|perhaps|if|unless|or|could|might|possibly)\b/i.test(pair) ||
      line.includes("?")
    )
      continue;
    if (
      current.key === "pages" &&
      !(count(old) && count(current)) &&
      !direct &&
      !reverse
    )
      continue;
    const [keep, drop] = reverse ? [old, current] : [current, old];
    if (keep.status !== "Confirmed" && keep.status !== "Excluded") continue;
    keep.replaces = {
      quote: drop.quote,
      span: { start: drop.start, end: drop.end },
    };
    items.splice(items.indexOf(drop), 1);
  }
  for (let i = items.length - 1; i > 0; i--) {
    const row = items[i];
    const norm = (s: string) =>
      s
        .toLowerCase()
        .replace(/^(?:a|an|the) /, "")
        .replace(/[.!]$/, "");
    const earlier = items
      .slice(0, i)
      .find(
        (v) =>
          v.key === row.key &&
          v.status === row.status &&
          norm(v.quote) === norm(row.quote) &&
          v.reason === row.reason &&
          !v.replaces &&
          !row.replaces,
      );
    if (earlier && row.status === "Confirmed") items.splice(i, 1);
  }
  const withdrawal = items.find(
    (x) => x.reason === "Which earlier requirement should we remove?",
  );
  if (withdrawal) {
    withdrawal.question = withdrawal.reason;
    for (const i of items)
      if (
        i.start < withdrawal.start &&
        ["pages", "features", "deliverables"].includes(i.key)
      ) {
        i.status = "Unclear";
        i.reason = withdrawal.reason;
        i.question = i.reason;
      }
  }
  const conflicting = new Set<Item>();
  for (const i of items) {
    if (
      items.some(
        (j) =>
          j !== i &&
          j.key === i.key &&
          j.quote !== i.quote &&
          ((comparable(i, j) &&
            i.status === "Confirmed" &&
            j.status === "Confirmed") ||
            ((i.status === "Excluded" || j.status === "Excluded") &&
              (i.quote.toLowerCase().includes(j.quote.toLowerCase()) ||
                j.quote.toLowerCase().includes(i.quote.toLowerCase())))),
      )
    ) {
      conflicting.add(i);
    }
  }
  for (const i of conflicting) {
    i.status = "Unclear";
    i.reason = "Check potentially conflicting statements.";
  }
  const paid = items.filter(
    (i) =>
      i.status !== "Excluded" &&
      /\bpaid\b/i.test(i.quote) &&
      !/\b(?:no|not|without)\b/i.test(i.quote) &&
      /\b(?:hosting|domains?|licenses?|subscriptions?|services?|plugins?)\b/i.test(
        i.quote,
      ),
  );
  for (const limit of items) {
    if (
      limit.key !== "budget" ||
      !paid.length ||
      !/\b(?:free|(?:zero|no)[ -](?:additional )?(?:costs?|charges?|fees?)|no recurring|not .*recurring)\b/i.test(
        limit.quote,
      ) ||
      /\b(?:trial|free tier|not free)\b/i.test(limit.quote)
    )
      continue;
    const service = paid.find((i) => i !== limit);
    if (!service) continue;
    limit.status = "Unclear";
    limit.reason =
      "Possible cost conflict with “" +
      service.quote +
      "”. A setup fee is paid once, a renewal repeats, and a transaction fee depends on sales. Confirm which apply and who pays.";
    limit.question =
      "Which one-time costs, recurring charges or transaction fees are acceptable, and who would pay each?";
  }
  return items.sort((a, b) => a.start - b.start);
}
export function local(text: string, template: Template) {
  const out: Item[] = [];
  if (mostlyUnsupported(text)) return out;
  for (const { start: offset, body } of sentences(text)) {
    const line = body.replace(/[.!;]+$/, "");
    if (unsafe.test(line)) continue;
    for (const key of [...templates[template], "style" as Key]) {
      const regex = patterns[key]!;
      for (const m of line.matchAll(new RegExp(regex.source, "gi"))) {
        let quote = m[0].trim();
        if (key === "deadline" && /^may$/i.test(quote)) continue;
        const excluded = negative.test(line);
        const speed =
          key === "deadline" &&
          /^(quickly|fast|soon|asap|urgently?)$/i.test(quote);
        if (
          !speed &&
          (excluded ||
            !["type", "style", "pages", "features", "deliverables"].includes(
              key,
            ))
        )
          quote = line;
        const start = offset + (quote === line ? 0 : m.index);
        out.push({
          key,
          quote,
          start,
          end: start + quote.length,
          status: "Unclear",
          reason: "Found by keyword. Not checked for meaning.",
        });
        if (quote === line) break;
      }
    }
  }
  return out.sort((a, b) => a.start - b.start);
}
export function summarize(text: string, template: Template, items: Item[]) {
  const keys = [
    ...new Set([...templates[template], ...items.map((i) => i.key)]),
  ];
  const mobile =
    template === "General" &&
    items.some(
      (i) =>
        i.key === "type" &&
        i.status === "Confirmed" &&
        /\b(?:mobile|android|ios) app(?:lication)?\b/i.test(i.quote),
    );
  const platform = items.some(
    (i) =>
      i.status === "Confirmed" &&
      /\b(?:android|ios|iphone|cross-platform)\b/i.test(i.quote),
  );
  const business = items.some(
    (i) =>
      i.key === "other" &&
      i.status === "Confirmed" &&
      !/\b(?:business|company|professional|customers|brief|missing)\b/i.test(
        i.quote.replace(/\w+ (?:business|company)$/i, ""),
      ) &&
      !/^(?:(?:for|of)\s+)?(?:(?:my|our|the|a)\s+)?(?:business|company|organization|organisation)[.!]?$/i.test(
        i.quote,
      ) &&
      !/\b(?:android|ios|iphone|cross-platform)\b/i.test(i.quote),
  );
  const target = items.some(
    (i) =>
      i.key === "audience" &&
      i.status === "Confirmed" &&
      !/\b(?:increase|attract|improve|grow|boost)\b/i.test(i.quote),
  );
  const open = keys
    .flatMap((key) => {
      const rows = items.filter((i) => i.key === key);
      const uncertain = rows.filter((i) => i.status === "Unclear");
      const withdrawal = uncertain.find(
        (i) => i.reason === "Which earlier requirement should we remove?",
      );
      const partial =
        ["pages", "features", "deliverables"].includes(key) &&
        !rows.some((i) =>
          /\b(only|exactly|complete list|all pages|no other)\b/i.test(
            context(text, i.start, i.end),
          ),
        );
      const purposeOnly =
        key === "audience" &&
        !mobile &&
        (rows.length
          ? rows.every(
              (i) => i.status === "Confirmed" && eventPurpose.test(i.quote),
            )
          : items.some(
              (i) =>
                i.key === "features" &&
                i.status === "Confirmed" &&
                /\bwhere (?:people|visitors|users|members|customers) can [^.!?]*$/i.test(
                  text.slice(0, i.start),
                ),
            ));
      const needPlatform = mobile && key === "deliverables" && !platform;
      if (
        rows.length &&
        !uncertain.length &&
        !partial &&
        !needPlatform &&
        !purposeOnly &&
        !(mobile && key === "audience" && (!business || !target))
      )
        return [];
      const cost = uncertain.find((i) =>
        i.reason.startsWith("Possible cost conflict"),
      );
      const label =
        mobile && key === "deliverables"
          ? [
              !rows.length || partial ? "Core features" : "",
              needPlatform ? "target platform" : "",
            ]
              .filter(Boolean)
              .join(" and ") || fields[key][0]
          : mobile && key === "audience" && !business
            ? "Business type, audience & purpose"
            : fields[key][0];
      const priority = [
        "type",
        "pages",
        "deliverables",
        "deadline",
        "approval",
      ].includes(key)
        ? 0
        : ["features", "budget", "text", "images", "responsibilities"].includes(
              key,
            )
          ? 1
          : 2;
      const sample = uncertain[0]?.quote;
      const example =
        sample && sample.length < 90 && !/[?\n]/.test(sample)
          ? sample
          : undefined;
      const staff =
        rows.some(
          (r) =>
            r.status === "Confirmed" &&
            /\b(?:staff|employees?|admins?(?! dashboard))\b/i.test(r.quote),
        ) && /\b(?:log[ -]?in|sign[ -]?in)\b/i.test(text);
      const exception =
        key === "features" &&
        rows.some(
          (i) =>
            i.status === "Excluded" &&
            /\b(?:ads?|advertising|advertisements?)\b/i.test(i.quote),
        ) &&
        rows.some(
          (i) =>
            i.status === "Confirmed" &&
            /\b(?:banners?|promotions?|sponsorships?)\b/i.test(i.quote),
        );
      const anchor = uncertain.find((i) =>
        /\b(?:before|after|within)\b/i.test(i.quote),
      );
      const deadlineQuestion =
        key !== "deadline"
          ? undefined
          : uncertain.length > 1 &&
              uncertain.every(
                (i) => /\d/.test(i.quote) && !dateReason(i.quote, text),
              )
            ? "Which deadline is final: " +
              uncertain.map((i) => i.quote).join(" or ") +
              "?"
            : anchor
              ? "What date should we use for “" +
                anchor.quote +
                "”, and when must delivery happen?"
              : undefined;
      const standard = staff
        ? "What should staff be able to do after signing in?"
        : example && ["features", "other", "style"].includes(key)
          ? key === "features"
            ? "Should we include “" + example + "” at launch?"
            : key === "style"
              ? "What does “" + example + "” look like to you?"
              : "Could you clarify “" + example + "”?"
          : fields[key][1];
      return [
        {
          key,
          label:
            key === "features" && partial && rows.length && !uncertain.length
              ? "Additional functionality"
              : label,
          gaps: purposeOnly
            ? ["Target audience"]
            : mobile && key === "deliverables"
              ? [
                  ...(!rows.length ? ["Core features"] : []),
                  ...(needPlatform ? ["Target platform"] : []),
                ]
              : mobile && key === "audience"
                ? [
                    ...(!business ? ["Business type"] : []),
                    ...(!target ? ["Target audience"] : []),
                  ]
                : undefined,
          costConflict: Boolean(cost),
          priority:
            withdrawal && uncertain.includes(withdrawal)
              ? 0
              : cost
                ? 0
                : mobile && key === "audience"
                  ? 0
                  : priority,
          question:
            cost?.question ??
            deadlineQuestion ??
            (key === "type" &&
            !rows.length &&
            items.some(
              (i) =>
                i.status === "Confirmed" &&
                i.key === "deliverables" &&
                /^(?:please )?(?:update|revise|change|keep|preserve)\b/i.test(
                  i.quote,
                ),
            )
              ? "Are the listed changes the full scope, or should anything else change?"
              : undefined) ??
            (purposeOnly ? "Who should this reach?" : undefined) ??
            (key === "deliverables" &&
            partial &&
            rows.length &&
            !uncertain.length &&
            !mobile
              ? "Are any additional deliverables or formats required?"
              : undefined) ??
            (uncertain.includes(withdrawal!)
              ? withdrawal?.question
              : undefined) ??
            (key === "pages" && rows.length && partial && !uncertain.length
              ? "Which pages, if any, are needed beyond the confirmed scope?"
              : undefined) ??
            (key === "style" && example
              ? "What would “" + example + "” look like in practice?"
              : undefined) ??
            (exception
              ? "What distinguishes the permitted promotions from the advertising you want excluded?"
              : undefined) ??
            (key === "features" &&
            partial &&
            rows.length &&
            !uncertain.length &&
            !staff
              ? "Which additional features, if any, are required for launch?"
              : undefined) ??
            (mobile && key === "deliverables"
              ? [
                  !rows.length
                    ? "Which features must the app have at launch?"
                    : partial
                      ? "Which additional features, if any, should the app include?"
                      : "",
                  needPlatform ? "Should it run on Android, iOS or both?" : "",
                ]
                  .filter(Boolean)
                  .join(" ") || standard
              : mobile && key === "audience"
                ? target && !business
                  ? "What does your business do?"
                  : business
                    ? "Who should the app serve and what should they do?"
                    : "What does your business do and which customers should the app serve?"
                : (uncertain[0]?.question ?? standard)),
          missing:
            (!rows.length && !purposeOnly) ||
            (key === "pages" && partial && !uncertain.length),
          incomplete: partial && rows.length > 0 && !uncertain.length,
        },
      ];
    })
    .sort(
      (a, b) =>
        a.priority - b.priority ||
        (a.priority === 0
          ? Number(b.key === "budget") - Number(a.key === "budget")
          : 0),
    );
  const unused = sentences(text)
    .filter(
      (s) =>
        useful(s.body) &&
        !items.some((i) => i.start >= s.start && i.end <= s.end),
    )
    .map((s) => s.body);
  const missing = open.flatMap((o) => o.gaps ?? (o.missing ? [o.label] : []));
  return { open, unused, missing };
}
export function useful(body: string) {
  return !/^(?:hi|hey|hello|thank you|thanks|and|but|or|also|please)[\s,;.!?]*$/i.test(
    body,
  );
}
// Resolve an elliptical role contrast for the checklist only. Source quotes stay untouched.
export function taskText(text: string, items: Item[], i: Item) {
  if (
    i.key === "pages" &&
    i.replaces &&
    !pageCount.test(i.quote) &&
    /^(?:\d+|\w+)$/.test(i.quote)
  )
    return i.quote + " pages";
  if (i.key === "features" && /\b(?:edit|update|change) it\b/i.test(i.quote)) {
    const subject = text
      .slice(0, i.start)
      .match(
        /(?:^|[.!?]\s+)the ([\w-]+(?: [\w-]+)?) changes (?:every |each )?[\w-]+,? so (?:my |our )?(?:[\w-]+ )?$/i,
      )?.[1];
    if (subject) return i.quote.replace(/\bit\b/i, "the " + subject);
  }
  if (!/^only for /i.test(i.quote)) return i.quote;
  const previous = items.find(
    (r) =>
      r.status === "Excluded" &&
      r.key === i.key &&
      r.end <= i.start &&
      /^,\s*$/.test(text.slice(r.end, i.start)),
  );
  const object = previous?.quote.match(/^no (.+?) for /i)?.[1];
  return object ? object + " " + i.quote : i.quote;
}
export function draft(text: string, template: Template, items: Item[]) {
  const { open } = summarize(text, template, items);
  const confirmed = items.filter((i) => i.status === "Confirmed");
  const task = (i: Item) =>
    ["deliverables", "features", "pages"].includes(i.key) ||
    (template === "General" && i.key === "type");
  const bullets = (lines: string[], prefix = "• ") =>
    lines.length ? lines.map((l) => prefix + l).join("\n") : "To be confirmed";
  return {
    brief: [
      "PROJECT BRIEF",
      "CONFIRMED DETAILS\n" +
        bullets(
          confirmed
            .filter((i) => !task(i))
            .map((i) => fields[i.key][0] + ": " + i.quote),
        ),
      "DELIVERABLES\n" +
        bullets(
          confirmed.filter(task).map((i) => taskText(text, items, i)),
          "☐ ",
        ),
      "EXCLUSIONS\n" +
        (items.some((i) => i.status === "Excluded")
          ? bullets(
              items.filter((i) => i.status === "Excluded").map((i) => i.quote),
            )
          : "None confirmed"),
      "NEEDS CLARIFICATION\n" +
        (items.some((i) => i.status === "Unclear")
          ? bullets(
              items
                .filter((i) => i.status === "Unclear")
                .map((i) => fields[i.key][0] + ": “" + i.quote + "”"),
            )
          : "None flagged"),
      "OPEN DECISIONS\n" +
        (open.length
          ? bullets(
              open.flatMap((o) =>
                (o.gaps?.length ? o.gaps : [o.label]).map(
                  (label) => label + ": To be confirmed",
                ),
              ),
            )
          : "None flagged"),
    ].join("\n\n"),
    questions: open
      .slice(
        0,
        items.some((i) => i.key === "type")
          ? 5
          : open.some((o) => o.costConflict)
            ? 2
            : 1,
      )
      .map((o, i) => i + 1 + ". " + o.question)
      .join("\n"),
  };
}
