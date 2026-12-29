# BriefReady

Team Predator · CodePulse 48 · Round 2

Turn an English client message into source-linked findings, an editable scope checklist and up to five follow-up questions. No login or database. The initial screen shows which analysis path is available.

## Try it in a minute

1. Choose **Bakery website**. With a configured provider select **Analyse request**. Otherwise select **Keyword help** for browser-only suggestions. This mode leaves every match Unclear.
2. Select **contact form** and inspect the highlighted words. AI review can distinguish requests from exclusions and tentative features. Review the evidence yourself.
3. Choose **Edit brief** to edit the draft and questions. Use **Copy all** or **Print / PDF** before leaving.

[Deploy this repository to Vercel](https://vercel.com/new/import?s=https%3A%2F%2Fgithub.com%2FPragyanVerma%2FBriefReady) using the Next.js preset. Configure the optional server key before deploying for live AI.

## Start in VS Code

Open the extracted folder containing package.json in VS Code. Use Node.js 22.12+ or 24 with npm. From the integrated terminal run

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:3000 and try Bakery website. No account is needed. Select sensitive words and use Redact selection. Undo all redactions to resume editing. Choose Website or General to override auto-detection. In the review, select a finding to highlight its quote, inspect remaining text and choose Edit brief. Edit either document and copy or download before refreshing. All edits are temporary.

## Configure one provider

Copy .env.example to .env.local and restart Next after editing. In Vercel use the project's server-side environment variables and redeploy the reviewed code. Never paste keys into chat, commit them, or use a NEXT_PUBLIC prefix.

Round 1 proposed Claude Opus 5.6. This branch adds Adaption as an option so we can use sponsor credits if available. The team has not verified a production model or balance. Confirm access and cost controls before enabling a funded route.

- Set `AI_PROVIDER=adaption` with `ADAPTION_API_KEY` and `ADAPTION_MODEL` for a direct hosted model that supports [structured Chat Completions](https://docs.adaptionlabs.ai/api/resources/chat/subresources/completions/methods/create). Both checks request strict JSON Schema, disable storage and request no tools. The existing unstructured benchmark prompts still use the Responses API.
- Alternatively use `AI_PROVIDER=anthropic` with `ANTHROPIC_API_KEY` and `ANTHROPIC_MODEL`. Select a model that accepts [structured Messages output](https://platform.claude.com/docs/en/build-with-claude/structured-outputs/raw-json-schema).
- Missing configuration or `AI_PROVIDER=local` returns `not_configured` for AI requests. The app never chooses another model or switches to keyword help automatically. A failed check keeps the editor input available for retry.
- Each review shares a 49-second deadline and at most one retry for transient failures. A second call audits candidates when any survive validation. Evaluation mode disables retries.
- The server accepts six attempts per IP per minute and by default 100 total attempts per instance per UTC day. Set `AI_DAILY_LIMIT` to a positive integer or 0 to pause AI. These counters live in process memory and reset on restart. Instances do not share them. Set provider spending limits separately. IP headers require a trusted proxy.

In keyword mode all analysis runs in the browser. In AI mode the masked copy goes to a Next.js server route and the selected provider. Only selected characters are masked. Masking preserves UTF-16 length so offsets still line up. The app does not write requests to a database. Hosting and AI provider policies apply. Use synthetic examples for judging. On AI failure retry or explicitly choose Keyword help.

## Architecture

- app/studio.tsx handles input, redaction, highlighting and the editable export. app/style.css contains the responsive layout.
- app/api/analyze/route.ts checks JSON, request size, origin hints and a best-effort per-IP rate limit. The API key stays on the server.
- lib/ai.ts uses lib/provider.ts for structured extraction and context review. Zod validates suggestions independently. Rejected suggestions cannot become deliverables. An incomplete or inconsistent audit fails the whole review.
- lib/engine.ts and lib/text.ts check the original words and their positions. Ambiguous occurrences remain open. Language, date, intent and contradiction checks are heuristic. They can miss context or flag valid wording.
- lib/result.ts produces the v1.0 format in lib/contract.ts. The existing editor uses an adapter until the line editor migration. Manually edited text can diverge from the evidence. Review before sending.

## Test and package

```sh
npm run check
npm test
npm run build
npm start
```

With a running keyless server and Chromium installed, run npm run browser in a second terminal. Set CHROME_PATH to your Chrome/Chromium executable and APP_URL to the local URL as needed. For the simulated AI browser test run a server with an explicit provider, model and dummy key and set CHECK_AI=1 in the test process. The browser intercepts the AI route. Tests do not establish real provider accuracy.

After a production build, npm run offline generates BriefReady.html with embedded fonts, CSS and browser logic. It never includes the API key. Open the downloaded file in a normal browser. Clipboard permissions vary, so manual paste or download may be needed.

## Optional evaluation

tests/evaluation.test.ts contains 12 synthetic development messages and eight reserved examples. Review the labels independently before freezing the benchmark. Set EVALUATE=development, AI_PROVIDER and the matching key and model in the test process environment and run npm test only when ready for up to 48 paid model calls. The script compares a simple prompt, a prompt requiring evidence and the two-pass system. It writes results-development.json and prints field-level precision and recall. These metrics count a firm exclusion as a resolved fact. They do not measure full semantic correctness. The existing heldOut samples are public fixtures and cannot support an unseen-test claim. Have independent reviewers prepare a fresh private split outside the public repo for the final evaluation. Do not claim performance targets as results. Measure cost separately from provider usage.

## Release checklist

1. Each teammate should review and commit their own work. Publish only this project folder to a public GitHub repository. Do not include any local secrets or private client data.
2. Import the repository into Vercel as Next.js. Keep the root at the folder containing package.json. Configure server environment variables in Project Settings, then deploy. Verify the function can run for 60 seconds. Set provider spending limits and use a shared rate limiter before wide public use. The included in-memory guard is per instance and resets on cold starts.
3. In a private window, test the public production URL without logging in. Verify a custom request, an ambiguous feature, a negative instruction, highlighted evidence, redaction and copied edits. Check the site explicitly reports the intended provider plus rules if you intend to submit AI mode. Test the public repository and PDF links too.
4. Update the report with verified deployment details and any measured results. Share the PDF as a viewer link. Check current submission instructions with the organisers.

## Round 3

Merge a client reply and show conflicts. Add a dedicated manual review mode during outages that never auto-confirms. Introduce a video-specific template for aspect ratio, footage, duration and formats. The existing video example uses General.
