import { removeLine } from "../lib/review";
import { Plus, Trash2, ShieldCheck, Undo2 } from "lucide-react";
import { type ReactNode, useState } from "react";
import {
  type Draft,
  sections,
  editLine,
  evidenceQuote,
  attribution,
  newLine,
  gaps,
  warnings,
} from "../lib/brief";
import type { BriefLine } from "../lib/contract";

export function Editor({
  doc,
  update,
  restore,
  copyBrief,
  copyQuestions,
}: {
  doc: Draft;
  update: (next: Draft) => void;
  restore?: () => void;
  copyBrief: ReactNode;
  copyQuestions: ReactNode;
}) {
  const [fresh, setFresh] = useState("");
  function replace(row: BriefLine) {
    update({
      ...doc,
      lines: doc.lines.map((l) => (l.id === row.id ? row : l)),
    });
  }
  return (
    <div className="split editor">
      <section>
        <div className="between">
          <h2>Brief &amp; checklist</h2>
          {copyBrief}
        </div>
        {warnings(doc).map((w) => (
          <p key={w} role="status">
            {w}
          </p>
        ))}
        {sections.map((section) => {
          const rows = doc.lines.filter((l) => l.section === section);
          return (
            <div className="group" key={section}>
              <div className="between">
                <h3>{section}</h3>
                <button
                  aria-label={"Add line · " + section}
                  onClick={() => {
                    const id = crypto.randomUUID();
                    setFresh(id);
                    update({
                      ...doc,
                      lines: [...doc.lines, newLine(id, section)],
                    });
                  }}
                >
                  <Plus />
                  Add line
                </button>
              </div>
              {rows.map((l, i) => {
                const quote = evidenceQuote(l, doc);
                return (
                  <div className="entry" key={l.id}>
                    {section === "Deliverables" && (
                      <label className="tick">
                        <input
                          type="checkbox"
                          checked={l.checkedByUser}
                          aria-label={l.text || "New deliverable"}
                          onChange={(e) =>
                            replace({ ...l, checkedByUser: e.target.checked })
                          }
                        />
                      </label>
                    )}
                    <div className="grow min-w-0">
                      <textarea
                        rows={1}
                        autoFocus={l.id === fresh}
                        placeholder="Type a line…"
                        aria-label={section + " line " + (i + 1)}
                        value={l.text}
                        onChange={(e) =>
                          replace(
                            editLine(
                              l,
                              e.target.value.replace(/[\r\n]+/g, " "),
                              doc,
                            ),
                          )
                        }
                      />
                      <small>{attribution(l, doc)}</small>
                      {quote && quote !== l.text && (
                        <small className="block">Original · “{quote}”</small>
                      )}
                    </div>
                    <button
                      className="icon"
                      aria-label={"Remove " + section + " line " + (i + 1)}
                      onClick={() => update(removeLine(doc, l.id))}
                    >
                      <Trash2 />
                    </button>
                  </div>
                );
              })}
              {section === "To be confirmed" &&
                gaps(doc.result).map((label) => (
                  <div key={label} className="line">
                    {label} — To be confirmed
                  </div>
                ))}
            </div>
          );
        })}
      </section>
      <div>
        <section>
          <div className="between">
            <h2>Client questions</h2>
            {copyQuestions}
          </div>
          <textarea
            aria-label="Client questions"
            value={doc.questions}
            onChange={(e) => update({ ...doc, questions: e.target.value })}
          />
          {doc.result.questions.length > 5 && (
            <details>
              <summary>
                More questions ({doc.result.questions.length - 5})
              </summary>
              {doc.result.questions.slice(5).map((q) => (
                <p key={q.id} className="line">
                  {q.text}
                </p>
              ))}
            </details>
          )}
        </section>
        <section>
          <h2>
            <ShieldCheck />
            {restore ? "Edited by you" : "Ready for your review"}
          </h2>
          <p>
            Checking a task records your progress. Only the original request
            shows what the client said. Review each line before sharing.
          </p>
          {restore && (
            <button
              onClick={() => {
                if (confirm("Discard your changes?")) restore();
              }}
            >
              <Undo2 />
              Restore draft
            </button>
          )}
        </section>
      </div>
    </div>
  );
}
