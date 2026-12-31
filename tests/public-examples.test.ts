import { it, expect } from "vitest";
import { type Key, local, detect, templates } from "../lib/engine";
type Example = [string, Key[], Key[]];
// Previously published examples cannot provide independent final results.
const publicExamples: Example[] = [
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

it.each(publicExamples)(
  "keeps published examples conservative offline %#",
  (text, firm, unclear) => {
    const template = detect(text);
    for (const key of [...firm, ...unclear])
      expect(templates[template].includes(key) || key === "style").toBe(true);
    const rows = local(text, template);
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) {
      expect(text.slice(r.start, r.end)).toBe(r.quote);
      expect(r.status).toBe("Unclear");
    }
  },
);
