# BriefReady

Team Predator · CodePulse 48 · Round 2

Turn an English client message into source-linked findings, an editable scope checklist and up to five follow-up questions. No login or database. The initial screen shows which analysis path is available.

## Try it in a minute

1. Choose **Bakery website**, then **Analyse request**.
2. Select **contact form** and inspect the exact words. Compare the definite menu page with optional online ordering and excluded login.
3. Choose **Edit brief**. Tick a deliverable, edit the questions, then **Copy all** or **Print / PDF**. The printable view contains only the edited scope and client questions.

[Deploy this repository to Vercel](https://vercel.com/new/import?s=https%3A%2F%2Fgithub.com%2FPragyanVerma%2FBriefReady) using the Next.js preset. Configure the optional server key before deploying for live AI.

## Start in VS Code

Open the extracted folder containing package.json in VS Code. Use Node.js 22.12+ or 24 with npm. From the integrated terminal run

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:3000 and try Bakery website. No account is needed. Select sensitive words and use Redact selection. Undo all redactions to resume editing. Choose Website or General to override auto-detection. In the review, select a finding to highlight its quote, inspect remaining text and choose Edit brief. Edit either document and copy or download before refreshing. All edits are temporary.

## Enable Claude privately

Copy .env.example to .env.local in this folder. Set ANTHROPIC_API_KEY to a valid key from your team's funded Anthropic account and restart Next. ANTHROPIC_MODEL defaults to claude-haiku-4-5 and can be changed. Do not paste secrets into chats, screenshots, source files or NEXT_PUBLIC variables. Model availability and charges depend on the account. Each analysis normally uses two paid calls.

In local mode all analysis runs in the browser. In AI mode the masked copy goes to a Next.js server route and Anthropic. Only selected characters are masked. Masking preserves UTF-16 length so offsets still line up. The app does not write requests to a database. Hosting and AI provider policies apply. Use synthetic examples for judging. On AI failure retry or explicitly choose local rules.

## Architecture

- app/studio.tsx handles input, redaction, highlighting and the editable export. app/style.css contains the responsive layout.
- app/api/analyze/route.ts checks JSON, request size, origin hints and a best-effort per-IP rate limit. The API key stays on the server.
- lib/ai.ts calls Claude for candidate quotes and again for context. Zod checks response structure. Invalid references are discarded. An absent or duplicate verdict is uncertain.
- lib/engine.ts verifies exact substrings, builds the decision queue and drafts the brief. Original quotes are the basis of the output. A page can be explicit while the complete page list is open. Exclusions never enter the delivery list.
- The browser fallback uses English patterns, not a language model. It can miss context, dates, scope, other languages or conflicting instructions. Local confirmations are provisional. Repeated quotes use the first occurrence and are flagged. Corrections conservatively flag the request. Unused words may include sentence fragments. Always review the brief. Edits do not retroactively update evidence or questions.

## Test and package

```sh
npm run check
npm test
npm run build
npm start
```

With a running keyless server and Chromium installed, run npm run browser in a second terminal. Set CHROME_PATH to your Chrome/Chromium executable and APP_URL to the local URL as needed. For the simulated AI browser test run a server with a dummy key and set CHECK_AI=1 in the test process. The browser intercepts the AI route. Tests do not establish real provider accuracy.

After a production build, npm run offline generates BriefReady.html with embedded fonts, CSS and browser logic. It never includes the API key. Open the downloaded file in a normal browser. Clipboard permissions vary, so manual paste or download may be needed.

## Optional evaluation

tests/evaluation.test.ts contains 12 synthetic development messages and eight reserved examples. Review the labels independently before freezing the benchmark. Set EVALUATE=development and ANTHROPIC_API_KEY in the test process environment and run npm test only when ready for up to 48 paid model calls. The script compares a simple prompt, a prompt requiring evidence and the two-pass system. It writes results-development.json and prints field-level precision and recall. These metrics count a firm exclusion as a resolved fact. They do not measure full semantic correctness. The heldOut split is for a final run after tuning. Do not claim performance targets as results. Measure cost separately from provider usage.

## Release checklist

1. Each teammate should review and commit their own work. Publish only this project folder to a public GitHub repository. Do not include any local secrets or private client data.
2. Import the repository into Vercel as Next.js. Keep the root at the folder containing package.json. Configure server environment variables in Project Settings, then deploy. Verify the function can run for 60 seconds. Set provider spending limits and use a shared rate limiter before wide public use. The included in-memory guard is per instance and resets on cold starts.
3. In a private window, test the public production URL without logging in. Verify a custom request, an ambiguous feature, a negative instruction, highlighted evidence, redaction and copied edits. Check the site explicitly reports Claude + rules if you intend to submit AI mode. Test the public repository and PDF links too.
4. Update the report with verified deployment details and any measured results. Share the PDF as a viewer link. Only the leader submits.

## Round 3

Merge a client reply and show conflicts. Add a dedicated manual review mode during outages that never auto-confirms. Introduce a video-specific template for aspect ratio, footage, duration and formats. The existing video example uses General.
