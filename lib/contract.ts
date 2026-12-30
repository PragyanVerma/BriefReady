// lib/contract.ts, version 1.0
export type Template = "Website" | "General" | "Video"; // Video is switched on in Round 3
export type Key =
  | "type"
  | "pages"
  | "deliverables"
  | "deadline"
  | "approval"
  | "features"
  | "budget"
  | "text"
  | "images"
  | "responsibilities"
  | "audience"
  | "hosting";
export type Span = { start: number; end: number }; // UTF-16 units, from 0, end not included

export type AnalyzeRequest = {
  text: string; // 1 to 4000 characters, the copy after black-out
  template: Template | "Auto";
};

export type Finding = {
  id: string;
  decision: Key | null; // null for vague words and other requirements
  kind: "requirement" | "exclusion" | "vague-word";
  value: string; // short summary for the brief. Not a quote.
  quote: string; // the client's exact words. Never shortened.
  span: Span;
  status: "Confirmed" | "Unclear";
  reason: string; // empty only when Confirmed
  replaces: { quote: string; span: Span } | null; // the older statement this one corrects
};

export type Decision = {
  key: Key;
  status: "Confirmed" | "Unclear" | "Missing";
  priority: "Blocks the build" | "Changes price or timeline" | "Lower priority";
  findingIds: string[]; // empty when the client said nothing about it
  note: string; // may be empty
};

export type Question = {
  id: string;
  text: string;
  decision: Key | null;
  findingIds: string[];
};

export type Passage = {
  id: string;
  span: Span;
  state: "Referenced" | "Reviewed by you" | "Dismissed" | "Not reviewed yet"; // the server only sets the first and last
  flag: "" | "Gives orders to the tool" | "Language not supported";
};

export type Rejected = {
  value: string;
  reason: "Quote not in the message" | "Badly formed";
};

export type AnalyzeResponse =
  | {
      ok: true;
      contract: "1.0";
      mode: "ai" | "keywords"; // "keywords" never returns a Confirmed finding
      template: Template;
      findings: Finding[];
      decisions: Decision[];
      questions: Question[]; // all of them, in priority order. The screen shows the first five.
      passages: Passage[];
      rejected: Rejected[]; // not empty means a partial result
      notices: string[];
    }
  | {
      ok: false;
      contract: "1.0";
      error: {
        code:
          | "not_configured"
          | "invalid_input"
          | "rate_limited"
          | "busy"
          | "timeout"
          | "bad_output"
          | "context_failed";
        message: string;
        retry: boolean;
      };
    };

// Owned by the brief screen. Three separate facts about each line.
export type BriefLine = {
  id: string;
  section: "Details" | "Deliverables" | "Not included" | "To be confirmed";
  text: string;
  source: "client" | "user"; // who first supplied it. Never changes.
  edited: boolean; // the user changed the wording
  checkedByUser: boolean; // the user ticked it. This does not make it a client statement.
  quote: string | null; // null when source is "user"
  findingIds: string[];
};
