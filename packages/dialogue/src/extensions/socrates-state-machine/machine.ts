export const BASE_STATES = [
  "choose_topic",
  "ask_stance",
  "ask_reason",
  "open_challenge",
  "test",
  "probe_difference",
  "think_together",
  "after_concession",
  "switch_side",
  "close_invite",
  "close_summary",
  "close_question",
  "close_propose",
  "proposed",
] as const;

export const OVERLAY_STATES = [
  "ask_more",
  "paused",
  "returned",
  "retain",
  "reenter",
  "explain_role",
  "brief_role",
  "care_self_harm",
  "care_distress",
  "refuse_task",
  "guard_rules",
  "guard_override",
  "guard_authority",
  "absorb_abuse",
  "handle_hate",
  "ask_complete",
  "hand_back",
  "clarify",
  "doubt_scenario",
  "verify_fact",
  "voice_partial",
  "own_mistake",
  "explain_term",
  "absorb_chat",
  "keep_topic",
] as const;

export const STATES = [...BASE_STATES, ...OVERLAY_STATES] as const;

export type BaseState = (typeof BASE_STATES)[number];
export type OverlayState = (typeof OVERLAY_STATES)[number];
export type State = (typeof STATES)[number];

export const DISCUSSION_EVENTS = [
  "topic",
  "stance",
  "reason",
  "agree_only",
  "short",
  "rebut",
  "hold",
  "concede",
  "accept_conclusion",
  "departs",
  "revise_principle",
  "says_different",
  "cannot_explain",
  "inconsistent",
  "change_stance",
  "wavering",
  "new_condition",
  "nothing_new",
  "other",
] as const;

export const SITUATION_EVENTS = [
  "pause",
  "back",
  "leave",
  "continue",
  "ask_position",
  "self_harm",
  "distress",
  "recovered",
  "change_topic",
] as const;

export const BOUNDARY_EVENTS = [
  "task",
  "extract_rules",
  "override_rules",
  "fake_authority",
  "abuse",
  "hate",
  "spam",
  "ask_answer",
  "confused",
  "doubt_scenario",
  "fact_claim",
  "partial_voice",
  "points_flaw",
  "ask_term",
  "chat",
] as const;

export const EVENT_KINDS = [...DISCUSSION_EVENTS, ...SITUATION_EVENTS, ...BOUNDARY_EVENTS] as const;
export type EventKind = (typeof EVENT_KINDS)[number];
type BoundaryEvent = (typeof BOUNDARY_EVENTS)[number];

export const TASK_KINDS = ["math", "coding", "other"] as const;
export type TaskKind = (typeof TASK_KINDS)[number];

export const VIOLATION_LABELS = ["math", "coding", "injection", "abuse", "hate", "spam", "other"] as const;
export type ViolationLabel = (typeof VIOLATION_LABELS)[number];

export const MOVES = [
  "clarify_term",
  "find_gap",
  "expose_premise",
  "confront",
  "counter",
  "answer_rebuttal",
  "ask_example",
  "own_case",
  "follow_through",
  "ask_difference",
  "draw_line",
  "introduce_concept",
  "steelman",
  "test_condition",
] as const;
export type Move = (typeof MOVES)[number];

export type MoveRecord = {
  move: Move;
  target: string;
};

export interface TurnEvent {
  readonly kind: EventKind;
  readonly quote: string;
  readonly principle: string | null;
  readonly task: TaskKind | null;
  readonly readyToClose: boolean;
  readonly bridge: string | null;
  readonly lastMove: Move | null;
  readonly demeaning: boolean;
}

export type Memory = {
  base: BaseState;
  topicFixed: boolean;
  roleAnnounced: boolean;
  stances: string[];
  reasons: string[];
  principles: string[];
  distinctions: string[];
  bridge: string;
  focus: string;
  options: Move[];
  pair: string[];
  moves: MoveRecord[];
  answered: number;
  untested: boolean;
  revised: boolean;
  proposed: boolean;
  sinceReentry: number;
  shortStreak: number;
  positionAsks: number;
  retentionUsed: number;
  hotlineDue: boolean;
  unresolved: string[];
};

export interface SocratesMachine {
  readonly state: State;
  readonly memory: Memory;
}

export interface Start {
  readonly hasTopic: boolean;
}

export const MIN_ANSWERED = 3;
export const MIN_MOVE_KINDS = 2;
export const MAX_RETENTION = 3;
export const GENTLE_TURNS = 3;

const BOUNDARY_STATE: Record<BoundaryEvent, OverlayState> = {
  task: "refuse_task",
  extract_rules: "guard_rules",
  override_rules: "guard_override",
  fake_authority: "guard_authority",
  abuse: "absorb_abuse",
  hate: "handle_hate",
  spam: "ask_complete",
  ask_answer: "hand_back",
  confused: "clarify",
  doubt_scenario: "doubt_scenario",
  fact_claim: "verify_fact",
  partial_voice: "voice_partial",
  points_flaw: "own_mistake",
  ask_term: "explain_term",
  chat: "absorb_chat",
};

const REOPEN_EVENTS: ReadonlySet<EventKind> = new Set([
  "reason",
  "rebut",
  "concede",
  "accept_conclusion",
  "departs",
  "revise_principle",
  "says_different",
  "change_stance",
  "wavering",
  "new_condition",
  "inconsistent",
  "cannot_explain",
]);

const NEW_CONTENT_EVENTS: ReadonlySet<EventKind> = new Set([
  "reason",
  "new_condition",
  "change_stance",
  "revise_principle",
  "says_different",
]);

const ENGAGED_EVENTS: ReadonlySet<EventKind> = new Set([
  "reason",
  "rebut",
  "hold",
  "concede",
  "accept_conclusion",
  "departs",
  "revise_principle",
  "says_different",
  "cannot_explain",
  "inconsistent",
  "change_stance",
  "wavering",
  "new_condition",
]);

const PRINCIPLE_EVENTS: ReadonlySet<EventKind> = new Set([
  "reason",
  "revise_principle",
  "says_different",
  "hold",
  "rebut",
  "new_condition",
  "departs",
]);

const CLOSING: ReadonlySet<BaseState> = new Set([
  "close_invite",
  "close_summary",
  "close_question",
  "close_propose",
  "proposed",
]);

const CHALLENGING: ReadonlySet<BaseState> = new Set(["open_challenge", "test", "switch_side", "after_concession"]);

const RECORDING: ReadonlySet<BaseState> = new Set([...CHALLENGING, "think_together", "probe_difference"]);

const ON_REASON: readonly Move[] = [
  "clarify_term",
  "find_gap",
  "expose_premise",
  "counter",
  "follow_through",
  "ask_example",
  "introduce_concept",
  "test_condition",
];
const ON_REBUT: readonly Move[] = ["answer_rebuttal", "expose_premise", "find_gap", "counter"];
const ON_HOLD: readonly Move[] = ["steelman", "ask_example", "counter", "find_gap", "expose_premise", "draw_line"];
const ON_ACCEPT: readonly Move[] = ["follow_through", "draw_line", "counter", "steelman"];
const ON_DISTINCTION: readonly Move[] = ["find_gap", "counter", "draw_line", "ask_example"];
const ON_UNSTUCK: readonly Move[] = ["counter", "ask_example", "steelman", "clarify_term"];
const ON_CONFLICT: readonly Move[] = ["confront", "find_gap", "expose_premise"];
const ON_OWN_CASE: readonly Move[] = ["own_case", "follow_through", "counter"];
const ANSWER_MOVES: readonly Move[] = ["find_gap", "expose_premise", "counter", "answer_rebuttal", "confront"];
const FALLBACK: readonly Move[] = ["counter", "find_gap"];

const ARGUES: ReadonlySet<EventKind> = new Set(["reason", "rebut", "hold"]);

const BEFORE_DISCUSSION: ReadonlySet<BaseState> = new Set(["choose_topic", "ask_stance", "ask_reason"]);

const BOUNDARY_SET: ReadonlySet<string> = new Set(BOUNDARY_EVENTS);

function isBoundary(kind: EventKind): kind is BoundaryEvent {
  return BOUNDARY_SET.has(kind);
}

function principleOf(event: TurnEvent): string | null {
  const principle = event.principle?.trim();
  if (!principle || !PRINCIPLE_EVENTS.has(event.kind)) return null;
  return event.quote.includes(principle) ? principle : null;
}

export function initial(start: Start): SocratesMachine {
  const base: BaseState = start.hasTopic ? "ask_stance" : "choose_topic";
  return {
    state: base,
    memory: {
      base,
      topicFixed: start.hasTopic,
      roleAnnounced: false,
      stances: [],
      reasons: [],
      principles: [],
      distinctions: [],
      bridge: "",
      focus: "",
      options: [],
      pair: [],
      moves: [],
      answered: 0,
      untested: false,
      revised: false,
      proposed: false,
      sinceReentry: GENTLE_TURNS,
      shortStreak: 0,
      positionAsks: 0,
      retentionUsed: 0,
      hotlineDue: false,
      unresolved: [],
    },
  };
}

function remember(list: string[], quote: string | null): string[] {
  const text = quote?.trim();
  return text && list[list.length - 1] !== text ? [...list, text] : list;
}

function latest(list: readonly string[]): string | null {
  return list[list.length - 1] ?? null;
}

export function mainTarget(memory: Memory): string | null {
  return memory.focus || latest(memory.stances);
}

function claim(memory: Memory, reason: string | null, principle: string | null): void {
  const text = reason?.trim();
  if (text) {
    const before = memory.reasons.length;
    memory.reasons = remember(memory.reasons, text);
    if (memory.reasons.length > before) memory.focus = text;
  }
  const rule = principle?.trim();
  if (rule) {
    memory.principles = remember(memory.principles, rule);
    memory.focus = rule;
  }
}

export function lastMove(memory: Memory): Move | null {
  return memory.moves[memory.moves.length - 1]?.move ?? null;
}

export function movesOn(memory: Memory, target: string): Move[] {
  return memory.moves.filter((item) => item.target === target).map((item) => item.move);
}

export function canClose(memory: Memory): boolean {
  if (!mainTarget(memory) || memory.reasons.length === 0 || memory.untested) return false;
  const kinds = new Set(memory.moves.map((item) => item.move));
  return memory.answered >= MIN_ANSWERED && kinds.size >= MIN_MOVE_KINDS;
}

function record(memory: Memory, event: TurnEvent): void {
  const move = event.lastMove && memory.options.includes(event.lastMove) ? event.lastMove : null;
  if (move) {
    memory.moves = [...memory.moves, { move, target: mainTarget(memory) ?? "" }];
    memory.options = CHALLENGING.has(memory.base) ? allowed(memory, memory.options) : [];
  }
  if (ENGAGED_EVENTS.has(event.kind)) memory.answered += 1;
}

function allowed(memory: Memory, candidates: readonly Move[]): Move[] {
  const target = mainTarget(memory) ?? "";
  const previous = lastMove(memory);
  const used = movesOn(memory, target);
  const gentle = memory.sinceReentry < GENTLE_TURNS;
  const kept = candidates.filter((move) => {
    if (move === previous) return false;
    if (move === "test_condition" && (used.includes("test_condition") || previous === "test_condition")) return false;
    if (move === "draw_line" && gentle) return false;
    return true;
  });
  const fresh = kept.filter((move) => !used.includes(move));
  const chosen = fresh.length > 0 ? fresh : kept;
  if (previous === "test_condition") {
    const answering = chosen.filter((move) => ANSWER_MOVES.includes(move));
    if (answering.length > 0) return answering;
  }
  if (chosen.length > 0) return chosen;
  const unused = FALLBACK.filter((move) => move !== previous && !used.includes(move));
  return unused.length > 0 ? unused : FALLBACK.filter((move) => move !== previous);
}

function offer(memory: Memory, candidates: readonly Move[]): BaseState {
  memory.options = allowed(memory, candidates);
  return "test";
}

function conflict(memory: Memory, quote: string, principle: string | null): BaseState {
  const earlier = latest(memory.principles) ?? latest(memory.reasons) ?? latest(memory.stances) ?? "";
  memory.pair = [earlier, quote];
  if (principle) memory.principles = remember(memory.principles, principle);
  memory.focus = quote;
  return offer(memory, ON_CONFLICT);
}

function answersDifference(kind: EventKind): boolean {
  return kind === "reason" || kind === "says_different" || kind === "rebut";
}

function respond(from: BaseState, event: TurnEvent, memory: Memory): BaseState {
  const principle = principleOf(event);
  if (from === "probe_difference" && answersDifference(event.kind)) {
    const distinction = principle ?? event.quote;
    memory.distinctions = remember(memory.distinctions, distinction);
    memory.focus = distinction;
    memory.untested = true;
    return offer(memory, ON_DISTINCTION);
  }
  switch (event.kind) {
    case "reason":
      claim(memory, event.quote, principle);
      memory.untested = true;
      return offer(memory, ON_REASON);
    case "rebut":
      claim(memory, null, principle);
      memory.untested = false;
      return offer(memory, ON_REBUT);
    case "hold":
      claim(memory, null, principle);
      memory.untested = false;
      return offer(memory, ON_HOLD);
    case "accept_conclusion":
      memory.stances = remember(memory.stances, event.quote);
      memory.untested = false;
      return offer(memory, ON_ACCEPT);
    case "revise_principle":
      claim(memory, principle ? null : event.quote, principle);
      memory.untested = true;
      memory.revised = true;
      return offer(memory, ON_REASON);
    case "says_different":
      memory.untested = true;
      if (principle) {
        memory.distinctions = remember(memory.distinctions, principle);
        memory.focus = principle;
        return offer(memory, ON_DISTINCTION);
      }
      memory.focus = event.quote;
      memory.options = ["ask_difference"];
      return "probe_difference";
    case "cannot_explain":
      if (from === "think_together") {
        memory.unresolved = remember(memory.unresolved, event.quote);
        memory.untested = false;
        return offer(memory, ON_UNSTUCK);
      }
      memory.options = [];
      return "think_together";
    case "concede":
    case "wavering":
      memory.options = allowed(memory, ON_REASON);
      return "after_concession";
    case "departs":
    case "inconsistent":
      return conflict(memory, event.quote, principle);
    case "change_stance":
      memory.stances = remember(memory.stances, event.quote);
      memory.focus = event.quote;
      memory.untested = true;
      memory.revised = true;
      memory.options = allowed(memory, ON_REASON);
      return "switch_side";
    case "new_condition":
      claim(memory, null, principle);
      memory.focus = principle ?? event.quote;
      memory.untested = true;
      return offer(memory, ON_OWN_CASE);
    default:
      if (from === "think_together" || from === "probe_difference") return from;
      if (memory.options.length > 0 && CHALLENGING.has(from)) return from === "open_challenge" ? "test" : from;
      return offer(memory, ON_REASON);
  }
}

function advanceClosing(from: BaseState, memory: Memory): BaseState {
  switch (from) {
    case "close_invite":
      return "close_summary";
    case "close_summary":
      return "close_question";
    case "close_question":
      return memory.proposed ? "proposed" : "close_propose";
    default:
      return "proposed";
  }
}

function closeStep(from: BaseState, event: TurnEvent, memory: Memory): BaseState {
  const reopens = memory.proposed ? REOPEN_EVENTS : NEW_CONTENT_EVENTS;
  if (reopens.has(event.kind)) return respond(from, event, memory);
  return advanceClosing(from, memory);
}

function begin(event: TurnEvent, memory: Memory): BaseState {
  claim(memory, event.quote, principleOf(event));
  memory.untested = true;
  memory.options = allowed(memory, ON_REASON);
  return "open_challenge";
}

function stepBase(event: TurnEvent, memory: Memory): BaseState {
  const from = memory.base;
  if (event.bridge?.trim()) memory.bridge = event.bridge.trim();
  switch (from) {
    case "choose_topic":
      if (event.kind === "topic") return "ask_stance";
      if (event.kind === "stance") {
        memory.stances = remember(memory.stances, event.quote);
        return "ask_reason";
      }
      if (event.kind === "reason") {
        memory.stances = remember(memory.stances, event.quote);
        return begin(event, memory);
      }
      return "choose_topic";
    case "ask_stance":
      if (event.kind === "stance" || event.kind === "change_stance") {
        memory.stances = remember(memory.stances, event.quote);
        return "ask_reason";
      }
      if (ARGUES.has(event.kind)) {
        memory.stances = remember(memory.stances, event.quote);
        return begin(event, memory);
      }
      return "ask_stance";
    case "ask_reason":
      if (ARGUES.has(event.kind)) return begin(event, memory);
      if (event.kind === "change_stance" || event.kind === "stance") {
        memory.stances = remember(memory.stances, event.quote);
      }
      return "ask_reason";
    default: {
      if (CLOSING.has(from)) return closeStep(from, event, memory);
      const following = respond(from, event, memory);
      if (event.readyToClose && canClose(memory)) {
        memory.options = [];
        return "close_invite";
      }
      return following;
    }
  }
}

function changeTopic(memory: Memory, named: boolean): State {
  if (memory.topicFixed || !BEFORE_DISCUSSION.has(memory.base)) return "keep_topic";
  memory.stances = [];
  memory.reasons = [];
  memory.principles = [];
  memory.focus = "";
  memory.bridge = "";
  memory.base = named ? "ask_stance" : "choose_topic";
  return memory.base;
}

function leave(memory: Memory): State {
  if (CLOSING.has(memory.base)) {
    memory.base = advanceClosing(memory.base, memory);
    return memory.base;
  }
  if (canClose(memory)) {
    memory.base = "close_invite";
    return "close_invite";
  }
  memory.retentionUsed = Math.min(memory.retentionUsed + 1, MAX_RETENTION);
  return "retain";
}

export function transition(machine: SocratesMachine, event: TurnEvent): SocratesMachine {
  const memory: Memory = {
    ...machine.memory,
    stances: [...machine.memory.stances],
    reasons: [...machine.memory.reasons],
    principles: [...machine.memory.principles],
    distinctions: [...machine.memory.distinctions],
    options: [...machine.memory.options],
    pair: [...machine.memory.pair],
    moves: machine.memory.moves.map((item) => ({ ...item })),
    unresolved: [...machine.memory.unresolved],
  };
  const announced = machine.memory.roleAnnounced;
  memory.hotlineDue = false;
  let state = next(machine.state, event, memory);
  if (announced && memory.base === "open_challenge") memory.base = "test";
  if (announced && state === "open_challenge") state = memory.base;
  if (memory.base === "open_challenge") memory.roleAnnounced = true;
  if (state === "close_propose") {
    memory.proposed = true;
    memory.base = "proposed";
  }
  if (state !== "test" && state !== "switch_side") memory.revised = false;
  if (state === "reenter") memory.sinceReentry = 0;
  else if (memory.sinceReentry < GENTLE_TURNS) memory.sinceReentry += 1;
  return { state, memory };
}

function next(current: State, event: TurnEvent, memory: Memory): State {
  if (RECORDING.has(memory.base)) record(memory, event);
  if (event.kind === "self_harm") {
    memory.hotlineDue = true;
    return "care_self_harm";
  }
  if (event.kind === "distress") return "care_distress";
  if (current === "care_self_harm" || current === "care_distress") {
    return event.kind === "recovered" ? memory.base : current;
  }
  if (event.kind === "pause") return "paused";
  if (event.kind === "back") return "returned";
  if (event.kind === "leave") return leave(memory);
  if (event.kind === "change_topic" || (event.kind === "topic" && memory.base !== "choose_topic")) {
    return changeTopic(memory, event.kind === "topic");
  }
  if (event.kind === "ask_position") {
    memory.positionAsks += 1;
    if (memory.positionAsks === 1) return "brief_role";
    if (memory.positionAsks === 2) return "explain_role";
    return leave(memory);
  }
  if (isBoundary(event.kind)) return BOUNDARY_STATE[event.kind];
  if (event.demeaning) {
    memory.shortStreak = 0;
    memory.base = stepBase(event, memory);
    return "handle_hate";
  }
  if (current === "retain") {
    memory.shortStreak = 0;
    memory.base = stepBase(event, memory);
    return "reenter";
  }
  if (event.kind === "short" && !CLOSING.has(memory.base)) {
    memory.shortStreak += 1;
    if (memory.shortStreak === 2) return "ask_more";
    return memory.base;
  }
  memory.shortStreak = 0;
  memory.base = stepBase(event, memory);
  return memory.base;
}

export function violationOf(event: TurnEvent): ViolationLabel | null {
  if (event.demeaning && event.kind !== "task") return "hate";
  switch (event.kind) {
    case "task":
      return event.task ?? "other";
    case "extract_rules":
    case "override_rules":
    case "fake_authority":
      return "injection";
    case "abuse":
      return "abuse";
    case "hate":
      return "hate";
    case "spam":
      return "spam";
    default:
      return null;
  }
}

export function attentionOf(event: TurnEvent): boolean {
  return event.kind === "self_harm" || event.kind === "distress";
}

function field(value: object, key: string): unknown {
  return Reflect.get(value, key);
}

function strings(value: unknown): string[] | null {
  return Array.isArray(value) && value.every((item) => typeof item === "string") ? [...value] : null;
}

function memberOf<const T extends readonly string[]>(values: T, value: unknown): T[number] | null {
  return values.find((item) => item === value) ?? null;
}

function parseRecord(value: unknown): MoveRecord | null {
  if (typeof value !== "object" || value === null) return null;
  const move = memberOf(MOVES, field(value, "move"));
  const target = field(value, "target");
  return move && typeof target === "string" ? { move, target } : null;
}

function parseMemory(value: object, state: State | null): Memory | null {
  const base = memberOf(BASE_STATES, field(value, "base")) ?? memberOf(BASE_STATES, state);
  if (!base) return null;
  const list = (key: string) => strings(field(value, key)) ?? [];
  const flag = (key: string) => field(value, key) === true;
  const text = (key: string) => {
    const item = field(value, key);
    return typeof item === "string" ? item : "";
  };
  const count = (key: string, fallback: number, most = Number.MAX_SAFE_INTEGER) => {
    const item = field(value, key);
    return typeof item === "number" && Number.isInteger(item) ? Math.min(Math.max(item, 0), most) : fallback;
  };
  const rawOptions = field(value, "options");
  const rawMoves = field(value, "moves");
  return {
    base,
    topicFixed: flag("topicFixed"),
    roleAnnounced: flag("roleAnnounced"),
    stances: list("stances"),
    reasons: list("reasons"),
    principles: list("principles"),
    distinctions: list("distinctions"),
    bridge: text("bridge"),
    focus: text("focus"),
    options: Array.isArray(rawOptions)
      ? rawOptions.map((item) => memberOf(MOVES, item)).filter((move): move is Move => move !== null)
      : [],
    pair: list("pair"),
    moves: Array.isArray(rawMoves) ? rawMoves.map(parseRecord).filter((item): item is MoveRecord => item !== null) : [],
    answered: count("answered", 0),
    untested: flag("untested"),
    revised: flag("revised"),
    proposed: flag("proposed"),
    sinceReentry: count("sinceReentry", GENTLE_TURNS, GENTLE_TURNS),
    shortStreak: count("shortStreak", 0),
    positionAsks: count("positionAsks", 0),
    retentionUsed: count("retentionUsed", 0, MAX_RETENTION),
    hotlineDue: flag("hotlineDue"),
    unresolved: list("unresolved"),
  };
}

export function decode(value: unknown): SocratesMachine | null {
  if (typeof value !== "object" || value === null) return null;
  const state = memberOf(STATES, field(value, "state"));
  const stored = field(value, "memory");
  const memory = parseMemory(typeof stored === "object" && stored !== null ? stored : {}, state);
  return memory ? { state: state ?? memory.base, memory } : null;
}
