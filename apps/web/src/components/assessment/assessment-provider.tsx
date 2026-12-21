"use client";

import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { CopyKey } from "@/lib/i18n";
import { draftFromInput, unsupportedId } from "@/lib/symptom-catalog";
import { extractSymptoms } from "@/lib/assist-client";
import type { AssistLanguage, ExtractionResponse, Observation } from "@/lib/assist-contract";
import { createSession, submitTurn, TriageRequestError } from "@/lib/triage-client";
import type { AgeGroup, SessionCreated, SymptomUpdate, TurnRequest, TurnResponse } from "@/lib/triage-contract";

export type AssessmentStep = "consent" | "input" | "confirm" | "followup" | "result" | "correction";
type ActiveSession = Omit<SessionCreated, "revision"> & { revision: number };
export type DraftEntry = { id: string; update: SymptomUpdate; observation?: Observation };

function errorKey(error: unknown): CopyKey {
  if (error instanceof TriageRequestError) {
    if (error.status === 422) return "invalidRequest";
    if (error.status === 404) return "missingSession";
    if (error.status === 409) return "staleSession";
  }
  return "failedRequest";
}

function useAssessmentState() {
  const router = useRouter();
  const [step, setStep] = useState<AssessmentStep>("consent");
  const [session, setSession] = useState<ActiveSession | null>(null);
  const [turn, setTurn] = useState<TurnResponse | null>(null);
  const [age, setAge] = useState<AgeGroup>("unknown");
  const [text, setText] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [draft, setDraft] = useState<DraftEntry[]>([]);
  const [unmatched, setUnmatched] = useState(0);
  const [extraction, setExtraction] = useState<ExtractionResponse | null>(null);
  const [extractionFailed, setExtractionFailed] = useState(false);
  const [language, setLanguage] = useState<AssistLanguage>("auto");
  const [cloudConsent, setCloudConsent] = useState(false);
  const [voiceUnresolved, setVoiceUnresolved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pendingRequest, setPendingRequest] = useState<TurnRequest | null>(null);
  const unverifiedAttempt = pendingRequest !== null;
  const [error, setError] = useState<CopyKey | null>(null);
  const inFlight = useRef(false);

  async function begin() {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      const created = await createSession(age);
      setSession(created);
      setStep("input");
    } catch (failure) {
      setError(errorKey(failure));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  function toggleSymptom(id: string) {
    setSelected((previous) => previous.includes(id)
      ? previous.filter((entry) => entry !== id) : [...previous, id]);
  }

  async function reviewInput() {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    setExtraction(null);
    setExtractionFailed(false);
    let needsReview = voiceUnresolved;
    let entries: DraftEntry[] = selected.map((symptom_id) => ({ id: `guided-${symptom_id}`, update: { symptom_id, answer: "yes" } }));
    try {
      if (text.trim()) {
        const parsed = await extractSymptoms({ simulated: true, text, language, cloud_consent: cloudConsent });
        const source = Array.from(text);
        if ([...parsed.observations.map((fact) => fact.evidence), ...parsed.unmapped].some((span) => source.slice(span.start, span.end).join("") !== span.text)) throw new Error("Invalid evidence");
        setExtraction(parsed);
        needsReview ||= parsed.requires_review;
        const extracted: DraftEntry[] = parsed.observations.map((fact, index) => ({ id: `extracted-${index}`, observation: fact,
          update: { symptom_id: fact.symptom_id, answer: fact.state === "present" ? "yes" : fact.state === "absent" ? "no" : "unsure",
            ...(fact.duration_hours !== null ? { duration_hours: fact.duration_hours } : {}),
            ...(fact.severity !== null ? { severity: fact.severity } : {}),
            ...(fact.associated_symptoms.length ? { associated_symptoms: fact.associated_symptoms } : {}) } }));
        entries = [...extracted, ...entries.filter((entry) => !extracted.some((fact) => fact.update.symptom_id === entry.update.symptom_id && fact.update.answer === "yes"))];
      }
    } catch {
      // The earlier exact phrase dictionary is a bounded local fallback. Always request review.
      const local = draftFromInput(text, selected);
      entries = local.updates.filter((update) => update.symptom_id !== unsupportedId).map((update, index) => ({ id: `local-${index}`, update }));
      needsReview = true;
      setExtractionFailed(true);
    } finally {
      if (needsReview) entries.push({ id: "review-required", update: { symptom_id: unsupportedId, answer: "unsure" } });
      setDraft(entries);
      setUnmatched(needsReview ? 1 : 0);
      setStep("confirm");
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function send(request: TurnRequest) {
    if (!session || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setPendingRequest(request);
    setError(null);
    try {
      const result = await submitTurn(request);
      if (result.session_id !== request.session_id || result.revision !== request.expected_revision + 1) {
        throw new TriageRequestError(503);
      }
      setTurn(result);
      setPendingRequest(null);
      setSession({ ...session, revision: result.revision });
      // The browser retains no raw input after the first committed structured turn.
      setText("");
      setSelected([]);
      setDraft([]);
      setUnmatched(0);
      setExtraction(null);
      setExtractionFailed(false);
      setCloudConsent(false);
      setVoiceUnresolved(false);
      setAge(result.decision.age_group);
      if (result.conversation_state === "AWAITING_ANSWER" && result.next_question) {
        setStep("followup");
      } else {
        setStep("result");
        router.push("/assessment/result");
      }
    } catch (failure) {
      setError(errorKey(failure));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function answer(updates: SymptomUpdate[], options?: Pick<TurnRequest, "age_group" | "correct_age_group">) {
    if (!session || pendingRequest || inFlight.current) return;
    await send({
      session_id: session.session_id,
      expected_revision: session.revision,
      updates,
      ...options,
    });
  }

  async function retryPending() {
    if (pendingRequest && !inFlight.current) await send(pendingRequest);
  }

  function editInput() {
    setStep("input");
    setError(null);
  }

  function viewResult() {
    if (turn && !inFlight.current && !unverifiedAttempt) router.push("/assessment/result");
  }

  function correct() {
    if (!turn || inFlight.current) return;
    setError(null);
    setStep("correction");
    router.push("/assessment");
  }

  function resume() {
    if (unverifiedAttempt && !inFlight.current) {
      router.push("/assessment");
      return;
    }
    if (turn && !inFlight.current) {
      setError(null);
      setStep(turn.conversation_state === "AWAITING_ANSWER" ? "followup" : "result");
      router.push(turn.conversation_state === "AWAITING_ANSWER" ? "/assessment" : "/assessment/result");
    }
  }

  function restart() {
    if (inFlight.current) return;
    setStep("consent");
    setSession(null);
    setTurn(null);
    setAge("unknown");
    setText("");
    setSelected([]);
    setDraft([]);
    setUnmatched(0);
    setExtraction(null);
    setExtractionFailed(false);
    setLanguage("auto");
    setCloudConsent(false);
    setVoiceUnresolved(false);
    setError(null);
    setPendingRequest(null);
    router.push("/assessment");
  }

  return {
    step, session, turn, age, setAge, text, setText, selected, toggleSymptom,
    draft, setDraft, unmatched, extraction, extractionFailed, language, setLanguage, cloudConsent, setCloudConsent, voiceUnresolved, setVoiceUnresolved,
    begin, reviewInput, answer, busy, unverifiedAttempt, pendingRequest, retryPending, error,
    editInput, viewResult, correct, resume, restart,
  };
}

type Assessment = ReturnType<typeof useAssessmentState>;
const Context = createContext<Assessment | null>(null);

export function AssessmentProvider({ children }: { children: ReactNode }) {
  const value = useAssessmentState();
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useAssessment() {
  const context = useContext(Context);
  if (!context) throw new Error("AssessmentProvider required");
  return context;
}
