# Round 2 development comparison

This archived comparison uses the original scoring method. See the [Part 5.1 reliability review](reliability.md) for the corrected method and separate measurements.

30 December 2026 · Adaption · gemma-4-31b-it · [evaluated code](https://github.com/PragyanVerma/BriefReady/commit/01d8e8c992b6b44fac11cb3318d05b6087e04f13) · [36 measured outcomes and usage](development-results.json)

| Method     | Confirmed precision | Confirmed recall | Missing precision | Missing recall | Exact quotes   |
| ---------- | ------------------- | ---------------- | ----------------- | -------------- | -------------- |
| Simple     | 69.2% (27/39)       | 60.0% (27/45)    | 81.6% (71/87)     | 95.9% (71/74)  | 97.4% (38/39)  |
| Strong     | 73.1% (38/52)       | 84.4% (38/45)    | 88.4% (61/69)     | 82.4% (61/74)  | 96.2% (50/52)  |
| BriefReady | 97.4% (38/39)       | 84.4% (38/45)    | 90.2% (74/82)     | 100.0% (74/74) | 100.0% (39/39) |

| Method     |    Median |  Slowest | Failures | Responses | Reported tokens | Average credits per priced success |
| ---------- | --------: | -------: | -------: | --------: | --------------: | ---------------------------------: |
| Simple     |   1690 ms |  7694 ms |     0/12 |        12 |            4966 |                 0.00009333 (12/12) |
| Strong     | 2230.5 ms | 49019 ms |     1/12 |        11 |            8073 |                 0.00013307 (11/12) |
| BriefReady |   2923 ms | 13223 ms |     0/12 |        24 |           15512 |                 0.00019736 (12/12) |

For methods with any unpriced attempts, the all-attempt cost is **Not measured yet.**

### Case breakdown

Each cell gives **hits / extras / misses** for Confirmed, then for Missing. See the linked JSON for individual timings, quote counts and usage.

| Case              | Simple        | Strong                   | BriefReady     |
| ----------------- | ------------- | ------------------------ | -------------- |
| 1. Shop           | 0/0/0 · 7/0/0 | 0/2/0 · 7/0/0            | 0/0/0 · 7/0/0  |
| 2. Video          | 4/2/3 · 1/1/0 | 5/2/2 · 0/0/1            | 5/0/2 · 1/2/0  |
| 3. Hinglish       | 0/3/0 · 8/2/2 | 0/0/0 · 0/0/10 (timeout) | 0/0/0 · 10/0/0 |
| 4. Gym            | 0/0/2 · 9/1/0 | 2/0/0 · 9/0/0            | 2/0/0 · 9/0/0  |
| 5. Clinic         | 4/1/2 · 5/4/1 | 5/1/1 · 5/2/1            | 6/0/0 · 6/0/0  |
| 6. Sarees         | 3/1/2 · 7/0/0 | 4/2/1 · 7/1/0            | 5/0/0 · 7/1/0  |
| 7. Menu card      | 3/1/1 · 4/0/0 | 3/1/1 · 4/0/0            | 2/0/2 · 4/0/0  |
| 8. Yoga           | 6/3/7 · 2/1/0 | 11/4/2 · 2/1/0           | 10/1/3 · 2/3/0 |
| 9. Modern website | 1/0/0 · 8/2/0 | 1/1/0 · 8/2/0            | 1/0/0 · 8/1/0  |
| 10. Menu page     | 2/1/0 · 8/2/0 | 2/1/0 · 7/1/1            | 2/0/0 · 8/0/0  |
| 11. Dated website | 2/0/1 · 7/3/0 | 3/0/0 · 7/1/0            | 3/0/0 · 7/1/0  |
| 12. Logo          | 2/0/0 · 5/0/0 | 2/0/0 · 5/0/0            | 2/0/0 · 5/0/0  |

## What the numbers mean

These are public development examples, selected before the comparison. They can expose weaknesses but cannot establish accuracy on unseen client requests. The small set, one trial per method, hand-selected evidence anchors and possible model variation all limit the comparison. No participant data was used.

**Expected.** [References](../tests/development.ts) fix the required excerpt, its position, its polarity and a separate list of missing decisions. Cases 1–8 use [hand tests 2–9](../tests/messages.ts), in order. Cases 9–12 are shorter public examples. The model receives the message and field vocabulary, never the reference answers.

**Actual.** [The runner](../tests/evaluation.test.ts) uses the same model and detected template across methods. Order rotates with each case. Simple uses one structured summary. Strong uses one call with the same verbatim extraction instructions as BriefReady plus guidance on context. BriefReady runs the application's extraction, verification, context audit where applicable, rules and response assembly. Network time to the provider is included. The timings exclude the web UI and browser-to-server trip. Each attempt has a 49-second budget with retries off. A failed attempt returns no predictions, so every reference item for it counts as missed.

**Matching.** [The scorer](../tests/scoring.ts) matches each prediction to at most one reference and vice versa. A Confirmed prediction must have an exact, located quote covering the reference excerpt and agree on request versus exclusion. Several requirements may share a field. For a menu and contact form plus an invented chatbot, that gives two hits, one extra and no misses. Missing decisions are matched independently by decision key. A list can be incomplete even if one item is confirmed.

Precision divides total hits by all predictions. Recall divides hits by all references. Quote accuracy uses the exact source substring at the resolved position for each firm finding, exclusions included. A perfect quote can still be misinterpreted. Long quotes can cover unintended excerpts, and a shorter but valid phrase may miss an anchor. The scorer does not judge full meaning, question quality or every Unclear label.

**Cost.** Usage estimates use [Adaption's hosted model rates](https://docs.adaptionlabs.ai/inference-stacks/models) in credits per million tokens for this model. Uncached input costs 0.09, cached input 0.05 and output 0.34. Unreported cache hits count at the ordinary input rate. Actual invoiced charges are unknown. Calls and tokens count returned usage, so timeouts can incur additional unobserved costs. A partial mean covers only completed, priced requests. A missing value is never treated as zero.

## Reproduce the development run

In a trusted shell with the provider, model and key already configured as server environment variables, run the following command once. It can spend credits on up to 48 model calls. Never set EVALUATE on the running application.

```sh
EVALUATE=development npx vitest run tests/evaluation.test.ts
```

Inspect the ignored `results-development-v2.json` locally. Normal CI exercises the scorer with fixtures and leaves this funded evaluation off.

## The separate final set

The previous eight published messages are [ordinary examples](../tests/public-examples.test.ts). The team will write eight new requests outside the repository and AI chats. Two people independently label them, reconcile their differences and freeze the agreed requests and labels together before further tuning. Save an array of eight JSON objects outside this checkout. Keep the exact bytes, including whitespace and line endings.

```sh
node scripts/seal.mjs /absolute/path/outside/repo/final.json
```

Publish only the printed SHA-256 digest in a dated record. Recompute and compare it before the single Round 3 run. The digest identifies a file. It cannot prove independent labelling or prevent disclosure.

**Final digest** ____________________  
**Round 3 outcome** Not measured yet.
