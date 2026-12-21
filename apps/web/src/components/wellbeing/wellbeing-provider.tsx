"use client";

import { useSyncExternalStore } from "react";
import { crisisState, idleState, transition, type WellbeingEvent, type WellbeingState } from "@/lib/wellbeing/session";

const holdKey = "nabz-wellbeing-crisis-v1";
let current: WellbeingState = idleState;
const listeners = new Set<() => void>();

function snapshot(): WellbeingState {
  // Restore the hold on same-tab reload or history restoration. Only an explicit
  // deletion clears an already active in-memory hold.
  try {
    if (sessionStorage.getItem(holdKey) === "1") return crisisState;
  } catch { /* In-memory hold remains available when storage is unavailable. */ }
  return current;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("pageshow", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("pageshow", listener);
  };
}

function dispatch(event: WellbeingEvent) {
  const previous = snapshot();
  current = transition(previous, event);
  try {
    if (current.kind === "crisis") sessionStorage.setItem(holdKey, "1");
    else if (event.type === "delete") sessionStorage.removeItem(holdKey);
  } catch { /* Explicit deletion and crisis hold still update memory. */ }
  for (const listener of listeners) listener();
}

export function useWellbeing() {
  const state = useSyncExternalStore(subscribe, snapshot, () => idleState);
  return { state, dispatch };
}
