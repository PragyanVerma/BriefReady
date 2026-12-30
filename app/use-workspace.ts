import { recoverDraft } from "../lib/review";
import { useState, useEffect } from "react";
import type { Draft } from "../lib/brief";

const key = "briefready:v1";
type Snapshot = { doc: Draft; initial: Draft; mode: string };
export function useWorkspace(
  hasWork: boolean,
  restore: (data: Snapshot) => void,
  snapshot?: Snapshot,
) {
  const [step, setStep] = useState(0);
  const [saved, setSaved] = useState(false);
  const [problem, setProblem] = useState("");
  const [onRestore] = useState(() => restore);
  useEffect(() => {
    history.replaceState({ ...history.state, briefStep: 0 }, "");
    const previous = history.scrollRestoration;
    history.scrollRestoration = "manual";
    try {
      const raw = sessionStorage.getItem(key);
      if (raw) {
        const data = JSON.parse(raw);
        if (
          data?.doc?.result?.contract === "1.0" &&
          data.initial?.text === data.doc.text &&
          Array.isArray(data.doc.lines)
        ) {
          onRestore({ ...data, doc: recoverDraft(data.doc) });
          setSaved(true);
        }
      }
    } catch {
      setProblem(
        "Tab storage is unavailable. Copy or download your draft before leaving.",
      );
    }
    return () => {
      history.scrollRestoration = previous;
    };
  }, [onRestore]);
  const ready = !!snapshot;
  useEffect(() => {
    const pop = (event: PopStateEvent) => {
      const next = event.state?.briefStep;
      setStep(ready && (next === 1 || next === 2) ? next : 0);
    };
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("popstate", pop);
    if (hasWork) window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("popstate", pop);
      window.removeEventListener("beforeunload", warn);
    };
  }, [hasWork, ready]);
  function forget() {
    setSaved(false);
    try {
      sessionStorage.removeItem(key);
      setProblem("");
    } catch {
      setProblem(
        "Could not access tab storage. Close this tab to clear its copy.",
      );
    }
  }
  useEffect(() => {
    if (!saved || !snapshot) return;
    try {
      sessionStorage.setItem(key, JSON.stringify(snapshot));
    } catch {
      forget();
      setProblem("Tab copy failed. Download your draft before leaving.");
    }
  }, [saved, snapshot?.doc, snapshot?.initial, snapshot?.mode]);
  function toggle() {
    if (saved) forget();
    else if (
      confirm(
        "Save the analysed message with redactions, findings, edits, checks and questions in this tab? Visible details and anything you add will be saved. Anyone using this tab can read them after a refresh. New brief clears the copy.",
      )
    ) {
      setSaved(true);
      setProblem("");
    }
  }
  function go(next: number) {
    if (next === step) return;
    if (next === step - 1 && history.state?.briefStep === step) {
      history.back();
      return;
    }
    history.pushState({ ...history.state, briefStep: next }, "");
    setStep(next);
  }
  function clear() {
    forget();
    history.replaceState({ ...history.state, briefStep: 0 }, "");
    setStep(0);
  }
  return { step, go, saved, toggle, problem, clear, forget };
}
