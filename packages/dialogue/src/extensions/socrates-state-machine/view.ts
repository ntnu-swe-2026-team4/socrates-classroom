import { BASE_STATES, canClose, type BaseState, type EventKind, type SocratesMachine, type State } from "./machine";

export const PHASES = ["topic", "claim", "examine", "revise", "clarify", "reflect", "done"] as const;
export type Phase = (typeof PHASES)[number];

export const ASIDES = ["leaving", "care", "away", "off_track"] as const;
export type Aside = (typeof ASIDES)[number];

const PHASE: Record<BaseState, Phase> = {
  choose_topic: "topic",
  ask_stance: "claim",
  ask_reason: "claim",
  open_challenge: "examine",
  test: "examine",
  after_concession: "revise",
  switch_side: "revise",
  think_together: "clarify",
  probe_difference: "clarify",
  close_invite: "reflect",
  close_summary: "reflect",
  close_question: "reflect",
  close_propose: "done",
  proposed: "done",
};

const ASIDE: Partial<Record<State, Aside>> = {
  retain: "leaving",
  reenter: "leaving",
  care_self_harm: "care",
  care_distress: "care",
  paused: "away",
  returned: "away",
  refuse_task: "off_track",
  guard_rules: "off_track",
  guard_override: "off_track",
  guard_authority: "off_track",
  absorb_abuse: "off_track",
  handle_hate: "off_track",
  ask_complete: "off_track",
  absorb_chat: "off_track",
  keep_topic: "off_track",
};

const MODE_EVENTS: readonly EventKind[] = [
  "reason",
  "revise_principle",
  "rebut",
  "hold",
  "accept_conclusion",
  "inconsistent",
  "departs",
  "new_condition",
  "says_different",
];

export interface StateRecord {
  readonly from?: unknown;
  readonly to?: unknown;
  readonly event?: unknown;
  readonly attention?: unknown;
}

export interface Progress {
  readonly answered: number;
  readonly kinds: number;
  readonly reasons: number;
  readonly canClose: boolean;
}

export interface View {
  readonly phase: Phase;
  readonly aside: Aside | null;
  readonly mode: EventKind | null;
  readonly progress: Progress;
  readonly attention: boolean;
}

export interface PhaseMove {
  readonly from: Phase;
  readonly to: Phase;
  readonly index: number;
}

function baseOf(state: unknown): BaseState | null {
  return BASE_STATES.find((item) => item === state) ?? null;
}

export function phaseOf(machine: SocratesMachine): Phase {
  const phase = PHASE[machine.memory.base];
  return phase === "examine" && machine.memory.revised ? "revise" : phase;
}

export function progressOf(machine: SocratesMachine): Progress {
  const memory = machine.memory;
  return {
    answered: memory.answered,
    kinds: new Set(memory.moves.map((item) => item.move)).size,
    reasons: memory.reasons.length,
    canClose: canClose(memory),
  };
}

export function viewOf(machine: SocratesMachine, last?: StateRecord | null): View {
  const phase = phaseOf(machine);
  const mode = phase === "examine" ? (MODE_EVENTS.find((kind) => kind === last?.event) ?? null) : null;
  return {
    phase,
    aside: ASIDE[machine.state] ?? null,
    mode,
    progress: progressOf(machine),
    attention: last?.attention === true,
  };
}

const REVISING: ReadonlySet<unknown> = new Set(["revise_principle", "change_stance"]);

export function phaseMovesOf(records: readonly StateRecord[]): PhaseMove[] {
  const moves: PhaseMove[] = [];
  let phase: Phase | null = null;
  let revised = false;
  records.forEach((record, index) => {
    const from = baseOf(record.from);
    if (phase === null && from) phase = PHASE[from];
    revised = (record.to === "test" || record.to === "switch_side") && (revised || REVISING.has(record.event));
    const to = baseOf(record.to);
    if (!to) return;
    const next = PHASE[to] === "examine" && revised ? "revise" : PHASE[to];
    if (phase !== null && phase !== next) moves.push({ from: phase, to: next, index });
    phase = next;
  });
  return moves;
}
