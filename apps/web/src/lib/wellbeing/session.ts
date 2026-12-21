import { z } from "zod";
import { forms, itemCounts, type InstrumentId, type Score } from "./instruments";
import type { Locale } from "../i18n";

type Screening = {
  kind: "screening";
  instrument: InstrumentId;
  language: Locale;
  answers: readonly (Score | null)[];
  index: number;
  stage: "questions" | "impact" | "summary";
  impact: Score | null;
};
export type WellbeingState = { kind: "idle" } | Screening | { kind: "crisis" };
export const idleState = { kind: "idle" } as const;
export const crisisState = { kind: "crisis" } as const;

const response = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.null()]);
const eventSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("start"), instrument: z.enum(["phq9", "gad7"]), language: z.enum(["en", "hi"]), consent: z.literal(true) }),
  z.strictObject({ type: z.literal("answer"), index: z.number().int().nonnegative(), value: response }),
  z.strictObject({ type: z.literal("impact"), value: response }),
  z.strictObject({ type: z.literal("previous") }),
  z.strictObject({ type: z.literal("crisis") }),
  z.strictObject({ type: z.literal("delete") }),
]);
export type WellbeingEvent = z.infer<typeof eventSchema>;

// Inputs are closed ordinal events. No model response, raw text or supplied score is accepted.
export function transition(state: WellbeingState, input: unknown): WellbeingState {
  const parsed = eventSchema.safeParse(input);
  if (!parsed.success) return state;
  const event = parsed.data;
  if (event.type === "delete") return idleState;
  if (state.kind === "crisis") return state;
  if (event.type === "crisis" && state.kind === "screening") return crisisState;
  if (state.kind === "idle") {
    if (event.type !== "start") return state;
    return { kind: "screening", instrument: event.instrument, language: event.language,
      stage: "questions", index: 0, impact: null, answers: Array<null>(itemCounts[event.instrument]).fill(null) };
  }
  if (event.type === "answer" && state.stage === "questions" && event.index === state.index) {
    // Evaluate before advancing or calculating any total. A positive item 9 discards answers.
    if (state.instrument === "phq9" && state.index === 8 && event.value !== null && event.value > 0) return crisisState;
    const answers = state.answers.map((answer, index) => index === event.index ? event.value : answer);
    if (state.index < answers.length - 1) return { ...state, answers, index: state.index + 1 };
    const needsImpact = Boolean(forms[state.instrument][state.language].impact) && answers.some((answer) => answer !== null && answer > 0);
    return { ...state, answers, stage: needsImpact ? "impact" : "summary", impact: null };
  }
  if (event.type === "impact" && state.stage === "impact") return { ...state, impact: event.value, stage: "summary" };
  if (event.type === "previous") {
    if (state.stage !== "questions") return { ...state, stage: "questions", index: state.answers.length - 1 };
    if (state.index > 0) return { ...state, index: state.index - 1 };
  }
  return state;
}
