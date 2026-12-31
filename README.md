# BriefReady · Team Predator

**[Open the live app](https://briefready-sigma-six.vercel.app/)** · CodePulse 48, Round 2 · No sign-in

## Two-minute walkthrough

1. **0:00 · Paste.** Choose **Bakery website**. Select “Pune”, click **Redact selection** and choose **Analyse request**. Check for the Adaption label.
2. **0:30 · Verify.** Select the contact form finding. The matching words light up in the original request. Compare “Maybe online ordering too” with “No login needed”. Check whether the distinction survived analysis. Inspect any unused text.
3. **1:00 · Decide.** Open the decisions and check which details would block work. Correct a label if needed. Select **Edit brief** and check that no excluded feature became a task.
4. **1:30 · Hand off.** Edit a line and a follow-up question. Use **Copy all**, paste into a blank note and check your changes. **Print / PDF** and **Save .txt** work without sending anything to the client.

![BriefReady review showing the exact words online cake ordering highlighted in a bakery request, beside the matching finding](docs/review.svg)

_Review screen captured locally with a recorded Adaption response to a different synthetic bakery message. Live output can vary._

## Who needs it?

A freelancer or small studio can quote for a menu page and accidentally promise a full ordering system. BriefReady separates what the client requested, ruled out or left open. Designers and developers get an editable brief. The client gets up to five prioritised questions.

## How a message becomes a brief

```mermaid
flowchart TD
  A[Browser · mask selected text] --> B[Next.js · validate request]
  B --> C[Extract candidate quotes]
  C --> D[Zod and source matching]
  D -->|Surviving candidates| E[Audit meaning in context]
  D -->|Empty extraction without candidates| F[Rules and decision lists]
  D -->|All proposals unusable| I[Ask user to retry]
  E --> F
  F --> G[Browser · verify, edit and export]
  A -->|Optional keyword help| H[Local suggestions · all unclear]
  H --> G
```

- **Evidence.** [Extraction and audit](lib/ai.ts) use structured output. The server locates the quote in the analysed text. A supplied sentence can help resolve repeated words. A unique exact match can stand even if the sentence hint is inaccurate. [Coverage checks](lib/coverage.ts) propose additional literal spans before the context audit. Unmatched suggestions are rejected individually. Ambiguous positions remain open. The second pass checks qualifications, history, corrections and exclusions. An unusable audit stops the review.
- **Scope.** [Rules](lib/engine.ts) apply the final labels. An explicit exclusion is a confirmed boundary, shown under **Not included**. It cannot create a positive task. A confirmed page can still leave the complete page list missing. General checks seven decisions and Website checks ten.
- **Corrections.** A linked replacement keeps the old quote for inspection and exports the resolved value. A bare number without a clear target or incompatible dates can still require clarification. A responsibility stays separate from a deliverable. User edits can introduce contradictions, so review any warnings before copying.
- **Human review.** The [response contract](lib/contract.ts) connects findings, passages, questions and decisions. The [editor](app/editor.tsx) keeps user edits distinguishable from source evidence. Check the final text yourself before sharing.

## Implementation and reuse

Vercel hosts the Next.js UI and server routes. `POST /api/analyze` uses [Adaption structured Chat Completions](https://docs.adaptionlabs.ai/api/resources/chat/subresources/completions/methods/create) with `gemma-4-31b-it`. The optional Anthropic Messages adapter needs its own explicit settings. No automatic provider switch. [Deployment and limits](docs/DEPLOYMENT.md).

| Direct dependencies                                                  | Licence                                 |
| -------------------------------------------------------------------- | --------------------------------------- |
| Next.js, React, React DOM, Zod, Tailwind CSS and its PostCSS adapter | MIT                                     |
| Lucide React icons                                                   | ISC, with MIT for Feather-derived icons |
| Fontsource Inter and Manrope variable fonts                          | OFL-1.1                                 |
| TypeScript and Playwright Core                                       | Apache-2.0                              |
| Vitest, esbuild, Prettier, Node and React type packages              | MIT                                     |
| axe-core                                                             | MPL-2.0                                 |

See [locked versions](package-lock.json) and installed packages for individual notices.

### AI and reuse disclosure

ChatGPT was used to build the code, tests and documentation. Claude helped with the Round 1 documents, a code review and the task list. The build extends this team's existing BriefReady repository. Adaption supplies sponsored model inference. Inkloom is absent from the application. The dependencies above supply the framework, styling, fonts, icons, validation and tooling.

**Team confirmation of tools, reuse and attribution** ____________________

### Team contributions

| Team member | Work completed | Evidence or link |
| ----------- | -------------- | ---------------- |
|             |                |                  |
|             |                |                  |
|             |                |                  |

### User testing

[One-page test kit](docs/user-test-kit.md) · Real participant results pending.

| Participant code | Device | Time | Copied independently? | Main difficulty | Change |
| ---------------- | ------ | ---- | --------------------- | --------------- | ------ |
|                  |        |      |                       |                 |        |

## Progress against Round 1

| Promised                                   | Built                                                     | Change and reason                                                                                                           |
| ------------------------------------------ | --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Private-detail masking with a position map | Mask the submitted copy before analysis                   | One block per UTF-16 code unit keeps browser selection offsets aligned without a second map.                                |
| Two AI passes and evidence checks          | Extract, locate, audit context, apply rules               | Moved from proposed Claude Opus 5.6 to Adaption's Gemma model to use sponsor credits. Provider selection stays server-side. |
| Confirmed deliverables only                | Separate positive requests, exclusions and open decisions | Staff-only login can be explicit while customer login is excluded. Staff permissions still need a question.                 |
| Editable brief, checklist and questions    | Edit findings and lines, inspect evidence, copy or print  | Added user attribution and optional tab recovery to preserve corrections.                                                   |
| Each member commits separately             | One person makes commits for the team                     | Centralised publishing through one account. The team must document individual work above.                                   |

## Three Round 3 improvements

| Improvement               | Current groundwork                                                                       | Still to build                                                                            |
| ------------------------- | ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Merge a reply             | A correction inside one message can retain its previous quote in `replaces`.             | Merge separate replies, identify the source message and surface both sides of a conflict. |
| Work through an AI outage | Keep input, explain the error, retry or choose local keyword hints. Hints start Unclear. | Run the full rules-only checklist and vague-word review.                                  |
| Video brief               | General and Website templates exist. Video currently uses General.                       | Add duration, aspect ratio, footage and output format without duplicate decisions.        |

## Evaluation

[Part 5.1 evidence and known limits](docs/reliability.md) · [Acceptance cases](tests/acceptance.ts) · [Updated scoring](tests/semantic.ts)

### Historical comparison before Part 5.1

The table below uses the original anchor scorer. It could award full credit to contradictory output. Do not use it as current release accuracy.

[Development results and methodology](docs/evaluation.md) · [Public references](tests/development.ts) · [Scorer](tests/scoring.ts)

On 12 public cases, BriefReady matched 38 of 45 reference facts, with one extra prediction. The strong prompt matched the same 38 by count and produced 14 extras. BriefReady took longer at the median (2.92 s versus 2.23 s). Eight additional decisions were marked missing. These are automated development scores on synthetic requests.

| Method     | Confirmed precision | Confirmed recall | Missing precision | Missing recall | Exact quotes   |
| ---------- | ------------------- | ---------------- | ----------------- | -------------- | -------------- |
| Simple     | 69.2% (27/39)       | 60.0% (27/45)    | 81.6% (71/87)     | 95.9% (71/74)  | 97.4% (38/39)  |
| Strong     | 73.1% (38/52)       | 84.4% (38/45)    | 88.4% (61/69)     | 82.4% (61/74)  | 96.2% (50/52)  |
| BriefReady | 97.4% (38/39)       | 84.4% (38/45)    | 90.2% (74/82)     | 100.0% (74/74) | 100.0% (39/39) |

### Run locally

Use Node.js 22.12+ or 24. Run these commands from the directory containing `package.json`.

```sh
npm ci
npm run dev
```

Open [localhost](http://127.0.0.1:3000). Keyword help needs no key. For AI, configure a local server as described in the deployment guide. Restart after changes.

```sh
npm run check
npm test
npm run build
npm run offline
npm start
```

With a keyless server running, set `CHROME_PATH` to a Chromium executable and run `npm run browser` in another terminal. Set `APP_URL` to test another local address or the absolute file URL for the generated `BriefReady.html`. The offline file embeds fonts and local logic. For simulated AI browser coverage, use a locally configured server with dummy credentials and set `CHECK_AI=1` in the browser test process. That test intercepts the API. Routine CI does not pay for inference.

## Privacy, security and limits

- Use synthetic data for demos. Only selected text is masked. Anything left visible goes to the Next.js server and provider in AI mode. Mask lengths can reveal information. Provider and host policies apply even with storage disabled in the inference request.
- There is no app database. By default a refresh clears work. **Keep a copy in this tab** opts into session storage for the analysed copy, findings and edits. Other people using the tab could read them. **New brief** clears that copy. Downloaded, printed and clipboard copies are separate.
- Inputs are limited to 4,000 UTF-16 units. Server credentials stay off the client. Request checks and in-memory limits offer partial protection only. Limits reset on cold starts and are independent across instances.
- English is the target language. Mixed languages, ambiguous dates, corrections and implied intent can be misread. Matching words establish provenance. Only a human can settle what the client meant. Review all suggested and manually edited text.
