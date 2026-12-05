export const CONCLUSION_PROPOSED_KIND = "app.conclusion_proposed";
export const CONCLUDED_KIND = "app.concluded";

export type ConclusionState = { kind: "open" } | { kind: "proposed" } | { kind: "concluded"; at: number };
export type ConclusionKind = ConclusionState["kind"];
export type ConclusionEvent = { kind: "proposed" } | { kind: "concluded"; at: number };

export const CONCLUSION_KINDS: readonly ConclusionKind[] = ["open", "proposed", "concluded"];

export function transition(state: ConclusionState, event: ConclusionEvent): ConclusionState | null {
  switch (state.kind) {
    case "open":
      return event.kind === "proposed" ? { kind: "proposed" } : null;
    case "proposed":
      return event.kind === "concluded" ? { kind: "concluded", at: event.at } : state;
    case "concluded":
      return state;
  }
}

export function conclusionEventOf(entry: { kind: string; data?: unknown }): ConclusionEvent | null {
  if (entry.kind === CONCLUSION_PROPOSED_KIND) return { kind: "proposed" };
  if (entry.kind !== CONCLUDED_KIND) return null;
  const at = typeof entry.data === "object" && entry.data !== null ? Reflect.get(entry.data, "at") : undefined;
  return { kind: "concluded", at: typeof at === "number" ? at : 0 };
}

export function conclusionOf(
  entries: readonly { kind: string; data?: unknown }[],
  initial: ConclusionState = { kind: "open" },
): ConclusionState {
  let state = initial;
  for (const entry of entries) {
    const event = conclusionEventOf(entry);
    if (event) state = transition(state, event) ?? state;
  }
  return state;
}
