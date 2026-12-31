# Run BriefReady on Vercel

## Pick the release

For the existing site, use the **briefready** project and its production alias [briefready-sigma-six.vercel.app](https://briefready-sigma-six.vercel.app/). This release uses a direct deployment of the reviewed source. A GitHub push alone does not update a disconnected deployment.

For a separate project, import [PragyanVerma/BriefReady](https://github.com/PragyanVerma/BriefReady) in Vercel. Select the Next.js preset, repository root, Node 24, npm and `npm run build`. Select the reviewed branch or commit explicitly. Check the SHA before promoting any preview. Keep funded secrets away from untrusted preview branches.

## Configure AI

1. In the provider account check model access and remaining credits. Set a hard spend cap for the project or dedicated key where supported, below the team's available balance. Disable automatic top-ups where available. If a hard cap is unavailable, restrict access or keep AI paused until exposure is acceptable. Alerts alone cannot stop spend. No account-level cap is claimed here.
2. Under Vercel project settings, add the following server environment variables to Production. Configure Preview separately only for trusted builds. For local use copy `.env.example` to the ignored `.env.local`. Never use a public prefix, commit a key or print the environment.

| Name             | Value or purpose                                                                     |
| ---------------- | ------------------------------------------------------------------------------------ |
| AI_PROVIDER      | `adaption`                                                                           |
| ADAPTION_MODEL   | `gemma-4-31b-it`                                                                     |
| ADAPTION_API_KEY | Provider credential, marked sensitive in Vercel                                      |
| AI_DAILY_LIMIT   | Positive integer, default 100 attempts per UTC day **per instance**. Use 0 to pause. |

Alternatively choose `anthropic` with `ANTHROPIC_API_KEY` and `ANTHROPIC_MODEL` supporting structured Messages output. Choose `local` for keyword help alone. Never add `EVALUATE` to app settings. The paid development comparison runs separately.

3. Verify the [function duration](https://vercel.com/docs/functions/configuring-functions/duration) allows 60 seconds. [The route](../app/api/analyze/route.ts) exports `maxDuration = 60`. The browser waits 55 seconds. Each fetch has a 25-second limit. Both model stages share 49 seconds and at most one transient retry. A normal two-stage analysis can therefore attempt three provider calls. Six attempts per IP per minute and the daily limit are best-effort memory counters. Cold starts reset them, instances do not share them and IP headers require a trusted proxy.
4. Run checks and build per README. Deploy again after changing variables. Keep the previous working deployment available for rollback.

## Check the release

- Open [GET /api/health](https://briefready-sigma-six.vercel.app/api/health). Expect only `{"aiConfigured":true}` when a recognised provider, model identifier and nonempty key are configured. This uncached check spends no credits. It cannot validate a key, balance, daily allowance or provider availability.
- In a fresh private desktop window and on a phone, open the public URL without signing in. Use a synthetic message such as “We need a website with a contact form. No ads. Maybe a newsletter.” Mask a dummy name. Choose **Analyse request** and verify the Adaption label on review.
- Select the form finding and verify the exact highlight. Check that ads are excluded and a tentative newsletter stays off the checklist. Edit a question and a brief line, then **Copy all** into a blank note. Check masking, mobile scrolling and editing. Record device, browser and any differences. An HTTP success alone is insufficient.
- If an attempt fails, check the error code, available credits and server configuration without collecting message bodies or keys. Use **Retry** or explicitly select **Keyword help**. For controlled outage tests use a local process with no credentials. Leave production secrets unchanged.

**Physical phone, browser, date and outcome** ____________________
