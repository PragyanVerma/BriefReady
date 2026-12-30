import { provider } from "../lib/provider";
import { it } from "vitest";
import { ask, analyze } from "../lib/ai";
import { type Key, templates, detect, summarize } from "../lib/engine";
import { writeFileSync } from "node:fs";
// One distinct fact per field in this small pilot. Partial lists count as open, not absent.
type Example = [string, Key[], Key[]];
const development: Example[] = [
  ["Build a modern website quickly.", ["type"], ["style", "deadline"]],
  [
    "A website with a menu page. Maybe online ordering.",
    ["type", "pages"],
    ["features"],
  ],
  [
    "We need a portfolio website. My cousin will send photos.",
    ["type", "images"],
    [],
  ],
  [
    "Make a website. Budget is ₹50,000. Launch by 12 July 2027.",
    ["type", "budget", "deadline"],
    [],
  ],
  ["Make a website. Our previous site had a chatbot.", ["type"], []],
  ["Build a website. Do we need checkout?", ["type"], ["features"]],
  ["Build a website. No login needed.", ["type", "features"], []],
  ["I need a logo. Deliver SVG files.", ["type", "deliverables"], []],
  ["Design a brochure. Budget flexible.", ["type"], ["budget"]],
  [
    "A logo by 20 June 2027. I will provide the assets.",
    ["type", "deadline", "responsibilities"],
    [],
  ],
  ["Build a website. Add payments only if feasible.", ["type"], ["features"]],
  [
    "Website please. Budget was ₹10,000. Actually it is ₹15,000.",
    ["type", "budget"],
    [],
  ],
];
const heldOut: Example[] = [
  [
    "A website for students to book tutoring sessions.",
    ["type", "audience", "features"],
    [],
  ],
  [
    "New website. We will arrange hosting. No checkout.",
    ["type", "hosting", "features"],
    [],
  ],
  [
    "Design a poster. Deliver a PDF by 8 March 2027.",
    ["type", "deliverables", "deadline"],
    [],
  ],
  [
    "Build a website with an about page. We might provide photos.",
    ["type", "pages"],
    ["images"],
  ],
  [
    "I want a landing page. My manager approves the final version.",
    ["type", "approval"],
    [],
  ],
  [
    "A brochure please. Could your team supply copy?",
    ["type"],
    ["responsibilities"],
  ],
  [
    "Make a website. We will write the text. Deadline not decided.",
    ["type", "text"],
    ["deadline"],
  ],
  ["We need a brand identity. No more than ₹42,000.", ["type", "budget"], []],
];
const split = process.env.EVALUATE;
it.runIf(split === "development" || split === "heldOut")(
  "compares three approaches on synthetic requests",
  async () => {
    const config = provider();
    if (!config) throw Error("Set a server key to run this paid evaluation");
    const results = [];
    for (const [text, firm, ambiguous] of split === "development"
      ? development
      : heldOut) {
      const template = detect(text),
        keys = templates[template];
      const absent = keys.filter(
        (k) => !firm.includes(k) && !ambiguous.includes(k),
      );
      for (const method of ["simple", "evidence", "briefready"]) {
        const start = Date.now();
        let confirmed: Key[], missing: Key[];
        if (method === "briefready") {
          const items = await analyze(text, template);
          confirmed = items
            .filter((i) => i.status !== "Unclear")
            .map((i) => i.key);
          missing = summarize(text, template, items)
            .open.filter((o) => o.missing)
            .map((o) => o.key);
        } else {
          const result = await ask(
            'Return {"confirmed":[],"missing":[]} arrays of field keys from supplied keys. Confirmed includes firm exclusions. Missing means entirely absent.' +
              (method === "evidence"
                ? " Include an evidence object mapping every confirmed key to an exact quote. Reject guesses, history, conditions and questions. Resolve corrections."
                : ""),
            { text, keys },
          );
          confirmed = result.confirmed;
          missing = result.missing;
        }
        results.push({
          provider: config.name,
          model: config.model,
          text,
          method,
          ms: Date.now() - start,
          confirmed: [...new Set(confirmed)].filter((k) => keys.includes(k)),
          firm,
          missing: [...new Set(missing)].filter((k) => keys.includes(k)),
          absent,
        });
      }
    }
    writeFileSync(
      "results-" + split + ".json",
      JSON.stringify(results, null, 2),
    );
    for (const method of ["simple", "evidence", "briefready"]) {
      const rows = results.filter((r) => r.method === method);
      for (const metric of ["confirmed", "missing"] as const) {
        const truth = metric === "confirmed" ? "firm" : "absent";
        const hits = rows.reduce(
          (n, r) => n + r[metric].filter((k) => r[truth].includes(k)).length,
          0,
        );
        const predicted = rows.flatMap((r) => r[metric]).length,
          expected = rows.flatMap((r) => r[truth]).length;
        console.log({
          method,
          metric,
          precision: predicted ? hits / predicted : null,
          recall: expected ? hits / expected : null,
        });
      }
    }
  },
  1800000,
);
