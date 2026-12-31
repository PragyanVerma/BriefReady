import { reconcile, sourceQuote } from "./evidence";
import { AnalysisError } from "./errors";
import { ask, reviewBudget } from "./provider";
export { ask };
import { sentences } from "./text";
import { z } from "zod";
import { templates, verify, type Template, type Key } from "./engine";
import type { Rejected } from "./contract";

const candidate = z.object({
  key: z.string(),
  quote: z.string(),
  sentence: z.string(),
});
const audit = z.object({
  id: z.number(),
  verdict: z.enum(["explicit", "uncertain", "irrelevant", "excluded"]),
  reason: z.string(),
  partial: z.boolean(),
  question: z.string(),
});
function schema(name: string, row: z.ZodObject) {
  const result = z.toJSONSchema(
    z.strictObject({ [name]: z.array(row.strict()) }),
  );
  delete result.$schema;
  return result;
}

const auditSchema = schema("checks", audit);
export const extract = `Extract client requirements. Return an object with an items array. Each item needs:
key: one exact string from keys. Use type for the product even when described with a price. Use other for the business and what it sells. Use audience for goals and target users. Use style for subjective design. Use features (deliverables if unavailable) for user actions, languages, integrations and device support. Use hosting for paid domains and hosting. Use budget for cost limits. Use other if no key fits.
quote: verbatim contiguous evidence with qualifications, alternatives and negations. For a single capability keep the full action and object. Keep language pairs together. Split lists into one item per independent feature.
sentence: copy its entire source sentence exactly including punctuation and quotation marks.
Read every sentence including reported client speech. Extract product, business context, goals, constraints, exclusions, responsibilities and vague preferences separately. Keep both sides of corrections under the same key. Distinguish supplied assets from deliverables. Skip greetings, headers and instructions to the tool. Never guess. Keep each owner and action together. Split price changes from design references. Put named pages and counts under pages, never in type. Type names the product without counts or styling. Use images and text for assigned materials when available. Record short urgency words separately. Keep pronouns exactly as written, never insert explanations or brackets. Preserve dates relative to events and each independent editing permission. Check for omitted clauses before returning.`;
const check =
  "Audit each quote against full context and key. One check per id. Explicit only for firm current facts entailed by the quote. Judge only the targeted phrase in each item using its original sentence. Use excluded for a prohibited feature or rejected product, including each object of a shared negative. Treat a request not to remove something as explicit retention. Do not transfer a restriction to the project itself. Not only is additive. A contrast with only can specify who gets access. Missing information and indecision are uncertain, not exclusions. Treat polite requests as explicit when supported. Keep both original and corrected counts, amounts or dates as separate explicit facts for replacement tracking. If non-English wording may alter a fact mark it uncertain and explain why. Never infer a date from a relative deadline. Mark service inquiries, compliments and past history irrelevant. Dates or prices inside questions, conditions, conflicts and vague evidence are uncertain. Preserve alternative formats together. Set partial true only if the individual fact itself is incomplete. A single requested page or feature can be explicit even when the list is incomplete. A directly quoted or reported current requirement is valid. A required capability phrased as should is firm unless qualified. When audience contains a general goal but no specific users, set partial true. Keep goals and business context even when they are not deliverables. Existing assets that the client says they have are explicit facts for each listed material. Possession alone does not exclude a feature or commission new work. Firm promises by the client, their family, team or suppliers to provide materials are explicit responsibilities, never irrelevant background. Preserve qualifications and references even for short requests. Flag subjective styling. Assess each requested service independently of affordability. A clear request for a paid service is explicit even if the budget conflicts. Compare cost constraints across sentences. Do not assume paid means recurring or that a payment provider charges a specific fee. Distinguish uncertain funding from an explicit requested feature. When a phrase refers to an event dated in the message, a firm relative interval is explicit even if no final date was calculated. An access requirement to edit or upload is separate from who supplies materials. Treat quantified changes as explicit even if they replace a prior request. A change requested alongside a reference to previous work is current. Use no more than twelve words for reasons, empty strings for unnecessary fields. Explain doubt briefly without personal data. For uncertain items suggest one short question without introducing names, dates or numbers. Otherwise return an empty question.";
export async function review(
  text: string,
  template: Template,
  budget = reviewBudget(),
) {
  const keys: Key[] = [...templates[template], "style", "other"];
  const extractSchema = schema("items", candidate);
  const raw = await ask(extract, { text, keys }, extractSchema, budget);
  const { items } = z.object({ items: z.array(z.unknown()) }).parse(raw);
  const rejected: Rejected[] = [];
  const candidates = items.flatMap((entry, id) => {
    const row = candidate.partial({ sentence: true }).safeParse(entry);
    // General projects store functionality under deliverables.
    if (row.success && template === "General" && row.data.key === "features")
      row.data.key = "deliverables";
    if (
      !row.success ||
      !keys.includes(row.data.key as Key) ||
      !row.data.quote.trim()
    ) {
      rejected.push({
        value: "Suggestion " + (id + 1),
        reason: "Badly formed",
      });
      return [];
    }
    const quote = sourceQuote(text, row.data.quote);
    if (!quote) {
      rejected.push({
        value: row.data.quote,
        reason: "Quote not in the message",
      });
      return [];
    }
    return [{ ...row.data, quote, key: row.data.key as Key }];
  });
  const valid = reconcile(text, template, candidates).map((row, id) => ({
    ...row,
    id,
  }));
  // Expand only isolated quoted obligations, before the independent context check.
  for (const { body } of sentences(text)) {
    if (
      !/^["“‘'].+\b(?:must|shall|required to)\b.+[.!]["”’']$/i.test(body) ||
      /[,;]|\b(?:but|also|or)\b/i.test(body)
    )
      continue;
    const matches = valid.filter(
      (row) => row.sentence === body && row.key === "features",
    );
    const row = matches[0];
    if (
      matches.length === 1 &&
      row.key === "features" &&
      text.indexOf(row.quote) === text.lastIndexOf(row.quote)
    ) {
      row.quote = body;
      row.sentence = body;
    }
  }
  if (!valid.length) {
    if (items.length) throw new AnalysisError("bad_output");
    return { items: [], rejected, usage: budget.usage };
  }
  try {
    const result = await ask(
      check,
      { text, items: valid },
      auditSchema,
      budget,
    );
    const { checks } = z
      .object({
        checks: z.array(
          audit.extend({
            question: z.string().default(""),
            partial: z.boolean().default(false),
          }),
        ),
      })
      .parse(result);
    const byId = new Map(checks.map((c) => [c.id, c]));
    if (
      checks.length !== valid.length ||
      byId.size !== valid.length ||
      valid.some((i) => !byId.has(i.id))
    )
      throw new AnalysisError("context_failed");
    const proposals = valid.map((i) => {
      const c = byId.get(i.id)!;
      return { ...i, ...c, reason: c.reason.slice(0, 200) };
    });
    return { items: verify(text, proposals), rejected, usage: budget.usage };
  } catch (e) {
    if (e instanceof AnalysisError && e.code !== "bad_output") throw e;
    throw new AnalysisError("context_failed");
  }
}
export async function analyze(text: string, template: Template) {
  return (await review(text, template)).items;
}
