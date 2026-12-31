"use client";
import { useWorkspace } from "./use-workspace";
import { Editor } from "./editor";
import {
  createDraft,
  formatBrief,
  type Draft,
  type Result,
} from "../lib/brief";
import { Review } from "./review";
import { assemble } from "../lib/result";
import { useState, useRef, useEffect } from "react";
import {
  ArrowRight,
  ArrowLeft,
  Check,
  Copy,
  FileCheck2,
  CircleHelp,
  ScanLine,
  MessageSquareText,
  Clipboard,
  Globe,
  PenTool,
  Clapperboard,
  LockKeyhole,
  X,
  Undo2,
  Download,
  Plus,
  CircleDashed,
  LoaderCircle,
  EyeOff,
} from "lucide-react";
import { detect, local, type Template } from "../lib/engine";

const examples = [
  {
    name: "Bakery website",
    icon: Globe,
    text: "Hi! We run a small bakery in Pune and need a modern website quickly. It should have a menu page and a contact form. Maybe online ordering too. No login needed. My cousin will send the photos. We want it live before our second shop opens. My friend loved the site you made for her.",
  },
  {
    name: "Brand identity",
    icon: PenTool,
    text: "We need a logo and a brand identity for our café. Please deliver SVG and PNG files. We want something bold. Our budget is ₹35,000. We need it by 14 February. I will provide the brand assets. Maybe add a few mockups?",
  },
  {
    name: "Launch video",
    icon: Clapperboard,
    text: "We need a launch video for our mobile app. Please deliver a 30-second MP4. Can you include subtitles? We will send the footage. We need it by 10 March. Budget is flexible.",
  },
];
const steps = ["Request", "Review", "Brief"];
export default function Studio({ ai }: { ai: false | "Adaption" | "Claude" }) {
  const [text, setText] = useState(""),
    [ranges, setRanges] = useState<[number, number][]>([]),
    [type, setType] = useState<Template | "Auto">("Auto");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [mode, setMode] = useState("");

  const [doc, setDoc] = useState<Draft>(),
    [initial, setInitial] = useState<Draft>(),
    [copied, setCopied] = useState(""),
    [selection, select] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const input = useRef<HTMLTextAreaElement>(null),
    help = useRef<HTMLDialogElement>(null);
  const masked = ranges.reduce(
    (s, [a, b]) => s.slice(0, a) + "█".repeat(b - a) + s.slice(b),
    text,
  );
  const template = type === "Auto" ? detect(masked) : type;
  const { step, go, saved, toggle, problem, clear, forget } = useWorkspace(
    !!text || !!doc,
    (data) => {
      setDoc(data.doc);
      setInitial(data.initial);
      setMode(data.mode);

      setText(data.doc.text);
      setType(data.doc.result.template === "Website" ? "Website" : "General");
    },
    doc && initial ? { doc, initial, mode } : undefined,
  );
  const changed = JSON.stringify(doc) !== JSON.stringify(initial);
  const brief = doc ? formatBrief(doc) : "",
    questions = doc?.questions ?? "";
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    setCopied("");
  }, [step]);
  function reset() {
    if ((text || doc) && !confirm("Clear this request and all edits?")) return;
    setText("");
    setRanges([]);
    setType("Auto");
    clear();
    setError("");
    setMode("");

    setDoc(undefined);
    setInitial(undefined);
    select(false);
  }
  function update(s: string) {
    setText(s);
    setRanges([]);
    setError("");
    select(false);
  }
  async function run(useAI: boolean) {
    if (!masked.trim() || busy) return;
    if (
      mode &&
      changed &&
      !confirm("Replace your edited draft with a new analysis?")
    )
      return;
    setBusy(true);
    setError("");
    try {
      let result: Result;
      if (useAI) {
        const res = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: masked, template }),
          signal: AbortSignal.timeout(55000),
        });
        const data = await res.json();
        if (
          !res.ok ||
          !data?.ok ||
          data.contract !== "1.0" ||
          data.mode !== "ai" ||
          ![
            "findings",
            "decisions",
            "passages",
            "questions",
            "rejected",
            "notices",
          ].every((k) => Array.isArray(data[k]))
        ) {
          setError(
            data?.error?.message ||
              "AI review failed. Your request is still here.",
          );
          return;
        }
        result = data;
      } else
        result = assemble(
          masked,
          template,
          local(masked, template),
          [],
          "keywords",
        );

      const next = createDraft(masked, result);
      if (saved) forget();
      setDoc(next);
      setInitial(next);
      setMode(useAI ? (ai || "AI") + " + rules" : "Keyword help");
      go(1);
    } catch (e) {
      setError(
        e instanceof Error && e.name === "TimeoutError"
          ? "AI review timed out. Your request is still here. Please retry."
          : e instanceof SyntaxError
            ? "The server returned an unreadable response. Your request is still here. Please retry."
            : "The review could not finish. Your request is still here. Retry or choose Keyword help.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function copy(value: string, name: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(name);
      setTimeout(() => setCopied(""), 2200);
    } catch {
      window.prompt("Select and copy this text", value);
    }
  }
  const all = [brief, questions && "CLIENT QUESTIONS\n" + questions]
    .filter(Boolean)
    .join("\n\n");
  function download() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([all], { type: "text/plain;charset=utf-8" }),
    );
    a.download = "Project-brief.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const control = (value: string, name: string) => (
    <button
      className="small"
      disabled={!value}
      onClick={() => copy(value, name)}
    >
      {copied === name ? (
        <>
          <Check />
          Copied
        </>
      ) : (
        <>
          <Copy />
          {name}
        </>
      )}
    </button>
  );
  return (
    <>
      {step === 2 && (
        <article className="printout">
          <strong>BriefReady</strong>
          {all
            .split("\n")
            .map((line, i) =>
              line && /^[A-Z &]+$/.test(line) ? (
                <h3 key={i}>{line}</h3>
              ) : (
                <p key={i}>{line}</p>
              ),
            )}
        </article>
      )}
      <header>
        <div className="bar">
          <div className="brand">
            <span>
              <FileCheck2 />
            </span>
            BriefReady
          </div>
          <div className="flex gap-4">
            {doc && (
              <button disabled={busy} onClick={reset}>
                <Plus />
                New brief
              </button>
            )}
            <button onClick={() => help.current?.showModal()}>
              <CircleHelp />
              How it works
            </button>
          </div>
        </div>
      </header>
      <dialog ref={help} aria-label="How it works">
        <button
          className="float-right"
          aria-label="Close"
          onClick={() => help.current?.close()}
        >
          <X />
        </button>
        <h2>How it works</h2>
        <p>
          <b>1. Paste a message.</b> Select any sensitive text and choose Redact
          before analysing. Undo redactions in reverse order.
        </p>
        <p>
          <b>2. Check the evidence.</b> Select a finding to locate its exact
          words. A feature can be confirmed even if the full list is open. Check
          unused text and exclusions.
        </p>
        <p>
          <b>3. Edit and share.</b> Review every line before copying. Nothing is
          sent to your client automatically.
        </p>
        <p>
          {ai
            ? "AI review sends the message, including any details you leave visible, to our server and " +
              (ai === "Claude" ? "Anthropic" : ai) +
              " for extraction and context review. Provider retention policies apply."
            : "Keyword help runs in this browser. It flags possible matches and confirms nothing."}{" "}
          Drafts stay in memory unless you opt into a tab copy. New brief clears
          it.
        </p>
      </dialog>
      <main className={step ? "wide" : ""}>
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {busy
            ? "Analysing"
            : step === 1 && doc
              ? "Review ready. " +
                doc.result.findings.length +
                " findings. " +
                doc.result.decisions.filter((d) => d.status !== "Confirmed")
                  .length +
                " open decisions."
              : steps[step]}
        </div>
        <nav aria-label="Progress">
          {steps.map((s, i) => (
            <div
              key={s}
              aria-current={i === step ? "step" : undefined}
              className={i <= step ? "on" : ""}
            >
              <span>{i < step ? <Check /> : i + 1}</span>
              {s}
            </div>
          ))}
        </nav>
        {problem && <p role="alert">{problem}</p>}
        {doc && (
          <div className="storage">
            {!step && (
              <button disabled={busy} className="small" onClick={() => go(1)}>
                Return to review <ArrowRight />
              </button>
            )}
            <small>
              {!step && masked !== doc.text
                ? "Review uses the last analysed message. "
                : null}
              {saved
                ? "Tab copy on · New brief clears it."
                : "In memory · Refresh clears your draft."}
            </small>
            <button disabled={busy} onClick={toggle}>
              {saved ? "Remove tab copy" : "Keep a copy in this tab"}
            </button>
          </div>
        )}
        {!step ? (
          <div className="intro">
            <h1 ref={heading} tabIndex={-1}>
              From client message
              <br />
              to <em>clear project brief.</em>
            </h1>
            <p>See what’s confirmed, what’s unclear and what to ask next.</p>
            <section className="composer">
              <div className="between">
                <label htmlFor="message">
                  <MessageSquareText />
                  Client message
                </label>
                <select
                  aria-label="Project template"
                  value={type}
                  disabled={busy}
                  onChange={(e) => setType(e.target.value as typeof type)}
                >
                  <option value="Auto">Auto-detect</option>
                  <option>Website</option>
                  <option>General</option>
                </select>
              </div>
              <textarea
                id="message"
                ref={input}
                value={masked}
                disabled={busy}
                readOnly={!!ranges.length}
                maxLength={4000}
                onSelect={(e) =>
                  select(
                    e.currentTarget.selectionStart !==
                      e.currentTarget.selectionEnd,
                  )
                }
                onChange={(e) => update(e.target.value)}
                placeholder="Paste a client email, chat or project request here…"
              />
              <div className="between tools">
                <div className="flex gap-3 flex-wrap">
                  {!text && (
                    <button
                      disabled={busy}
                      onClick={async () => {
                        try {
                          update(
                            (await navigator.clipboard.readText()).slice(
                              0,
                              4000,
                            ),
                          );
                        } catch {
                          input.current?.focus();
                          setError(
                            "Paste directly into the message box using Ctrl+V or ⌘V.",
                          );
                        }
                      }}
                    >
                      <Clipboard />
                      Paste
                    </button>
                  )}
                  {text && (
                    <button
                      disabled={busy || !selection}
                      title="Select sensitive text first"
                      onClick={() => {
                        const t = input.current!;
                        if (t.selectionStart < t.selectionEnd)
                          setRanges([
                            ...ranges,
                            [t.selectionStart, t.selectionEnd],
                          ]);
                        select(false);
                      }}
                    >
                      <EyeOff />
                      Redact selection
                    </button>
                  )}
                  {!!ranges.length && (
                    <button
                      disabled={busy}
                      onClick={() => setRanges(ranges.slice(0, -1))}
                    >
                      <Undo2 />
                      Undo
                    </button>
                  )}
                  {text && (
                    <button disabled={busy} onClick={reset}>
                      Clear
                    </button>
                  )}
                </div>
                <small>{text.length} / 4000</small>
              </div>
              <div className="action">
                <small>
                  <LockKeyhole />
                  {ai
                    ? "Redact private details before sending to " + ai
                    : "AI unavailable · Choose Keyword help"}
                </small>
                <button
                  disabled={busy || !masked.replaceAll("█", "").trim()}
                  onClick={() => run(false)}
                >
                  Keyword help
                </button>
                <button
                  hidden={
                    typeof window !== "undefined" &&
                    window.location.protocol === "file:"
                  }
                  className="primary"
                  disabled={busy || !masked.replaceAll("█", "").trim()}
                  onClick={() => run(true)}
                >
                  {busy ? (
                    <>
                      <LoaderCircle className="spin" />
                      Analysing…
                    </>
                  ) : (
                    <>
                      {error ? "Retry" : "Analyse request"}
                      <ArrowRight />
                    </>
                  )}
                </button>
              </div>
            </section>
            {error && <p role="alert">{error} </p>}
            {!!ranges.length && (
              <p>Editing is paused until you undo all redactions.</p>
            )}
            <div className="samples">
              Try an example
              {examples.map(({ name, text: s, icon: Icon }) => (
                <button
                  className="small"
                  key={name}
                  disabled={busy}
                  onClick={() => {
                    if (
                      !text ||
                      examples.some((e) => e.text === text) ||
                      confirm("Replace this message?")
                    ) {
                      update(s);
                      setType("Auto");
                    }
                  }}
                >
                  <Icon />
                  {name}
                </button>
              ))}
            </div>
            <div className="guide">
              {[
                [ScanLine, "Trace every finding", "Check the original words."],
                [
                  CircleDashed,
                  "Spot open decisions",
                  "Catch gaps before quoting.",
                ],
                [
                  FileCheck2,
                  "Share a clear scope",
                  "Edit the brief and questions.",
                ],
              ].map(([Icon, title, sub]: any) => (
                <div key={title}>
                  <Icon />
                  <div>
                    <b>{title}</b>
                    <small>{sub}</small>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <>
            <div className="between heading">
              <div>
                <button onClick={() => go(step - 1)}>
                  <ArrowLeft />
                  {step === 1 ? "Edit request" : "Review evidence"}
                </button>
                <h1 ref={heading} tabIndex={-1}>
                  {step === 1 ? "Review the request" : "Your project brief"}
                </h1>
                {doc && (
                  <small>
                    {doc.result.template} ·{" "}
                    {doc.result.mode === "ai"
                      ? "Checked by AI and our rules · " +
                        mode.replace(" + rules", "")
                      : Object.keys(doc.originals).length
                        ? "Keyword help only. You set the changed labels."
                        : "Keyword help only. Nothing is confirmed."}
                  </small>
                )}
              </div>
              {step === 1 ? (
                <button className="primary" onClick={() => go(2)}>
                  Edit brief <ArrowRight />
                </button>
              ) : (
                <div className="flex gap-2 flex-wrap">
                  {control(all, "Copy all")}
                  <button
                    className="small"
                    disabled={!all}
                    onClick={() => window.print()}
                  >
                    Print / PDF
                  </button>
                  <button
                    className="primary"
                    disabled={!all}
                    onClick={download}
                  >
                    <Download />
                    Save .txt
                  </button>
                </div>
              )}
            </div>
            {doc &&
              (doc.result.notices.length > 0 ||
                doc.result.rejected.length > 0) && (
                <section className="notices">
                  {doc.result.notices.map((n) => (
                    <p key={n}>{n}</p>
                  ))}
                  {doc.result.rejected.length > 0 && (
                    <>
                      <h2>
                        Removed suggestions · {doc.result.rejected.length}
                      </h2>
                      <ul>
                        {doc.result.rejected.map((r, i) => (
                          <li key={i}>
                            {r.value} — {r.reason}
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </section>
              )}
            {step === 1
              ? doc && <Review doc={doc} update={setDoc} edit={() => go(2)} />
              : doc && (
                  <Editor
                    doc={doc}
                    update={setDoc}
                    restore={changed ? () => setDoc(initial) : undefined}
                    copyBrief={control(brief, "Copy brief")}
                    copyQuestions={control(questions, "Copy questions")}
                  />
                )}
          </>
        )}
      </main>
    </>
  );
}
