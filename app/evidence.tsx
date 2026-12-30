import { useRef, useEffect } from "react";
import type { Draft } from "../lib/brief";
import type { Span } from "../lib/contract";
import { parts } from "../lib/evidence-view";
import { overlaps } from "../lib/review";

export function Summary({ result }: { result: Draft["result"] }) {
  const blockers = result.decisions.filter(
    (d) => d.priority === "Blocks the build" && d.status !== "Confirmed",
  ).length;
  return (
    <section className="summary between">
      <div>
        <h2>
          {blockers} blocker{blockers === 1 ? "" : "s"} open
        </h2>
        <small>
          {blockers
            ? blockers === 1
              ? "Settle it before the build starts."
              : "Settle them before the build starts."
            : "Check the remaining scope before sharing."}
        </small>
      </div>
      <div className="totals">
        <b>Decisions</b>
        {["Confirmed", "Unclear", "Missing"].map((s) => (
          <span key={s} className={s}>
            {result.decisions.filter((d) => d.status === s).length} {s}
          </span>
        ))}
      </div>
    </section>
  );
}

export function Evidence({ doc, focus }: { doc: Draft; focus?: Span }) {
  const { text, result } = doc;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = box.current,
      mark = host?.querySelector("mark");
    if (!host || !mark) return;
    host.scrollTop +=
      mark.getBoundingClientRect().top -
      host.getBoundingClientRect().top -
      host.clientHeight / 3;
  }, [focus]);
  function render(start: number, end: number) {
    if (start >= end) return null;
    const ranges = parts({ start, end }, result.findings);
    return ranges.map((piece) => {
      const value = text.slice(piece.start, piece.end);
      if (piece.state !== "unused")
        return (
          <span
            key={piece.start}
            className={piece.state === "Confirmed" ? "solid" : "wavy"}
          >
            {value}
          </span>
        );
      const children = [];
      let cursor = piece.start;
      for (const p of result.passages) {
        if (
          !overlaps(piece, p.span) ||
          p.state === "Reviewed by you" ||
          p.state === "Dismissed"
        )
          continue;
        const left = Math.max(cursor, p.span.start),
          right = Math.min(piece.end, p.span.end);
        children.push(
          text.slice(cursor, left),
          <span key={p.id} className="unused">
            {text.slice(left, right)}
          </span>,
        );
        cursor = right;
      }
      return (
        <span key={piece.start}>
          {children}
          {text.slice(cursor, piece.end)}
        </span>
      );
    });
  }
  return (
    <section>
      <h2>Original request</h2>
      <div className="legend">
        <span className="solid">Confirmed</span>
        <span className="wavy">Unclear</span>
        <span className="unused">Unreviewed</span>
      </div>
      <div
        className="source"
        ref={box}
        tabIndex={0}
        role="region"
        aria-label="Source text"
      >
        {focus ? (
          <>
            {render(0, focus.start)}
            <mark>{render(focus.start, focus.end)}</mark>
            {render(focus.end, text.length)}
          </>
        ) : (
          render(0, text.length)
        )}
      </div>
      <small>
        {focus
          ? "Highlighted evidence · " + focus.start + "–" + focus.end
          : "Select a finding to highlight its source."}
      </small>
    </section>
  );
}
