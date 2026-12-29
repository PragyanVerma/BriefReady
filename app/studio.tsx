"use client";
import { assemble, toItems } from "../lib/result";
import { useState, useRef, useEffect } from "react";
import {
  ArrowRight,
  ArrowLeft,
  Check,
  Copy,
  FileCheck2,
  CircleHelp,
  ShieldCheck,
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
  ChevronRight,
  CircleCheck,
  TriangleAlert,
  CircleDashed,
  LoaderCircle,
  EyeOff,
} from "lucide-react";
import {
  fields,
  detect,
  local,
  summarize,
  draft,
  type Item,
  type Template,
} from "../lib/engine";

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
  const [step, setStep] = useState(0),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [mode, setMode] = useState("");
  const [notices, setNotices] = useState<string[]>([]);
  const [items, setItems] = useState<Item[]>([]),
    [focus, setFocus] = useState<Item>(),
    [read, setRead] = useState<number[]>([]);
  const [brief, setBrief] = useState(""),
    [questions, setQuestions] = useState(""),
    [copied, setCopied] = useState(""),
    [selection, select] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null),
    help = useRef<HTMLDialogElement>(null),
    highlight = useRef<HTMLElement>(null);
  const masked = ranges.reduce(
    (s, [a, b]) => s.slice(0, a) + "█".repeat(b - a) + s.slice(b),
    text,
  );
  const template = type === "Auto" ? detect(masked) : type;
  const { open, unused } = summarize(masked, template, items);
  const original = draft(masked, template, items);
  const changed = brief !== original.brief || questions !== original.questions;
  useEffect(() => {
    window.scrollTo(0, 0);
    setCopied("");
  }, [step]);
  useEffect(() => {
    highlight.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [focus]);
  function reset() {
    if (text && !confirm("Clear this request and all edits?")) return;
    setText("");
    setRanges([]);
    setType("Auto");
    setStep(0);
    setError("");
    setMode("");
    setItems([]);
    setBrief("");
    setQuestions("");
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
      let rows: Item[];
      if (useAI) {
        const res = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: masked, template }),
          signal: AbortSignal.timeout(55000),
        });
        const result = await res.json();
        if (!res.ok || result.ok === false) {
          setError(
            result.error?.message ||
              "AI review failed. Your request is still here.",
          );
          return;
        }
        rows = toItems(result);
        setNotices(result.notices);
      } else {
        rows = local(masked, template);
        setNotices(assemble(masked, template, rows, [], "keywords").notices);
      }
      const d = draft(masked, template, rows);
      setItems(rows);
      setFocus(undefined);
      setRead([]);
      setBrief(d.brief);
      setQuestions(d.questions);
      setMode(useAI ? ai + " + rules" : "Keyword help");
      setStep(1);
    } catch {
      setError(
        "AI review failed. Your message is still here. Retry or use local rules.",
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
            {step > 0 && (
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
      <dialog ref={help}>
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
            : "Keyword help runs in this browser. They look for English keywords and can miss context or mislabel requests."}{" "}
          This app does not save your messages. Refreshing clears the draft.
        </p>
      </dialog>
      <main className={step ? "wide" : ""}>
        <nav>
          {steps.map((s, i) => (
            <div key={s} className={i <= step ? "on" : ""}>
              <span>{i < step ? <Check /> : i + 1}</span>
              {s}
            </div>
          ))}
        </nav>
        {!step ? (
          <div className="intro">
            <h1>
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
                    : "Keyword help · Stays in your browser"}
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
                <button onClick={() => setStep(step - 1)}>
                  <ArrowLeft />
                  {step === 1 ? "Edit request" : "Review evidence"}
                </button>
                <h1>
                  {step === 1 ? "Review the request" : "Your project brief"}
                </h1>
                <small>
                  {notices.map((n) => (
                    <span key={n}>{n} </span>
                  ))}
                  {template} · {mode} ·{" "}
                  {mode === "Keyword help"
                    ? "Nothing is confirmed."
                    : "Check the wording before sharing."}
                </small>
              </div>
              {step === 1 ? (
                <button className="primary" onClick={() => setStep(2)}>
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
            {step === 1 ? (
              <div className="split">
                <aside>
                  <section>
                    <h2>Original request</h2>
                    <div className="source">
                      {focus ? (
                        <>
                          {text.slice(0, focus.start)}
                          <mark ref={highlight}>
                            {text.slice(focus.start, focus.end)}
                          </mark>
                          {text.slice(focus.end)}
                        </>
                      ) : (
                        text
                      )}
                    </div>
                    <small>
                      {focus
                        ? "Highlighted evidence · " +
                          focus.start +
                          "–" +
                          focus.end
                        : "Select a finding to highlight its source."}
                    </small>
                  </section>
                  <section>
                    <h2>Open decisions · {open.length}</h2>
                    {open.map((o) => (
                      <div className="line between" key={o.key}>
                        {fields[o.key][0]}
                        <small>
                          {
                            [
                              "Blocks planning",
                              "Affects cost or timing",
                              "Follow up",
                            ][o.priority]
                          }
                        </small>
                      </div>
                    ))}
                  </section>
                </aside>
                <div>
                  {(["Confirmed", "Excluded", "Unclear"] as const).map(
                    (status) => {
                      const rows = items.filter((i) => i.status === status);
                      if (!rows.length && status === "Excluded") return null;
                      return (
                        <section key={status}>
                          <h2 className={status}>
                            {status === "Unclear" ? (
                              <TriangleAlert />
                            ) : (
                              <CircleCheck />
                            )}
                            {status} · {rows.length}
                          </h2>
                          {!rows.length && <small>No matches found</small>}
                          {rows.map((i) => (
                            <button
                              className={"row " + (focus === i ? "active" : "")}
                              key={i.key + i.start}
                              onClick={() => setFocus(i)}
                            >
                              <div>
                                <b>{fields[i.key][0]}</b>
                                <p>“{i.quote}”</p>
                                {i.reason && <small>{i.reason}</small>}
                              </div>
                              <ChevronRight />
                            </button>
                          ))}
                        </section>
                      );
                    },
                  )}
                  <section>
                    <h2>
                      <CircleDashed />
                      Missing · {open.filter((o) => o.missing).length}
                    </h2>
                    {open
                      .filter((o) => o.missing)
                      .map((o) => (
                        <p className="line" key={o.key}>
                          {fields[o.key][0]} — To be confirmed
                        </p>
                      ))}
                  </section>
                  <section>
                    <h2>Not reviewed yet · {unused.length - read.length}</h2>
                    <small>
                      Check any leftover words. Add useful details in the
                      editor.
                    </small>
                    {unused.map((s, i) => (
                      <label className="line" key={i}>
                        <input
                          type="checkbox"
                          checked={read.includes(i)}
                          onChange={() =>
                            setRead(
                              read.includes(i)
                                ? read.filter((n) => n !== i)
                                : [...read, i],
                            )
                          }
                        />
                        <span
                          className={read.includes(i) ? "line-through" : ""}
                        >
                          {s}
                        </span>
                      </label>
                    ))}
                  </section>
                  <button className="primary" onClick={() => setStep(2)}>
                    Edit brief <ArrowRight />
                  </button>
                </div>
              </div>
            ) : (
              <div className="split editor">
                <section>
                  <div className="between">
                    <h2>Brief & checklist</h2>
                    {control(brief, "Copy brief")}
                  </div>
                  {brief.split("\n").some((l) => /^[☐☑] /.test(l)) && (
                    <details className="tasks" open>
                      <summary>Track deliverables</summary>
                      {brief.split("\n").map(
                        (line, i) =>
                          /^[☐☑] /.test(line) && (
                            <label key={i}>
                              <input
                                type="checkbox"
                                checked={line.startsWith("☑")}
                                onChange={() =>
                                  setBrief(
                                    brief
                                      .split("\n")
                                      .map((l, n) =>
                                        n === i
                                          ? (l.startsWith("☑") ? "☐" : "☑") +
                                            l.slice(1)
                                          : l,
                                      )
                                      .join("\n"),
                                  )
                                }
                              />
                              {line.slice(2)}
                            </label>
                          ),
                      )}
                    </details>
                  )}
                  <textarea
                    aria-label="Editable brief"
                    value={brief}
                    onChange={(e) => setBrief(e.target.value)}
                  />
                </section>
                <div>
                  <section>
                    <div className="between">
                      <h2>Client questions</h2>
                      {control(questions, "Copy questions")}
                    </div>
                    <textarea
                      aria-label="Client questions"
                      value={questions}
                      onChange={(e) => setQuestions(e.target.value)}
                    />
                    {open.length > 5 && (
                      <details>
                        <summary>More questions ({open.length - 5})</summary>
                        {open.slice(5).map((o) => (
                          <p className="line" key={o.key}>
                            {o.question}
                          </p>
                        ))}
                      </details>
                    )}
                  </section>
                  <section>
                    <h2>
                      <ShieldCheck />
                      {changed ? "Edited by you" : "Ready for your review"}
                    </h2>
                    <p>
                      Edits are yours and do not change the original evidence.
                      Check the scope and questions before sharing. Refreshing
                      clears this draft.
                    </p>
                    {changed && (
                      <button
                        onClick={() => {
                          if (confirm("Discard your changes?")) {
                            setBrief(original.brief);
                            setQuestions(original.questions);
                          }
                        }}
                      >
                        <Undo2 />
                        Restore draft
                      </button>
                    )}
                  </section>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </>
  );
}
