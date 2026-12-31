import type { AnalyzeResponse } from "./contract";
type Code = Extract<AnalyzeResponse, { ok: false }>["error"]["code"];
export class AnalysisError extends Error {
  constructor(readonly code: Code) {
    super(code);
  }
}
const messages: Record<Code, string> = {
  not_configured: "AI review is not configured. Your request is still here.",
  invalid_input:
    "Enter a request of 1–4,000 characters and choose a supported template.",
  rate_limited: "The request limit was reached. Try again later.",
  busy: "The AI service is busy or unreachable. Please retry.",
  timeout: "The AI review timed out. Please retry.",
  bad_output: "The AI response was incomplete or unreadable. Please retry.",
  context_failed:
    "The meaning check did not finish, so nothing has been reviewed. Your message is still here.",
};
export function fail(code: Code, status?: number) {
  const body: AnalyzeResponse = {
    ok: false,
    contract: "1.0",
    error: { code, message: messages[code], retry: code !== "invalid_input" },
  };
  return Response.json(body, {
    status:
      status ??
      {
        not_configured: 503,
        invalid_input: 400,
        rate_limited: 429,
        busy: 503,
        timeout: 504,
        bad_output: 502,
        context_failed: 502,
      }[code],
    headers: { "Cache-Control": "no-store" },
  });
}
