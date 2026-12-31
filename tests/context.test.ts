import { expect, it } from "vitest";
import { verify, draft, type Proposal } from "../lib/engine";
import { sentences } from "../lib/text";
it("retains the closing quotation mark and correct offsets", () => {
  const quote = "“Visitors must select a collection time.”";
  const text = "Client says: " + quote + " Next step.";
  const [item] = verify(text, [
    { quote, key: "features", verdict: "explicit" },
  ]);
  expect(item?.status).toBe("Confirmed");
  expect(text.slice(item.start, item.end)).toBe(quote);
  expect(sentences(text)[1].body).toBe("Next step.");
});
it("asks about cost coverage without assigning a billing schedule", () => {
  const text = "Zero cost site. We need paid hosting.";
  const rows = verify(text, [
    { quote: "Zero cost", key: "budget", verdict: "explicit" },
    { quote: "paid hosting", key: "hosting", verdict: "explicit" },
  ]);
  expect(rows[0].reason).toContain("paid hosting");
  expect(draft(text, "Website", rows).questions).toContain("one-time");
});
it("does not flag a free trial as a conflicting budget", () => {
  const rows = verify("Free trial. Paid domain.", [
    { quote: "Free trial", key: "features", verdict: "explicit" },
    { quote: "Paid domain", key: "hosting", verdict: "explicit" },
  ]);
  expect(rows.every((r) => !r.reason)).toBe(true);
});
it("asks about mobile scope but respects an explicit platform", () => {
  const text = "Build a mobile app.";
  const p: Proposal = { quote: "mobile app", key: "type", verdict: "explicit" };
  expect(draft(text, "General", verify(text, [p])).questions).toMatch(
    /Android/,
  );
  const more = text + " Android only.";
  expect(
    draft(
      more,
      "General",
      verify(more, [
        p,
        { key: "other", quote: "Android only", verdict: "explicit" },
      ]),
    ).questions,
  ).not.toMatch(/Android/);
});
it("matches a verbatim sentence inside quotation marks without weakening repeat checks", () => {
  const sentence = "Visitors must register.";
  const text = "“" + sentence + "”";
  const prop: Proposal = {
    key: "features",
    quote: "register",
    sentence,
    verdict: "explicit",
  };
  expect(verify(text, [prop])[0].status).toBe("Confirmed");
  expect(verify(text + " " + text, [prop])[0].status).toBe("Unclear");
});
it("keeps analysis directions out of the client's deliverables", () => {
  const text = "Draft a brief and list the missing details.";
  expect(
    verify(text, [
      { quote: "brief", key: "deliverables", verdict: "explicit" },
    ]),
  ).toEqual([]);
});
it("does not treat a generic business reference as industry information", () => {
  const text = "Mobile app for our company.";
  const rows = verify(text, [
    { quote: "Mobile app", key: "type", verdict: "explicit" },
    { quote: "our company", key: "other", verdict: "explicit" },
  ]);
  expect(draft(text, "General", rows).questions).toContain(
    "What does your business do",
  );
});
