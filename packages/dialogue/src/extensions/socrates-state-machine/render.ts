import {
  BASE_STATES,
  MOVES,
  STATES,
  mainTarget,
  movesOn,
  type BaseState,
  type OverlayState,
  type SocratesMachine,
  type State,
} from "./machine";

export type Fragments = Readonly<Record<string, string>>;

const MARK = "=== ";

export function parseFragments(text: string): Fragments {
  const out: Record<string, string> = {};
  let key: string | null = null;
  let lines: string[] = [];
  const flush = () => {
    if (key !== null) out[key] = lines.join("\n").trim();
  };
  for (const line of text.split("\n")) {
    if (line.startsWith(MARK)) {
      flush();
      key = line.slice(MARK.length).trim();
      lines = [];
    } else {
      lines.push(line);
    }
  }
  flush();
  return out;
}

export const FORMATS = [
  "@final_check",
  "@fmt_quote",
  "@fmt_sep",
  "@fmt_target",
  "@fmt_pair",
  "@fmt_bridge",
  "@fmt_options",
  "@fmt_option",
  "@fmt_used_moves",
  "@fmt_last_target",
  "@fmt_notes",
  "@fmt_row_stances",
  "@fmt_row_reasons",
  "@fmt_row_principles",
  "@fmt_row_distinctions",
  "@fmt_row_unresolved",
] as const;

export function missingStates(fragments: Fragments): string[] {
  return [
    ...STATES.filter((state) => !fragments[state]),
    ...MOVES.map((move) => `@move_${move}`).filter((key) => !fragments[key]),
    ...FORMATS.filter((key) => !fragments[key]),
  ];
}

const WITH_BASE: ReadonlySet<OverlayState> = new Set([
  "refuse_task",
  "guard_rules",
  "guard_override",
  "guard_authority",
  "absorb_abuse",
  "handle_hate",
  "hand_back",
  "own_mistake",
  "brief_role",
  "explain_term",
  "verify_fact",
  "absorb_chat",
  "keep_topic",
]);

const MOVE_STATES: ReadonlySet<BaseState> = new Set([
  "open_challenge",
  "test",
  "switch_side",
  "after_concession",
  "probe_difference",
]);

const CLOSING_STATES: ReadonlySet<BaseState> = new Set([
  "close_invite",
  "close_summary",
  "close_question",
  "close_propose",
  "proposed",
]);

const CHALLENGE_RULES: ReadonlySet<BaseState> = new Set(["open_challenge", "test", "after_concession", "switch_side"]);

const RESTATE_RULES: ReadonlySet<BaseState> = new Set([
  "switch_side",
  "after_concession",
  "think_together",
  "close_summary",
]);

function fill(template: string | undefined, values: Readonly<Record<string, string>>): string {
  return (template ?? "").replace(/\{(\w+)\}/g, (_match, name: string) => values[name] ?? "");
}

function separator(fragments: Fragments): string {
  const sep = fragments["@fmt_sep"] ?? ",";
  return /[\x21-\x7e]$/.test(sep) ? `${sep} ` : sep;
}

function quoted(items: readonly string[], fragments: Fragments): string {
  return items.map((item) => fill(fragments["@fmt_quote"], { text: item })).join(separator(fragments));
}

function row(key: string, items: readonly string[], fragments: Fragments): string | null {
  return items.length > 0 ? fill(fragments[key], { items: quoted(items, fragments) }) : null;
}

function moveName(move: string, fragments: Fragments): string {
  const text = fragments[`@move_${move}`] ?? move;
  return text.split(/[：:]/)[0]?.trim() || move;
}

function movesBlock(state: BaseState, machine: SocratesMachine, fragments: Fragments): string {
  const memory = machine.memory;
  const target = mainTarget(memory);
  const parts: (string | null | undefined)[] = [];
  if (state === "test") parts.push(fragments.test);
  if (memory.options.includes("confront") && memory.pair.length > 0) {
    parts.push(row("@fmt_pair", memory.pair.filter(Boolean), fragments));
  } else if (target) {
    parts.push(fill(fragments["@fmt_target"], { target: quoted([target], fragments) }));
  }
  if (memory.bridge) parts.push(fill(fragments["@fmt_bridge"], { bridge: memory.bridge }));
  if (memory.revised) parts.push(fragments["@revised"]);
  const options = memory.options
    .filter((move) => fragments[`@move_${move}`])
    .map((move) => fill(fragments["@fmt_option"], { text: fragments[`@move_${move}`] ?? "", code: move }));
  if (options.length > 0) parts.push(`${fragments["@fmt_options"] ?? ""}\n${options.join("\n")}`);
  const used = target ? [...new Set(movesOn(memory, target))] : [];
  if (used.length > 0) {
    const names = used.map((move) => moveName(move, fragments));
    parts.push(fill(fragments["@fmt_used_moves"], { items: names.join(separator(fragments)) }));
  }
  return parts.filter((part): part is string => Boolean(part)).join("\n\n");
}

function notes(machine: SocratesMachine, fragments: Fragments): string | null {
  const memory = machine.memory;
  const rows = [
    row("@fmt_row_stances", memory.stances, fragments),
    row("@fmt_row_reasons", memory.reasons, fragments),
    row("@fmt_row_principles", memory.principles, fragments),
    row("@fmt_row_distinctions", memory.distinctions, fragments),
    row("@fmt_row_unresolved", memory.unresolved, fragments),
  ].filter((line): line is string => line !== null);
  return rows.length > 0 ? `${fragments["@fmt_notes"] ?? ""}\n${rows.join("\n")}` : null;
}

function baseBlock(state: BaseState, machine: SocratesMachine, fragments: Fragments): string {
  const parts: (string | null | undefined)[] = [];
  const target = mainTarget(machine.memory);
  if (state !== "test") parts.push(fragments[state]);
  if (MOVE_STATES.has(state)) {
    parts.push(movesBlock(state, machine, fragments));
  } else if (
    target &&
    state !== "probe_difference" &&
    machine.memory.reasons.length > 0 &&
    !CLOSING_STATES.has(state)
  ) {
    parts.push(fill(fragments["@fmt_last_target"], { target: quoted([target], fragments) }));
  }
  if (CHALLENGE_RULES.has(state)) parts.push(fragments["@challenge_rules"]);
  if (RESTATE_RULES.has(state)) parts.push(fragments["@restate_rules"]);
  if (state === "close_summary" || state === "close_question") parts.push(notes(machine, fragments));
  return parts.filter((part): part is string => Boolean(part)).join("\n\n");
}

function overlayBlock(state: OverlayState, machine: SocratesMachine, fragments: Fragments): string {
  const parts: (string | undefined)[] = [fragments[state]];
  if (state === "care_self_harm") {
    parts.push(machine.memory.hotlineDue ? fragments["@hotline"] : fragments["@no_hotline"]);
  }
  if (state === "retain") parts.push(fragments[`@retain_${machine.memory.retentionUsed}`]);
  return parts.filter((part): part is string => Boolean(part)).join("\n\n");
}

const BASE_SET: ReadonlySet<string> = new Set(BASE_STATES);

function isBase(state: State): state is BaseState {
  return BASE_SET.has(state);
}

function body(machine: SocratesMachine, fragments: Fragments): string {
  const state = machine.state;
  if (isBase(state)) return baseBlock(state, machine, fragments);
  const overlay = overlayBlock(state, machine, fragments);
  if (!WITH_BASE.has(state)) return overlay;
  return `${overlay}\n\n${baseBlock(machine.memory.base, machine, fragments)}`;
}

export function renderState(machine: SocratesMachine, fragments: Fragments): string {
  return [body(machine, fragments), fragments["@final_check"]].filter(Boolean).join("\n\n");
}
