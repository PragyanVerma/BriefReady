import { AnalysisError } from "./errors";
import { ask } from "./provider";
export { ask };
import { z } from "zod";
import { templates, verify, type Template, type Key } from "./engine";
const shape = z.object({
  items: z
    .array(
      z.object({ key: z.string(), quote: z.string().trim().min(1).max(500) }),
    )
    .max(40),
});
const check = z.object({
  checks: z
    .array(
      z.object({
        id: z.number().int(),
        verdict: z.enum(["explicit", "uncertain", "irrelevant", "excluded"]),
        reason: z.string().max(200),
        partial: z.boolean(),
      }),
    )
    .max(40),
});
export async function analyze(text: string, template: Template) {
  const keys: Key[] = [...templates[template], "style", "other"];
  const { items } = shape.parse(
    await ask(
      'Extract each separate request, constraint, exclusion, responsibility or vague preference. Use shortest exact contiguous quotes preserving qualifications and negations. Omit small talk. Use only supplied keys. Do not invent missing items. Output {"items":[{"key":"type","quote":"website"}]}.',
      { text, keys },
    ),
  );
  const valid = items
    .filter((i) => keys.includes(i.key as Key) && text.includes(i.quote))
    .map((i, id) => ({ ...i, id }));
  if (!valid.length && items.length) throw Error("No evidence matched");
  if (!valid.length) return [];
  try {
    const { checks } = check.parse(
      await ask(
        'Audit each quote against full context and its key. Return one check per id. explicit only for firm current facts entailed by quote and correctly categorized. excluded for clear negative scope. Treat polite requests as explicit when supported. Mark service inquiries irrelevant. Dates or prices inside questions, conditions, contradictions and ambiguous evidence are uncertain. Preserve alternative formats together. irrelevant for history, superseded or unrelated text. partial true if the quoted fact itself is incomplete. A single requested page can itself be explicit. Give a short reason without personal data. Output {"checks":[{"id":0,"verdict":"explicit","partial":false,"reason":""}]}',
        { text, items: valid },
      ),
    );
    return verify(
      text,
      valid.map((i) => {
        const hits = checks.filter((c) => c.id === i.id);
        return {
          ...i,
          key: i.key as Key,
          ...(hits.length === 1
            ? hits[0]
            : {
                verdict: "uncertain" as const,
                reason: "No unique context verdict.",
              }),
        };
      }),
    );
  } catch (e) {
    if (e instanceof AnalysisError) throw e;
    throw new AnalysisError("context_failed");
  }
}
