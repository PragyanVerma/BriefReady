import { resolve } from "node:path";
import ts from "typescript";
import { expect, it } from "vitest";
import examples from "../docs/contract-examples.json";
import type { Finding, Span } from "../lib/contract";

// JSON imports widen literals such as "Confirmed" to string. Type-check the
// examples as object literals in memory, so a cast cannot hide contract drift.
it("type-checks all examples against the shared request and response types", () => {
  const file = resolve("tests/contract-examples.virtual.ts");
  const source = `
    import type { AnalyzeRequest, AnalyzeResponse } from "../lib/contract";
    type Success = Extract<AnalyzeResponse, { ok: true }>;
    const examples = ${JSON.stringify(examples)} satisfies {
      request: AnalyzeRequest;
      success: Success;
      partial: Success;
      failure: Extract<AnalyzeResponse, { ok: false }>;
    };
  `;
  const options = {
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    types: [],
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
  };
  const host = ts.createCompilerHost(options);
  const read = host.readFile;
  host.readFile = (path) => (resolve(path) === file ? source : read(path));
  const program = ts.createProgram([file], options, host);
  const errors = ts
    .getPreEmitDiagnostics(program)
    .map((d) => ts.flattenDiagnosticMessageText(d.messageText, "\n"));
  expect(errors).toEqual([]);
}, 15000);

function checkQuote(
  text: string,
  { quote, span }: Pick<Finding, "quote" | "span">,
) {
  expect(span.start).toBeGreaterThanOrEqual(0);
  expect(span.end).toBeGreaterThan(span.start);
  expect(span.end).toBeLessThanOrEqual(text.length);
  expect(text.slice(span.start, span.end)).toBe(quote);
}

const { request, success, partial, failure } = examples;
it("ties every quotation to the exact source and a complete passage", () => {
  expect(success.contract).toBe("1.0");
  expect(
    success.passages
      .map(({ span }) => request.text.slice(span.start, span.end))
      .join(" "),
  ).toBe(request.text);
  for (const finding of success.findings) {
    checkQuote(request.text, finding);
    expect(finding.reason === "").toBe(finding.status === "Confirmed");
    expect(
      success.passages.some(
        (p) =>
          p.state === "Referenced" &&
          p.span.start <= finding.span.start &&
          p.span.end >= finding.span.end,
      ),
    ).toBe(true);
  }
});

it("uses half-open UTF-16 positions even after an emoji or a black-out", () => {
  const span: Span = { start: 8, end: 14 };
  for (const text of ["🌿 Mia: poster", "██████: poster"])
    checkQuote(text, { quote: "poster", span });
});

it("keeps all nine questions in priority order and links them to the right evidence", () => {
  const { decisions, findings, questions } = success;
  expect(new Set(decisions.map((d) => d.key)).size).toBe(10);
  expect(new Set(findings.map((f) => f.id)).size).toBe(findings.length);
  expect(new Set(questions.map((q) => q.id)).size).toBe(9);
  const open = decisions.filter((d) => d.status !== "Confirmed");
  expect(questions.map((q) => q.decision)).toEqual(open.map((d) => d.key));
  expect(questions.slice(0, 5).map((q) => q.decision)).toEqual([
    "pages",
    "deadline",
    "approval",
    "features",
    "budget",
  ]);
  for (const row of [...decisions, ...questions]) {
    const key = "key" in row ? row.key : row.decision;
    for (const id of row.findingIds)
      expect(findings.find((f) => f.id === id)?.decision).toBe(key);
  }
});

it("allows one confirmed page while leaving the list open and excluding login and tentative ordering", () => {
  const { decisions, findings } = success;
  const tasks = findings.filter(
    (f) =>
      f.status === "Confirmed" &&
      f.kind === "requirement" &&
      ["pages", "features", "deliverables"].includes(f.decision),
  );
  expect(tasks.map((f) => f.value)).toEqual(["Menu page"]);
  expect(decisions.find((d) => d.key === "pages")).toMatchObject({
    status: "Missing",
    findingIds: [tasks[0].id],
    note: expect.stringMatching(/\S/),
  });
  expect(findings).toContainEqual(
    expect.objectContaining({
      kind: "exclusion",
      status: "Confirmed",
      quote: "No login",
    }),
  );
  expect(findings).toContainEqual(
    expect.objectContaining({ status: "Unclear", quote: "Maybe add ordering" }),
  );
});

it("isolates the unsupported budget from the verified result", () => {
  expect(success.rejected).toEqual([]);
  expect(partial).toEqual({
    ...success,
    rejected: [{ value: "Budget ₹50,000", reason: "Quote not in the message" }],
    notices: [expect.stringMatching(/\S/)],
  });
  expect(partial.decisions.find((d) => d.key === "budget")).toMatchObject({
    status: "Missing",
    findingIds: [],
  });
  expect(partial.findings.some((f) => f.decision === "budget")).toBe(false);
});

it("returns a retryable context failure without labels", () => {
  expect(failure).toEqual({
    ok: false,
    contract: "1.0",
    error: {
      code: "context_failed",
      retry: true,
      message: expect.stringMatching(/\S/),
    },
  });
});
