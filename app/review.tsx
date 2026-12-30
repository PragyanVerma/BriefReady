import { useState } from "react";
import {
  CircleCheck,
  TriangleAlert,
  ArrowRight,
  ChevronRight,
  PenLine,
  Trash2,
} from "lucide-react";
import { fields } from "../lib/engine";
import { type Draft, editLine, attribution } from "../lib/brief";
import type { Span } from "../lib/contract";
import {
  changeFinding,
  label,
  passageAction,
  removeLine,
  states,
  type Label,
} from "../lib/review";

export function Review({
  doc,
  update,
  edit,
}: {
  doc: Draft;
  update: (next: Draft) => void;
  edit: () => void;
}) {
  const [focus, select] = useState<Span>();
  const [editing, setEditing] = useState("");
  const { result, text } = doc;
  const open = result.decisions.filter((d) => d.status !== "Confirmed");
  return (
    <div className="split">
      <aside>
        <section>
          <h2>Original request</h2>
          <div className="source">
            {focus ? (
              <>
                {text.slice(0, focus.start)}
                <mark>{text.slice(focus.start, focus.end)}</mark>
                {text.slice(focus.end)}
              </>
            ) : (
              text
            )}
          </div>
          <small>
            {focus
              ? "Highlighted evidence · " + focus.start + "–" + focus.end
              : "Select a finding to highlight its source."}
          </small>
        </section>
        <section>
          <h2>Open decisions · {open.length}</h2>
          {open.map((d) => (
            <div className="line" key={d.key}>
              <div className="between">
                <b>{fields[d.key][0]}</b>
                <small>{d.status}</small>
              </div>
              <small>
                {d.priority}
                {d.note && " · " + d.note}
              </small>
            </div>
          ))}
        </section>
      </aside>
      <div>
        {(["Confirmed", "Not included", "Unclear"] as const).map((status) => {
          const rows = result.findings.filter((f) => label(f) === status);
          if (!rows.length && status === "Not included") return null;
          return (
            <section key={status}>
              <h2 className={status}>
                {status === "Unclear" ? <TriangleAlert /> : <CircleCheck />}
                {status} · {rows.length}
              </h2>
              {!rows.length && <small>No matches found</small>}
              {rows.map((f) => {
                const line = doc.lines.find((l) => l.id === f.id)!;
                const active = focus === f.span;
                return (
                  <div className="finding" key={f.id}>
                    <button
                      className={"row " + (active ? "active" : "")}
                      onClick={() => select(f.span)}
                    >
                      <span>
                        <b>
                          {
                            fields[
                              f.decision ??
                                (f.kind === "vague-word" ? "style" : "other")
                            ][0]
                          }
                        </b>
                        <span className="block my-1">“{f.quote}”</span>
                        {line.text !== line.quote && (
                          <strong className="block">{line.text}</strong>
                        )}
                        <small>{attribution(line, doc)}</small>
                        {f.reason && (
                          <small className="block Unclear">{f.reason}</small>
                        )}
                        {f.replaces && (
                          <small className="block">
                            Replaces “{f.replaces.quote}”
                          </small>
                        )}
                      </span>
                      <ChevronRight />
                    </button>
                    {editing === f.id && (
                      <textarea
                        autoFocus
                        aria-label="Finding wording"
                        value={line.text}
                        onChange={(e) =>
                          update({
                            ...doc,
                            lines: doc.lines.map((l) =>
                              l === line ? editLine(l, e.target.value) : l,
                            ),
                          })
                        }
                      />
                    )}
                    <div className="controls">
                      <select
                        aria-label={"Label for " + f.quote}
                        value={status}
                        onChange={(e) =>
                          update(
                            changeFinding(doc, f.id, e.target.value as Label),
                          )
                        }
                      >
                        <option>Confirmed</option>
                        <option>Unclear</option>
                        <option>Not included</option>
                      </select>
                      <button
                        onClick={() => setEditing(editing === f.id ? "" : f.id)}
                      >
                        <PenLine />
                        {editing === f.id ? "Done" : "Edit"}
                      </button>
                      <button
                        onClick={() => {
                          select(undefined);
                          update(removeLine(doc, f.id));
                        }}
                      >
                        <Trash2 />
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })}
            </section>
          );
        })}
        <section>
          <h2>Passage review</h2>
          <div className="counts">
            {states.map((s) => (
              <span key={s}>
                {s} · {result.passages.filter((p) => p.state === s).length}
              </span>
            ))}
          </div>
          <small>Full coverage of the text is not full understanding.</small>
          {result.passages
            .filter((p) => p.state !== "Referenced")
            .map((p) => (
              <div key={p.id} className="passage line">
                <small>
                  {p.state}
                  {p.flag && " · " + p.flag}
                </small>
                <button className="row" onClick={() => select(p.span)}>
                  {text.slice(p.span.start, p.span.end)}
                </button>
                <div className="controls">
                  {(p.state === "Not reviewed yet"
                    ? (["Use it", "Mark read", "Dismiss"] as const)
                    : (["Reopen"] as const)
                  ).map((a) => (
                    <button
                      className="small"
                      key={a}
                      onClick={() => update(passageAction(doc, p.id, a))}
                    >
                      {a}
                    </button>
                  ))}
                </div>
              </div>
            ))}
        </section>
        <button className="primary" onClick={edit}>
          Edit brief <ArrowRight />
        </button>
      </div>
    </div>
  );
}
