import { inspectRelease } from "./semantic";
import { formatBrief, createDraft } from "../lib/brief";
import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { z } from "zod";
import { ask, extract, review } from "../lib/ai";
import { detect, templates } from "../lib/engine";
import { assemble } from "../lib/result";
import { AnalysisError } from "../lib/errors";
import { locate } from "../lib/text";
import { provider, reviewBudget } from "../lib/provider";
import { development, type Example } from "./development";
import { credits, score, summary, type Prediction } from "./scoring";

const methods = ["simple", "evidence", "briefready"] as const;
type Method = (typeof methods)[number];
const shape = z.strictObject({
  items: z
    .array(
      z.strictObject({
        key: z.string(),
        quote: z.string(),
        sentence: z.string(),
        excluded: z.boolean(),
      }),
    )
    .max(100),
  missing: z.array(z.string()).max(100),
});
const schema = z.toJSONSchema(shape);
delete schema.$schema;
const instructions =
  "Return only confirmed facts in items. Include explicit exclusions with excluded=true. Supply the quote and source sentence for each fact. Return missing decisions from decisions, including incomplete page lists. Uncertain information is open, not absent.";
const strong =
  extract +
  " Resolve corrections and reject guesses, questions, history and conditions. Respect the scope of negatives and distinguish firm exclusions. Do not confirm unsupported languages. ";
async function run(ref: Example, method: Method) {
  const config = provider()!;
  const start = Date.now(),
    budget = reviewBudget();
  budget.retries = 0;
  let release: ReturnType<typeof inspectRelease> | undefined;
  let confirmed: Prediction[] = [],
    missing: string[] = [],
    error: string | null = null;
  const { text } = ref;
  try {
    const template = detect(text);
    if (method === "briefready") {
      const { items, rejected } = await review(text, template, budget);
      const result = assemble(text, template, items, rejected, "ai");
      release = inspectRelease(
        ref,
        result,
        formatBrief(createDraft(text, result)),
      );
      confirmed = result.findings
        .filter((f) => f.status === "Confirmed")
        .map((f) => ({
          quote: f.quote,
          start: f.span.start,
          excluded: f.kind === "exclusion",
        }));
      missing = result.decisions
        .filter((d) => d.status === "Missing")
        .map((d) => d.key);
    } else {
      const answer = shape.parse(
        await ask(
          (method === "simple" ? "Summarise the project. " : strong) +
            instructions,
          {
            text,
            keys: [...templates[template], "style", "other"],
            decisions: templates[template],
          },
          schema,
          budget,
        ),
      );
      confirmed = answer.items.map(({ quote, sentence, excluded }) => {
        const position = locate(text, quote, sentence);
        return {
          quote,
          excluded,
          start: position.ambiguous ? -1 : position.start,
        };
      });
      missing = answer.missing;
    }
  } catch (e) {
    error = e instanceof AnalysisError ? e.code : "bad_output";
    confirmed = [];
    missing = [];
  }
  const u = budget.usage;
  return {
    method,
    ms: Date.now() - start,
    error,
    ...score(ref, confirmed, missing),
    release,
    cost: credits(u, config.name, config.model),
    calls: u.calls,
    tokens: u.tokens,
    input: u.input,
    output: u.output,
    cached: u.cached,
  };
}
it.runIf(process.env.EVALUATE === "development")(
  "compares methods on 12 public development cases",
  async () => {
    const config = provider();
    if (!config)
      throw Error("Set a model and server credentials before running.");
    const rows: (Awaited<ReturnType<typeof run>> & { id: number })[] = [];
    for (const [i, ref] of development.entries()) {
      // Rotate method order to distribute cold starts across the three methods.
      for (let j = 0; j < methods.length; j++) {
        const row = {
          id: i + 1,
          ...(await run(ref, methods[(i + j) % methods.length])),
        };
        rows.push(row);
        console.log("BR_ROW " + JSON.stringify(row));
        if (row.error === "not_configured" || row.error === "rate_limited")
          throw Error("Provider rejected evaluation. No further calls.");
      }
    }
    const results = methods.map((method) => ({
      method,
      ...summary(rows.filter((r) => r.method === method)),
    }));
    for (const result of results)
      console.log("BR_RESULT " + JSON.stringify(result));
    writeFileSync(
      "results-development-v2.json",
      JSON.stringify(
        {
          provider: config.name,
          model: config.model,
          rows,
          anchorComparison: results,
          releaseChecks: rows
            .filter((r) => r.method === "briefready")
            .map((r) => ({ id: r.id, error: r.error, ...r.release })),
        },
        null,
        2,
      ),
    );
  },
  1800000,
);
