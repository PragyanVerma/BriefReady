# Part 5.1 reliability review

31 December 2026 · [Open BriefReady](https://briefready-sigma-six.vercel.app/) · [Installation and walkthrough](../README.md) · [Vercel and provider settings](DEPLOYMENT.md)

## What changed

A website with five pages and a later correction to seven used to yield two active counts. The product phrase had swallowed the first quantity. The old scorer rewarded position overlap even if the output contained a stale commitment. On the saved Part 5 clinic response the original method credited 6/6 facts. The revised check credits 3/6, rejects the exported document and flags the contradiction. The [original comparison](evaluation.md) and its raw measurements remain separate.

1. The browser sends only the reviewed input copy. [Source matching](../lib/evidence.ts) locates contiguous passages, returning original characters even for supported whitespace and quote variants. A sentence hint can disambiguate occurrences. Ambiguity cannot establish agreement.
2. [Coverage rules](../lib/coverage.ts) nominate literal spans for grouped amounts, owners, access, changes, deadlines and urgency. They run before the existing context audit. The audit still has to account for each candidate.
3. [Decision rules](../lib/engine.ts) separate earlier scope from explicit replacements and leave competing proposals open. One prior quote can be linked to a finding. This is not a complete version history. A confirmed feature may still leave additional functionality unresolved. Named pages do not establish an exhaustive list.
4. [Export](../lib/brief.ts) distinguishes original wording, combined wording and user edits. A staff exception can become a login task, but a customer exclusion cannot. Check warnings for repeated lines or conflicting manual changes. These checks cannot prove a human edit is accurate.
5. The Adaption route allows one transient retry across both stages. Fetches have a 25-second ceiling under 49 seconds total. Cancellation stops further attempts. Inspect Server-Timing for extraction and audit durations and X-Brief-* counters for attempts, returned responses and reported token usage. Errors leave the message editable. Keyword help is a separate local choice.

## Measurements during correction

These are intermediate production measurements on [21f3736](https://github.com/PragyanVerma/BriefReady/commit/21f3736c4592a9a5c41f46a085d17631d1f873e9), before the follow-up decision and context fixes. They do not estimate final accuracy.

| Production browser cohort | Reviews returned | Provider attempts | Reported responses | Median | P95 | Reported tokens |
| --- | --- | --- | --- | --- | --- | --- |
| First nine original messages | 9/9 | 20 | 18 | 7.183 s | 14.406 s | 15,061 |
| Same nine plus two repeat sets of six | 20/21 | 47 | 41 | 7.221 s | 17.164 s | 37,134 |

The cohorts overlap. The latency includes unsuccessful submissions and ends at the browser response. A store request exhausted recovery during the audit and returned HTTP 503. The input and Retry button remained available. All three clinic exports retained seven as the only active count. The first nine still included incorrect missing labels for a video purpose, publishing feature, store type and website purpose. The follow-up work addresses these and restores the event context in relative deadlines.

## How to interpret the checks

Use the [public messages and fresh expectations](../tests/acceptance.ts) for manual testing. The [semantic check](../tests/semantic.ts) uses fixed references for cases 2–9 plus four public examples. On the first eight overlapping results above it matched 36/37 firm facts with 36/36 precision and 46/46 expected missing decisions with 46/50 precision. Only four of eight cleared its combined export gate. The bakery has separate workflow assertions. Repeated trials are correlated.

The check counts distinct labelled anchors inside exact source spans, checks polarity and selected owner and field constraints, and tests the replacement link and active output. A compound quote can cover multiple facts. The export gate checks the formatter, extras, omissions, missing decisions and contradictions. It cannot judge all paraphrases or the quality of follow-up questions. Inspect the checklist, exclusions, dates and actual clipboard independently. Do not combine these figures with the archived anchor-only comparison.

Run `npm test` for deterministic tests, including mocked provider responses. Follow [the evaluation guide](evaluation.md) for the optional funded benchmark. The revised run writes a separate results-development-v2.json. No private holdout or participant results are included. Model outputs, failures and latencies can vary. Review the draft before sharing.

## Production recheck on 979a333

The [second candidate](https://github.com/PragyanVerma/BriefReady/commit/979a333cdadc48794480f02c8ddbb2ff521bb544) returned reviews on all nine first submissions. All 53 displayed source spans, highlights and labels matched. The 18 model attempts reported 15,475 tokens. Browser median latency was 6.093 seconds and P95 was 18.298 seconds.

Cases 2–9 matched 37/37 firm facts and 46/46 missing decisions with no extra predictions on that first run. The bakery included an additional genuine business detail beyond the strict fixture. Later runs exposed variable handling of an event purpose and an inventory statement. The next change narrows those cases to explicit, source-backed facts. These observations are development evidence, not a claim of perfect accuracy or three consecutive clean passes.
