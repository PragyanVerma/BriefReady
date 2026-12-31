import { expect, it } from "vitest";
import { messages } from "./messages";
import { verify, detect, type Key, type Proposal } from "../lib/engine";
import { reconcile } from "../lib/evidence";
import { assemble } from "../lib/result";
import { createDraft, formatBrief, editLine } from "../lib/brief";
function trial(
  text: string,
  rows: [Key, string][],
  verdict: Proposal["verdict"] = "explicit",
) {
  const template = detect(text);
  const candidates = reconcile(
    text,
    template,
    rows.map(([key, quote]) => ({ key, quote })),
  );
  const items = verify(
    text,
    candidates.map((c) => ({ ...c, verdict })),
  );
  const result = assemble(text, template, items, [], "ai");
  const doc = createDraft(text, result);
  return {
    result,
    doc,
    items,
    copy: formatBrief(doc),
    questions: doc.questions,
  };
}
it("reproduces the grouped clinic extraction all the way to clipboard", () => {
  const r = trial(messages[5], [
    ["type", "5 page site"],
    ["other", "Dr. Rao’s clinic"],
    ["pages", "Actually make that 7"],
    ["budget", "Rs. 40,000"],
    ["features", "About page"],
    ["features", "blog"],
  ]);
  expect(r.copy).not.toMatch(/5 page|Actually make/i);
  expect(r.copy).toMatch(/7 pages/i);
  expect(r.copy).toMatch(/40,000/);
  expect(r.items.find((x) => x.replaces)?.replaces?.quote).toMatch(/5 page/);
  expect(
    r.items.some((x) => x.key === "pages" && x.quote === "About page"),
  ).toBe(true);
});
it("leaves a budget intact when a page count changes", () => {
  const r = trial(
    "Create a four-page website for ₹80,000. Instead make it nine pages.",
    [
      ["type", "four-page website"],
      ["budget", "₹80,000"],
      ["features", "nine pages"],
    ],
  );
  expect(r.copy).not.toContain("four-page");
  expect(r.copy).toMatch(/nine pages/i);
  expect(r.copy).toContain("₹80,000");
});
it("recovers secondary commitments before audit", () => {
  const r = trial(
    "We need a website ASAP. Our manager will send photographs. I will provide the copy. Launch before our conference begins.",
    [["type", "website"]],
  );
  expect(
    r.items.filter((x) => x.key === "deadline" && x.status === "Unclear"),
  ).toHaveLength(2);
  expect(r.questions).toMatch(/conference/);
  expect(r.copy).toContain("manager will send");
  expect(r.copy).toContain("provide the copy");
  expect(r.copy).not.toMatch(/☐ .*provide|☐ .*send/);
  expect(
    trial("Our manager will send photographs.", [], "uncertain").items.some(
      (x) => x.status === "Confirmed",
    ),
  ).toBe(false);
});
it("keeps conditional thresholds out of unconditional scope", () => {
  const r = trial(
    "We need a catalogue. Add search only if we stay below $900.",
    [
      ["deliverables", "catalogue"],
      ["deliverables", "search"],
      ["budget", "$900"],
    ],
  );
  expect(r.copy).not.toMatch(/☐ .*search/i);
  expect(r.items.find((x) => x.key === "budget")?.status).toBe("Unclear");
});
it("separates a specific requested change from an uncertain reference", () => {
  const r = trial(
    "Update our brochure. Same as before but with revised prices.",
    [
      ["type", "brochure"],
      ["other", "Same as before but with revised prices"],
    ],
  );
  expect(r.copy).toMatch(/☐ .*revised prices/);
});
it("resolves pronouns without losing the original evidence", () => {
  const r = trial(messages[6], [
    ["type", "Online store"],
    ["other", "you will have to take them"],
    ["features", "WhatsApp button"],
  ]);
  expect(r.result.decisions.find((d) => d.key === "images")?.status).toBe(
    "Confirmed",
  );
  expect(r.copy).toMatch(/product photos/);
  expect(r.copy).toContain("If the budget allows");
});
it("distinguishes a dependency from a fixed date", () => {
  const r = trial(
    "Build a website. Within two weeks of receiving the content.",
    [
      ["type", "website"],
      ["deadline", "Within two weeks of receiving the content"],
    ],
  );
  expect(r.items.find((x) => x.key === "deadline")?.status).toBe("Unclear");
  expect(r.questions).toMatch(/receiv|content/);
});
it("does not confirm a change that is merely proposed", () => {
  const r = trial("Four pages. Maybe change it to eight pages.", [
    ["pages", "Four pages"],
    ["pages", "eight pages"],
  ]);
  expect(r.items.some((x) => x.replaces)).toBe(false);
  expect(r.items.at(-1)?.status).toBe("Unclear");
});
it("does not treat a correction as the final active value when it is ambiguous", () => {
  const r = trial("Print 50 cards and 50 flyers. Actually make it 75.", [
    ["deliverables", "50 cards"],
    ["deliverables", "50 flyers"],
    ["deliverables", "75"],
  ]);
  expect(r.copy).not.toMatch(/☐ 75/);
});
it.each([
  [
    "Build a website. Replace search with filters.",
    "features",
    "search",
    "filters",
  ],
  [
    "Make a poster. Change 20 copies to 30 copies.",
    "deliverables",
    "20 copies",
    "30 copies",
  ],
  [
    "We need a website. On second thought, a mobile app instead.",
    "type",
    "website",
    "mobile app",
  ],
  [
    "We provide the text. Correction: you provide the text.",
    "responsibilities",
    "We provide the text",
    "you provide the text",
  ],
  ["Budget $500. Sorry, I meant $800.", "budget", "$500", "$800"],
  [
    "Launch by 12 April. Updated requirement: 18 April.",
    "deadline",
    "12 April",
    "18 April",
  ],
] as const)("links scoped replacements: %s", (text, key, old, next) => {
  const r = trial(text, [
    [key, old],
    [key, next],
  ]);
  expect(r.items.find((i) => i.quote === next)?.replaces?.quote).toBe(old);
  expect(r.items.some((i) => i.quote === old)).toBe(false);
});
it.each([
  [
    "Build a website. My designer will send the logo, I will provide product pictures and you need to write the website content.",
    [
      "designer will send",
      "provide product pictures",
      "write the website content",
    ],
  ],
  [
    "My website needs photos. The client will send photographs, but the freelancer must edit them.",
    ["client will send", "freelancer must edit"],
  ],
  [
    "We already have all product photos and written descriptions. You only need to build the website.",
    ["product photos", "written descriptions"],
  ],
  [
    "Build a website. I should be able to change prices and upload photos without contacting the developer.",
    ["change prices", "upload photos"],
  ],
] as const)("keeps each owner and editing action: %s", (s, parts) => {
  const r = trial(s, [["type", "website"]]);
  for (const part of parts)
    expect(
      r.items.some((i) => i.status === "Confirmed" && i.quote.includes(part)),
    ).toBe(true);
  expect(r.copy).not.toMatch(/☐ .*will (?:send|provide)|☐ .*already have/);
});
it("uses the correction target and keeps old counts off the checklist", () => {
  const r = trial(
    "Initially we planned 10 pages. Make it 8 instead. Actually, let's finalize 6 pages. No customer login, but our staff should be able to sign in.",
    [
      ["pages", "10 pages"],
      ["pages", "8"],
      ["pages", "6 pages"],
      ["features", "No customer login"],
      ["features", "our staff should be able to sign in"],
    ],
  );
  expect(r.copy).toMatch(/☐ 6 pages/);
  expect(r.copy).not.toMatch(/10 pages|☐ 8/);
});
it("asks for a specific date choice even if the auditor noticed uncertainty", () => {
  const r = trial(
    "Create a website. Launch by 8 May 2027. It must be ready by 14 May 2027.",
    [
      ["type", "website"],
      ["deadline", "8 May 2027"],
      ["deadline", "14 May 2027"],
    ],
    "uncertain",
  );
  expect(r.result.questions.some((q) => /8 May.*14 May/.test(q.text))).toBe(
    true,
  );
});
it("recognises a withdrawn feature", () => {
  const r = trial(
    "Build a website. Include a gallery. We no longer need a gallery.",
    [
      ["type", "website"],
      ["features", "Include a gallery"],
      ["features", "We no longer need a gallery"],
    ],
  );
  expect(r.copy).not.toMatch(/☐ .*gallery/);
  expect(r.copy).toMatch(/NOT INCLUDED/);
});
it("asks for a correction target instead of assuming another independent task was dropped", () => {
  const r = trial(
    "A website with a directory and a map. Ignore the earlier requirement.",
    [
      ["type", "website"],
      ["features", "directory"],
      ["features", "map"],
    ],
  );
  expect(r.questions).toMatch(/remov|drop|ignore|withdraw/i);
});
it("distinguishes a conditional price threshold even if extracted without the condition", () => {
  const r = trial(
    "Create a brochure. Add a poster only if the total stays under ₹30,000.",
    [
      ["type", "brochure"],
      ["deliverables", "poster"],
      ["budget", "₹30,000"],
    ],
  );
  expect(r.copy).toContain("only if");
  expect(r.copy).not.toContain("☐ poster");
});
it("warns on conflicting manually added quantities without losing the edits", async () => {
  const r = trial("Build a 12-page website.", [["type", "12-page website"]]);
  const lib = await import("../lib/brief");
  const doc = {
    ...r.doc,
    lines: [
      ...r.doc.lines,
      { ...lib.newLine("new", "Deliverables"), text: "8 pages" },
    ],
  };
  expect(lib.formatBrief(doc)).toContain("8 pages [Added by you]");
  expect(lib.formatBrief(doc)).toMatch(/check.*page count/i);
});
it("keeps a current project from a contrast with history", () => {
  const r = trial(
    "Our previous website had quizzes, but the new website needs event search.",
    [["features", "event search"]],
  );
  expect(r.result.template).toBe("Website");
  expect(
    r.items.some((i) => i.key === "type" && i.quote === "new website"),
  ).toBe(true);
});
it("keeps ownership in the output even for pronouns", () => {
  const r = trial(
    "Make a website. We have about 25 portraits and photos and I will share them via email.",
    [
      ["type", "website"],
      ["other", "I will share them via email"],
    ],
  );
  expect(r.copy).toMatch(/share (?:the )?photos/i);
});
it("does not detach a bare correction from two possible quantities", () => {
  const r = trial(
    "Make a 3-page website with 4 illustrations. Actually make it 8.",
    [
      ["type", "3-page website"],
      ["features", "4 illustrations"],
      ["pages", "8"],
    ],
  );
  expect(r.items.some((i) => i.replaces)).toBe(false);
  expect(r.items.find((i) => i.quote === "8")?.status).toBe("Unclear");
});
it("leaves no stale count active if extraction omitted the prior subject", () => {
  const r = trial("9-page site for a gallery. Actually make that 11.", [
    ["type", "11"],
  ]);
  expect(r.copy).toMatch(/Website/);
  expect(r.copy).toMatch(/11 pages/);
  expect(r.copy).not.toMatch(/9-page/);
});
it("does not turn a dependent timeline into two competing deadlines", () => {
  const r = trial(
    "We need a website. Launch by 15 November 2027. Delivery is within two weeks of receiving the copy.",
    [
      ["type", "website"],
      ["deadline", "15 November 2027"],
      ["deadline", "two weeks"],
    ],
  );
  expect(r.items.find((i) => i.status === "Unclear")?.quote).toContain(
    "receiving the copy",
  );
});
it("does not infer a functionality exclusion from avoiding developer help", () => {
  const r = trial(
    "Build a site. I need to change prices and upload photos without asking a developer.",
    [
      ["type", "site"],
      ["features", "upload photos"],
      ["features", "without asking a developer"],
    ],
  );
  expect(r.items.some((i) => i.status === "Excluded")).toBe(false);
});
it("does not mark a requested publishing feature missing when extracted with page names", () => {
  const r = trial("Build a website with a team page and a blog.", [
    ["type", "website"],
    ["pages", "team page"],
    ["pages", "blog"],
  ]);
  expect(r.items.find((i) => i.key === "features")?.quote).toBe("a blog");
  expect(r.questions).toMatch(/additional features/i);
});
it("asks for the audience when a launch purpose was supplied", () => {
  const r = trial("Produce a film for our product launch.", [
    ["type", "film"],
    ["other", "product launch"],
  ]);
  expect(r.result.decisions.find((i) => i.key === "audience")?.status).toBe(
    "Unclear",
  );
  expect(r.copy).toContain("Target audience");
});
it("keeps the product from a standalone project heading under type", () => {
  const r = trial("Online store for our shoes. No customer login.", [
    ["other", "Online store for our shoes"],
  ]);
  expect(r.result.decisions[0].status).toBe("Confirmed");
  expect(r.copy).not.toContain("What would you like us to create?");
});
it("keeps the event and changing subject readable outside the chat", () => {
  const r = trial(
    "Build a website where visitors can read the schedule. The schedule changes every day, so Ana must be able to update it herself. Our conference is on 20 April and we need it live a week before it.",
    [
      ["type", "website"],
      ["features", "read the schedule"],
      ["features", "Ana must be able to update it herself"],
      ["deadline", "a week before it"],
    ],
  );
  expect(r.copy).toMatch(
    /a week before (?:the )?conference (?:is )?on 20 April/i,
  );
  expect(r.copy).toMatch(/update the schedule herself/i);
  expect(r.result.decisions.find((i) => i.key === "audience")?.status).toBe(
    "Unclear",
  );
});
it("keeps an unspecified reference open when only the change was extracted", () => {
  const r = trial("Same as before but with revised rates.", [
    ["deliverables", "revised rates"],
  ]);
  expect(
    r.items.some((i) => i.quote === "Same as before" && i.status === "Unclear"),
  ).toBe(true);
  expect(r.copy).toContain("☐ revised rates");
});
it("keeps all format choices when a longer object ends at the first format", () => {
  const r = trial(
    "Design a brochure. Send the proof in PDF or DOCX. Our manager will approve it.",
    [
      ["type", "brochure"],
      ["deliverables", "proof in PDF"],
      ["responsibilities", "Our manager will approve it"],
    ],
  );
  expect(r.copy).toContain("proof in PDF or DOCX");
  expect(r.result.decisions.find((i) => i.key === "approval")?.status).toBe(
    "Confirmed",
  );
});
it("asks about additional mobile features after the first capability is supplied", () => {
  const r = trial("Build a mobile app. Include notifications.", [
    ["type", "mobile app"],
    ["deliverables", "notifications"],
  ]);
  expect(r.questions).toMatch(/additional features/i);
});
it("keeps the capability of a transactional website visible", () => {
  const r = trial("We need a reservation website before our cafe opens.", [
    ["type", "reservation website"],
  ]);
  expect(
    r.items.some((i) => i.key === "features" && i.quote === "reservation"),
  ).toBe(true);
  expect(r.questions).toMatch(/additional features/i);
});
it("asks about scope instead of new creation for edits to an existing item", () => {
  const r = trial("Update the prices on our rate card. Keep the same layout.", [
    ["deliverables", "Update the prices on our rate card"],
    ["deliverables", "Keep the same layout"],
  ]);
  expect(r.questions).toMatch(/changes/i);
  expect(r.questions).not.toMatch(/create/i);
});
it("separates a firm event purpose from an incomplete audience decision", () => {
  const text = "Make a poster for our winter festival.";
  const fact: Proposal = {
    key: "audience",
    quote: "winter festival",
    verdict: "explicit",
    partial: true,
  };
  const r = assemble(text, "General", verify(text, [fact]), [], "ai");
  expect(r.findings[0].status).toBe("Confirmed");
  expect(r.decisions.find((i) => i.key === "audience")?.status).toBe("Unclear");
  expect(verify(text, [{ ...fact, verdict: "uncertain" }])[0].status).toBe(
    "Unclear",
  );
  expect(
    verify("Make a poster for our winter festival if approved.", [fact])[0]
      .status,
  ).toBe("Unclear");
});
it("distinguishes missing materials from a request to exclude them", () => {
  const text = "We do not have pictures, you will have to take them.";
  const fact: Proposal = {
    key: "images",
    quote: "We do not have pictures",
    verdict: "explicit",
  };
  const result = verify(text, [fact]);
  expect(result[0].status).toBe("Confirmed");
  expect(result[0].quote).toBe(fact.quote);
  expect(verify(text, [{ ...fact, verdict: "uncertain" }])[0].status).toBe(
    "Unclear",
  );
});
it("routes a full weekday delivery clause to the deadline decision", () => {
  const r = trial("We need a poster. Need it by Tuesday.", [
    ["type", "poster"],
    ["other", "Need it by Tuesday"],
  ]);
  expect(r.items.find((i) => i.key === "deadline")?.status).toBe("Unclear");
  expect(r.copy).not.toContain("☐ Need it by Tuesday");
});
it("keeps an audited previous-version dependency open even when dismissed as past history", () => {
  const text = "Same as before but with new fees.";
  const candidates = reconcile(text, "General", [
    { key: "other", quote: "Same as before but with new fees" },
  ]);
  const items = verify(
    text,
    candidates.map((c) => ({
      ...c,
      verdict: c.quote === "new fees" ? "explicit" : "irrelevant",
    })),
  );
  expect(items.map((i) => [i.quote, i.status])).toEqual([
    ["Same as before", "Unclear"],
    ["new fees", "Confirmed"],
  ]);
  expect(
    verify("Same as before.", [
      { key: "other", quote: "Same as before", verdict: "irrelevant" },
    ]),
  ).toEqual([]);
});
