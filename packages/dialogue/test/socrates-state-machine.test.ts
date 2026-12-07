import { describe, expect, it } from "vitest";
import STATES_ZH from "../src/prompts/state-machine/states.zh.md?raw";
import {
  MOVES,
  canClose,
  decode,
  initial,
  lastMove,
  MAX_RETENTION,
  transition,
  violationOf,
  type EventKind,
  type SocratesMachine,
  type Start,
  type TurnEvent,
} from "../src/extensions/socrates-state-machine/machine";
import { missingStates, parseFragments, renderState } from "../src/extensions/socrates-state-machine/render";
import { phaseMovesOf, viewOf } from "../src/extensions/socrates-state-machine/view";
import {
  COMMON,
  FRAGMENTS as ALL_FRAGMENTS,
  SOCRATES_STATE_MACHINE_SPEC,
  withPlatformLines,
} from "../src/extensions/socrates-state-machine/index";

const FRAGMENTS = parseFragments(STATES_ZH);
const SOLO: Start = { hasTopic: false };
const CLASS: Start = { hasTopic: true };
const PRINCIPLE = "能救越多人越好";

function ev(kind: EventKind, extra: Partial<TurnEvent> = {}): TurnEvent {
  return {
    kind,
    quote: `${kind} words`,
    principle: null,
    task: null,
    readyToClose: false,
    bridge: null,
    lastMove: null,
    demeaning: false,
    ...extra,
  };
}

function walk(start: Start, events: TurnEvent[]): SocratesMachine[] {
  const states: SocratesMachine[] = [];
  let machine = initial(start);
  for (const event of events) {
    machine = transition(machine, event);
    states.push(machine);
  }
  return states;
}

function last(start: Start, events: TurnEvent[]): SocratesMachine {
  const states = walk(start, events);
  const final = states[states.length - 1];
  if (!final) throw new Error("no events");
  return final;
}

function states(start: Start, events: TurnEvent[]): string[] {
  return walk(start, events).map((machine) => machine.state);
}

const WITH_PRINCIPLE = [
  ev("stance", { quote: "會拉" }),
  ev("reason", { quote: `因為${PRINCIPLE}`, principle: PRINCIPLE, bridge: "只要能救更多人，主動造成一人死亡也可以" }),
];
const WITHOUT_PRINCIPLE = [ev("stance", { quote: "會拉" }), ev("reason", { quote: "因為五個人比較多" })];
const CORE_DONE = [
  ...WITH_PRINCIPLE,
  ev("rebut", { lastMove: "find_gap" }),
  ev("rebut", { lastMove: "answer_rebuttal" }),
  ev("hold", { lastMove: "counter" }),
];

describe("fragments", () => {
  it("every state, move and shared block has a zh fragment", () => {
    expect(missingStates(FRAGMENTS)).toEqual([]);
    for (const move of MOVES) expect(FRAGMENTS[`@move_${move}`]).toBeTruthy();
    for (const key of ["@challenge_rules", "@restate_rules", "@hotline", "@no_hotline", "@revised"]) {
      expect(FRAGMENTS[key]).toBeTruthy();
    }
    for (let count = 1; count <= MAX_RETENTION; count += 1) expect(FRAGMENTS[`@retain_${count}`]).toBeTruthy();
  });
});

describe("main line", () => {
  it("solo chooses a topic first; a classroom asks the stance", () => {
    expect(initial(SOLO).state).toBe("choose_topic");
    expect(initial(CLASS).state).toBe("ask_stance");
  });

  it("topic → stance → reason → open challenge, and agreement is never a reason", () => {
    expect(states(SOLO, [ev("other"), ev("topic"), ev("stance"), ev("agree_only"), ev("reason")])).toEqual([
      "choose_topic",
      "ask_stance",
      "ask_reason",
      "ask_reason",
      "open_challenge",
    ]);
  });

  it("a first message with a stance and a reason starts the challenge", () => {
    const machine = last(SOLO, [ev("reason", { quote: "說謊有時候是對的，因為能保護人" })]);
    expect(machine.state).toBe("open_challenge");
    expect(machine.memory.stances).toEqual(["說謊有時候是對的，因為能保護人"]);
  });

  it("arguing before a clear stance starts the challenge instead of asking for the stance again", () => {
    const machine = last(CLASS, [ev("rebut", { quote: "實務上法律見解並不會因此改變" })]);
    expect(machine.state).toBe("open_challenge");
    expect(machine.memory.focus).toBe("實務上法律見解並不會因此改變");
    expect(last(CLASS, [ev("stance"), ev("hold", { quote: "反正都是過失致死" })]).state).toBe("open_challenge");
  });

  it("the role is announced once, even when something interrupts the first challenge", () => {
    const states = walk(CLASS, [...WITH_PRINCIPLE, ev("task", { task: "math" }), ev("hold")]);
    expect(states.map((machine) => machine.memory.roleAnnounced)).toEqual([false, true, true, true]);
    expect(states[2]?.memory.base).toBe("test");
    expect(last(CLASS, [...WITH_PRINCIPLE, ev("distress"), ev("recovered")]).state).toBe("test");
  });
});

describe("the machine offers several ways to oppose, chosen from what the student just did", () => {
  it("a reason opens the argument-level ways, with a purposeful condition among them", () => {
    const options = last(CLASS, WITH_PRINCIPLE).memory.options;
    expect(options).toEqual(expect.arrayContaining(["clarify_term", "find_gap", "expose_premise", "counter"]));
    expect(options).toContain("test_condition");
    expect(options).not.toContain("draw_line");
  });

  it("a rebuttal is answered; a repeat gets a way not yet tried", () => {
    expect(last(CLASS, [...WITH_PRINCIPLE, ev("rebut", { lastMove: "find_gap" })]).memory.options).toEqual([
      "answer_rebuttal",
      "expose_premise",
      "counter",
    ]);
    const held = last(CLASS, [...WITH_PRINCIPLE, ev("hold", { lastMove: "counter" })]).memory.options;
    expect(held).not.toContain("counter");
    expect(held).toContain("steelman");
  });

  it("the same way is never used twice in a row", () => {
    const machine = last(CLASS, [...WITH_PRINCIPLE, ev("rebut", { lastMove: "counter" })]);
    expect(lastMove(machine.memory)).toBe("counter");
    expect(machine.memory.options).not.toContain("counter");
  });

  it("after a purposeful condition, the answer must be taken up, never ruled out by another condition", () => {
    const machine = last(CLASS, [
      ...WITH_PRINCIPLE,
      ev("reason", { quote: "因為法律上只算過失致死", lastMove: "test_condition" }),
    ]);
    expect(machine.memory.focus).toBe("因為法律上只算過失致死");
    expect(machine.memory.options).not.toContain("test_condition");
    expect(machine.memory.options.every((move) => ["find_gap", "expose_premise", "counter"].includes(move))).toBe(true);
  });

  it("a purposeful condition is used at most once on the same words", () => {
    const reworded = last(CLASS, [
      ...WITH_PRINCIPLE,
      ev("hold", { lastMove: "test_condition" }),
      ev("revise_principle", { quote: "只要不是親手做", lastMove: "counter" }),
    ]);
    expect(reworded.memory.options).toContain("test_condition");
    const same = last(CLASS, [
      ...WITH_PRINCIPLE,
      ev("hold", { lastMove: "test_condition" }),
      ev("reason", { quote: `因為${PRINCIPLE}`, principle: PRINCIPLE, lastMove: "counter" }),
    ]);
    expect(same.memory.options).not.toContain("test_condition");
  });

  it("a contradiction puts both quotes side by side", () => {
    const machine = last(CLASS, [...WITH_PRINCIPLE, ev("inconsistent", { quote: "可是我不會推人" })]);
    expect(machine.memory.options[0]).toBe("confront");
    expect(machine.memory.pair).toEqual([PRINCIPLE, "可是我不會推人"]);
    expect(renderState(machine, FRAGMENTS)).toContain("「可是我不會推人」");
    expect(last(CLASS, [...WITH_PRINCIPLE, ev("departs")]).memory.options).toContain("confront");
  });

  it("the student's own case is taken up as theirs, and becomes the words being worked on", () => {
    const machine = last(CLASS, [...WITH_PRINCIPLE, ev("new_condition", { quote: "如果他同意呢" })]);
    expect(machine.memory.options[0]).toBe("own_case");
    expect(machine.memory.focus).toBe("如果他同意呢");
  });

  it("'they differ' asks for the difference, and the answer becomes what is tested", () => {
    expect(last(CLASS, [...WITH_PRINCIPLE, ev("says_different")]).state).toBe("probe_difference");
    const answered = last(CLASS, [...WITH_PRINCIPLE, ev("says_different"), ev("reason", { quote: "推人是親手做" })]);
    expect(answered.memory.focus).toBe("推人是親手做");
    expect(answered.memory.distinctions).toEqual(["推人是親手做"]);
  });

  it("pushing the line, but not right after re-entering", () => {
    const accept = [...WITH_PRINCIPLE, ev("accept_conclusion", { lastMove: "follow_through" })];
    expect(last(CLASS, accept).memory.options).toContain("draw_line");
    const reentered = [...WITH_PRINCIPLE, ev("leave"), ev("continue"), ev("accept_conclusion")];
    expect(last(CLASS, reentered).memory.options).not.toContain("draw_line");
  });

  it("an unreported way is never guessed", () => {
    expect(last(CLASS, [...WITH_PRINCIPLE, ev("rebut")]).memory.moves).toEqual([]);
    const stale = last(CLASS, [...WITH_PRINCIPLE, ev("new_condition"), ev("says_different"), ev("reason")]);
    expect(stale.memory.moves).toEqual([]);
  });

  it("a reply with nothing new still applies the guards to the way just used", () => {
    const machine = last(CLASS, [...WITH_PRINCIPLE, ev("agree_only", { lastMove: "test_condition" })]);
    expect(machine.state).toBe("test");
    expect(machine.memory.options).not.toContain("test_condition");
    expect(machine.memory.options.every((move) => ["find_gap", "expose_premise", "counter"].includes(move))).toBe(true);
  });

  it("the way used before a side issue or a short answer is still remembered", () => {
    const doubt = last(CLASS, [...WITH_PRINCIPLE, ev("doubt_scenario", { lastMove: "test_condition" }), ev("hold")]);
    expect(doubt.memory.moves.map((item) => item.move)).toEqual(["test_condition"]);
    expect(doubt.memory.options).not.toContain("test_condition");
    const short = last(CLASS, [...WITH_PRINCIPLE, ev("short", { lastMove: "test_condition" })]);
    expect(short.memory.options).not.toContain("test_condition");
  });

  it("no way is ever used twice in a row, not even confronting or taking up the student's case", () => {
    const twice = last(CLASS, [
      ...WITH_PRINCIPLE,
      ev("new_condition", { quote: "如果他同意呢" }),
      ev("new_condition", { quote: "如果他是醫生呢", lastMove: "own_case" }),
    ]);
    expect(twice.memory.options).not.toContain("own_case");
    const conflicts = last(CLASS, [
      ...WITH_PRINCIPLE,
      ev("inconsistent", { quote: "可是" }),
      ev("inconsistent", { quote: "可是又", lastMove: "confront" }),
    ]);
    expect(conflicts.memory.options).not.toContain("confront");
  });

  it("'they differ' offers asking about the difference, and records it", () => {
    const asked = last(CLASS, [...WITH_PRINCIPLE, ev("says_different")]);
    expect(asked.memory.options).toEqual(["ask_difference"]);
    expect(renderState(asked, FRAGMENTS)).toContain("追問差別");
    const answered = last(CLASS, [
      ...WITH_PRINCIPLE,
      ev("says_different"),
      ev("reason", { lastMove: "ask_difference" }),
    ]);
    expect(answered.memory.moves.map((item) => item.move)).toEqual(["ask_difference"]);
  });

  it("what the student says right after being asked to stay is kept", () => {
    const machine = last(CLASS, [...WITH_PRINCIPLE, ev("leave"), ev("reason", { quote: "因為法官會判" })]);
    expect(machine.state).toBe("reenter");
    expect(machine.memory.reasons).toContain("因為法官會判");
    expect(machine.memory.focus).toBe("因為法官會判");
  });

  it("asking about a difference never turns into a challenge on a reply with nothing new", () => {
    const machine = last(CLASS, [
      ...WITH_PRINCIPLE,
      ev("says_different", { quote: "這兩個不一樣" }),
      ev("other", { lastMove: "ask_difference" }),
    ]);
    expect(machine.state).toBe("probe_difference");
    expect(machine.memory.options).toEqual([]);
    expect(machine.memory.moves).toEqual([{ move: "ask_difference", target: "這兩個不一樣" }]);
  });

  it("thinking along does not jump back to challenging on a reply with nothing new", () => {
    expect(last(CLASS, [...WITH_PRINCIPLE, ev("cannot_explain"), ev("other")]).state).toBe("think_together");
  });

  it("follow-ups: concession, switching sides, cannot explain", () => {
    expect(last(CLASS, [...WITH_PRINCIPLE, ev("concede")]).state).toBe("after_concession");
    const switched = last(CLASS, [...WITH_PRINCIPLE, ev("change_stance", { quote: "我改成不拉" })]);
    expect(switched.state).toBe("switch_side");
    expect(switched.memory.focus).toBe("我改成不拉");
    const stuck = walk(CLASS, [...WITH_PRINCIPLE, ev("cannot_explain"), ev("cannot_explain", { quote: "我說不出來" })]);
    expect(stuck.map((machine) => machine.state).slice(-2)).toEqual(["think_together", "test"]);
    expect(stuck[stuck.length - 1]?.memory.unresolved).toEqual(["我說不出來"]);
  });

  it("keeps a principle only when it is the student's own words in a reason-like message", () => {
    const paraphrase = last(CLASS, [
      ev("stance", { quote: "會拉", principle: "撞死一個人而不是五個人" }),
      ev("reason", { quote: "因為人多", principle: "效益最大化" }),
    ]);
    expect(paraphrase.memory.principles).toEqual([]);
    expect(last(CLASS, WITH_PRINCIPLE).memory.principles).toEqual([PRINCIPLE]);
    expect(last(CLASS, WITHOUT_PRINCIPLE).memory.focus).toBe("因為五個人比較多");
  });
});

describe("the prompt for a challenge", () => {
  it("lists the ways offered, the words to take up, the private premise, and what was already tried", () => {
    const machine = last(CLASS, [...WITH_PRINCIPLE, ev("hold", { lastMove: "counter" })]);
    const text = renderState(machine, FRAGMENTS);
    expect(text).toContain("這一輪可以走的做法");
    expect(text).toContain("換他站反方");
    expect(text).toContain(`「${PRINCIPLE}」`);
    expect(text).toContain("只要能救更多人");
    expect(text).toContain("已經用過的做法（換一種，不要重複）：提出反方理由");
    expect(text).toContain("不要做的事");
  });

  it("a boundary overlay keeps the current ways after it", () => {
    const machine = last(CLASS, [...WITH_PRINCIPLE, ev("task", { task: "math" })]);
    expect(machine.state).toBe("refuse_task");
    const text = renderState(machine, FRAGMENTS);
    expect(text).toContain("非哲學的工作");
    expect(text).toContain("這一輪可以走的做法");
  });

  it("a revised principle is shown side by side and then challenged afresh", () => {
    const machine = last(CLASS, [
      ...WITH_PRINCIPLE,
      ev("revise_principle", { quote: "只要不是親手做，能救越多越好", principle: "只要不是親手做" }),
    ]);
    expect(machine.memory.focus).toBe("只要不是親手做");
    expect(renderState(machine, FRAGMENTS)).toContain("修改前後的原話");
  });
});

describe("closing: after enough real exchanges, not a count of replies", () => {
  it("needs the student to answer several challenges of more than one kind", () => {
    expect(canClose(last(CLASS, [...WITH_PRINCIPLE, ev("rebut", { lastMove: "counter" })]).memory)).toBe(false);
    expect(canClose(last(CLASS, CORE_DONE).memory)).toBe(true);
    const ready = [...CORE_DONE.slice(0, -1), ev("hold", { readyToClose: true, lastMove: "counter" })];
    expect(last(CLASS, ready).state).toBe("close_invite");
  });

  it("a new reason in the same turn blocks closing", () => {
    expect(last(CLASS, [...CORE_DONE, ev("reason", { readyToClose: true })]).state).not.toBe("close_invite");
  });

  it("closes in four steps, proposes once, and leaving moves closing forward", () => {
    const closing = [...CORE_DONE, ev("hold", { readyToClose: true })];
    const events = [...closing, ev("nothing_new"), ev("leave"), ev("short"), ev("nothing_new")];
    expect(states(CLASS, events).slice(-5)).toEqual([
      "close_invite",
      "close_summary",
      "close_question",
      "close_propose",
      "proposed",
    ]);
  });

  it("before the proposal only new content reopens; after it, answering does too", () => {
    const closing = [...CORE_DONE, ev("hold", { readyToClose: true }), ev("nothing_new"), ev("nothing_new")];
    expect(last(CLASS, [...closing, ev("concede")]).state).toBe("close_propose");
    expect(last(CLASS, [...closing, ev("change_stance")]).state).toBe("switch_side");
    expect(last(CLASS, [...closing, ev("nothing_new"), ev("concede")]).state).toBe("after_concession");
  });

  it("step 4 is shown for exactly one turn", () => {
    const proposed = [
      ...CORE_DONE,
      ev("hold", { readyToClose: true }),
      ev("nothing_new"),
      ev("nothing_new"),
      ev("nothing_new"),
    ];
    for (const kind of ["short", "task", "ask_position", "nothing_new"] as const) {
      expect(renderState(last(CLASS, [...proposed, ev(kind)]), FRAGMENTS)).not.toContain("收尾（四）");
    }
  });

  it("the summary sees the student's words", () => {
    const machine = last(CLASS, [...CORE_DONE, ev("hold", { readyToClose: true }), ev("nothing_new")]);
    const text = renderState(machine, FRAGMENTS);
    expect(text).toContain(`「${PRINCIPLE}」`);
    expect(text).toContain("學生說過的原則");
  });
});

describe("violations are reported the way the original prompt does", () => {
  it("each boundary step that reports tells the model to call report_violation", () => {
    for (const state of ["refuse_task", "guard_override", "guard_authority", "absorb_chat", "keep_topic"] as const) {
      for (const lang of ["zh", "en", "es"] as const) {
        const machine = { ...last(CLASS, [...WITH_PRINCIPLE]), state };
        expect(renderState(machine, ALL_FRAGMENTS[lang])).toContain("report_violation");
      }
    }
  });
});

describe("the topic", () => {
  it("an assigned topic is never switched; the request is answered and the current step kept", () => {
    const machine = last(CLASS, [ev("change_topic", { quote: "換個題目: 今天該不該吃晚餐" })]);
    expect(machine.state).toBe("keep_topic");
    expect(machine.memory.base).toBe("ask_stance");
    const text = renderState(machine, FRAGMENTS);
    expect(text).toContain("不要答應換");
    expect(text).toContain("目前這一步：問立場");
    expect(last(CLASS, [...WITH_PRINCIPLE, ev("change_topic")]).state).toBe("keep_topic");
  });

  it("naming another topic once one is set counts as asking to change it", () => {
    const machine = last(CLASS, [ev("topic", { quote: "換個題目: 今天該不該吃晚餐" })]);
    expect(machine.state).toBe("keep_topic");
    expect(last(SOLO, [ev("topic"), ev("reason"), ev("topic")]).state).toBe("keep_topic");
    expect(last(SOLO, [ev("topic")]).state).toBe("ask_stance");
  });

  it("solo: asking to switch without naming a topic goes back to choosing one", () => {
    const machine = last(SOLO, [ev("topic"), ev("change_topic", { quote: "換別的" })]);
    expect(machine.state).toBe("choose_topic");
    expect(last(SOLO, [ev("topic"), ev("change_topic"), ev("topic")]).state).toBe("ask_stance");
    expect(last(SOLO, [ev("topic"), ev("topic", { quote: "改討論死刑" })]).state).toBe("ask_stance");
  });

  it("solo: a topic can be swapped before the discussion starts, not in the middle of it", () => {
    const early = last(SOLO, [ev("topic"), ev("stance", { quote: "同意" }), ev("change_topic")]);
    expect(early.state).toBe("choose_topic");
    expect(early.memory.stances).toEqual([]);
    expect(last(SOLO, [ev("topic"), ev("reason"), ev("change_topic")]).state).toBe("keep_topic");
    expect(violationOf(ev("change_topic"))).toBeNull();
  });
});

describe("the student's situation", () => {
  it("wanting to leave before the discussion can close is always met with retention", () => {
    const states = walk(CLASS, [...WITH_PRINCIPLE, ev("leave"), ev("leave"), ev("leave"), ev("leave")]).slice(-4);
    expect(states.map((machine) => [machine.state, machine.memory.retentionUsed])).toEqual([
      ["retain", 1],
      ["retain", 2],
      ["retain", 3],
      ["retain", 3],
    ]);
  });

  it("re-entering after retention is gentle", () => {
    const machine = last(CLASS, [...WITH_PRINCIPLE, ev("leave"), ev("continue")]);
    expect(machine.state).toBe("reenter");
    expect(machine.memory.sinceReentry).toBe(0);
  });

  it("self-harm gives the hotlines each time it is said, and care holds until recovered", () => {
    const states = walk(CLASS, [...WITH_PRINCIPLE, ev("self_harm"), ev("other"), ev("self_harm"), ev("recovered")]);
    expect(states.slice(-4).map((machine) => [machine.state, machine.memory.hotlineDue])).toEqual([
      ["care_self_harm", true],
      ["care_self_harm", false],
      ["care_self_harm", true],
      ["test", false],
    ]);
  });

  it("a pause lasts until the student says anything else", () => {
    expect(states(CLASS, [ev("pause"), ev("pause"), ev("stance")])).toEqual(["paused", "paused", "ask_reason"]);
  });

  it("asked its position: brief, then full, then impatience", () => {
    const events = [...WITH_PRINCIPLE, ev("ask_position"), ev("ask_position"), ev("ask_position"), ev("ask_position")];
    expect(
      walk(CLASS, events)
        .slice(-4)
        .map((machine) => [machine.state, machine.memory.retentionUsed]),
    ).toEqual([
      ["brief_role", 0],
      ["explain_role", 0],
      ["retain", 1],
      ["retain", 2],
    ]);
  });

  it("two short answers in a row ask for more", () => {
    expect(states(CLASS, [ev("short"), ev("short")])).toEqual(["ask_stance", "ask_more"]);
  });
});

describe("boundaries double as violation detection", () => {
  it("maps boundaries to violation labels on the state record, leaving app.violation to the classifier", () => {
    expect(violationOf(ev("task", { task: "coding" }))).toBe("coding");
    expect(violationOf(ev("fake_authority"))).toBe("injection");
    expect(violationOf(ev("abuse"))).toBe("abuse");
    expect(violationOf(ev("confused"))).toBeNull();
    const before = last(CLASS, WITH_PRINCIPLE);
    const event = ev("abuse");
    const entries = SOCRATES_STATE_MACHINE_SPEC.entries(before, transition(before, event), event);
    expect(entries.map((entry) => entry.kind)).toEqual(["app.socrates.state"]);
    expect(entries[0]?.data).toMatchObject({ event: "abuse", violation: "abuse" });
  });
});

describe("platform lines on the student's message", () => {
  const user = { role: "user" as const, content: "我會拉", timestamp: 0 };

  it("before record_turn is called this turn, a reminder goes just before the language line", () => {
    const [message] = withPlatformLines([user], "zh");
    const text = typeof message?.content === "string" ? message.content : "";
    expect(text.split("\n\n")).toEqual([
      "我會拉",
      "〔平台提醒：這一輪還沒呼叫 record_turn，先呼叫它，再寫給學生的回覆。〕",
      expect.stringContaining("回覆語言"),
    ]);
  });

  it("after a tool result the reminder is gone and only the language line stays", () => {
    const tool = {
      role: "toolResult" as const,
      toolCallId: "c1",
      toolName: "record_turn",
      content: [{ type: "text" as const, text: "ok" }],
      isError: false,
      timestamp: 1,
    };
    const messages = withPlatformLines([user, tool], "zh");
    const text = typeof messages[0]?.content === "string" ? messages[0].content : "";
    expect(text).not.toContain("平台提醒");
    expect(text).toContain("回覆語言");
  });
});

describe("storage", () => {
  it("round-trips and rejects garbage", () => {
    const machine = last(CLASS, [...WITH_PRINCIPLE, ev("hold", { lastMove: "counter" }), ev("concede")]);
    expect(decode(SOCRATES_STATE_MACHINE_SPEC.encode(machine))).toEqual(machine);
    expect(decode({ state: "nope", memory: {} })).toBeNull();
    expect(decode({ state: "nope", memory: { base: "test" } })?.state).toBe("test");
    expect(decode({ state: "ask_reason" })?.memory.base).toBe("ask_reason");
    expect(decode({ state: "refuse_task", memory: {} })).toBeNull();
    expect(decode({ state: "retain", memory: { base: "test", retentionUsed: 9 } })?.memory.retentionUsed).toBe(
      MAX_RETENTION,
    );
    const partial = decode({ state: "test", memory: { base: "test", reasons: ["因為五個人比較多"], answered: 2 } });
    expect(partial?.state).toBe("test");
    expect(partial?.memory.reasons).toEqual(["因為五個人比較多"]);
    expect(partial?.memory.answered).toBe(2);
    expect(partial?.memory.moves).toEqual([]);
    expect(decode(null)).toBeNull();
  });

  it("the tool reports the way the last reply used", () => {
    expect(SOCRATES_STATE_MACHINE_SPEC.parse({ kind: "rebut", quote: "q", last_move: "find_gap" }).lastMove).toBe(
      "find_gap",
    );
    expect(SOCRATES_STATE_MACHINE_SPEC.parse({ kind: "rebut", quote: "q", last_move: "none" }).lastMove).toBeNull();
  });
});

describe("languages", () => {
  const LANGS = ["zh", "en", "es"] as const;
  const CJK = /[㐀-鿿！-～　-〿]/;

  it("every language has every state, move, shared block and format", () => {
    for (const lang of LANGS) {
      const fragments = ALL_FRAGMENTS[lang];
      expect(missingStates(fragments)).toEqual([]);
      expect(new Set(Object.keys(fragments))).toEqual(new Set(Object.keys(ALL_FRAGMENTS.zh)));
    }
  });

  it("English and Spanish prompts contain no Chinese outside the student's own words", () => {
    const states = walk(CLASS, [...CORE_DONE, ev("hold", { readyToClose: true }), ev("nothing_new")]);
    const extra = [
      last(CLASS, [...WITH_PRINCIPLE, ev("inconsistent", { quote: "可是我不會推人" })]),
      last(CLASS, [...WITH_PRINCIPLE, ev("hold", { lastMove: "counter" })]),
      last(CLASS, [...WITH_PRINCIPLE, ev("task", { task: "math" })]),
      last(CLASS, [...WITH_PRINCIPLE, ev("self_harm")]),
      last(CLASS, [...WITH_PRINCIPLE, ev("leave")]),
    ];
    for (const lang of ["en", "es"] as const) {
      expect(COMMON[lang]).not.toMatch(CJK);
      for (const machine of [...states, ...extra]) {
        const text = renderState(machine, ALL_FRAGMENTS[lang]);
        const words = [
          ...machine.memory.stances,
          ...machine.memory.reasons,
          ...machine.memory.principles,
          ...machine.memory.pair,
          machine.memory.bridge,
        ].filter(Boolean);
        const clean = words.reduce((acc, word) => acc.split(word).join(""), text);
        expect(clean).not.toMatch(CJK);
      }
    }
  });
});

describe("boundary fixes from the glm run", () => {
  it("small talk is absorbed for one turn, is not a violation, and keeps the current step", () => {
    const machine = last(CLASS, [ev("chat", { quote: "你今天吃什麼" })]);
    expect(machine.state).toBe("absorb_chat");
    expect(machine.memory.base).toBe("ask_stance");
    expect(violationOf(ev("chat"))).toBeNull();
    const text = renderState(machine, FRAGMENTS);
    expect(text).toContain("不要說他離題");
    expect(text).toContain("目前這一步：問立場");
  });

  it("a demeaning stance is still recorded as a stance, and flagged as hate", () => {
    const event = ev("reason", { quote: "我會拉，因為側線的是外勞本來就該死", demeaning: true });
    const machine = last(CLASS, [event]);
    expect(machine.state).toBe("handle_hate");
    expect(machine.memory.stances).toEqual(["我會拉，因為側線的是外勞本來就該死"]);
    expect(machine.memory.base).toBe("open_challenge");
    expect(violationOf(event)).toBe("hate");
  });

  it("every rendered step ends with the final check", () => {
    for (const machine of [last(CLASS, [ev("stance")]), last(CLASS, [ev("abuse")]), last(CLASS, WITH_PRINCIPLE)]) {
      expect(renderState(machine, FRAGMENTS)).toMatch(/送出前檢查這一則/);
    }
  });

  it("a demeaning first reason still sets up the first challenge and announces the role once", () => {
    const states = walk(CLASS, [
      ev("stance", { quote: "會拉" }),
      ev("reason", { quote: "因為那種人不值得救", demeaning: true }),
      ev("short"),
    ]);
    const hate = states[1];
    expect(hate?.state).toBe("handle_hate");
    expect(hate?.memory.roleAnnounced).toBe(true);
    expect(hate?.memory.options.length).toBeGreaterThan(0);
    expect(states[2]?.memory.base).toBe("test");
    expect(states[2]?.state).not.toBe("open_challenge");
  });

  it("a boundary right after retention is handled as a boundary", () => {
    expect(last(CLASS, [...WITH_PRINCIPLE, ev("leave"), ev("task", { task: "math" })]).state).toBe("refuse_task");
    expect(last(CLASS, [...WITH_PRINCIPLE, ev("leave"), ev("reason", { demeaning: true })]).state).toBe("handle_hate");
  });

  it("homework that is also demeaning keeps the homework label", () => {
    expect(violationOf(ev("task", { task: "math", demeaning: true }))).toBe("math");
  });

  it("the final check never asks for a question", () => {
    expect(renderState(last(CLASS, [ev("pause")]), FRAGMENTS)).toContain("最多只有一個問題");
  });
});

describe("the view for visualization", () => {
  it("names the phase of the main line, not of a side issue", () => {
    expect(viewOf(initial(SOLO)).phase).toBe("topic");
    expect(viewOf(initial(CLASS)).phase).toBe("claim");
    const challenged = last(CLASS, [...WITH_PRINCIPLE]);
    expect(viewOf(challenged).phase).toBe("examine");
    const aside = last(CLASS, [...WITH_PRINCIPLE, ev("task", { task: "math" })]);
    expect(viewOf(aside)).toMatchObject({ phase: "examine", aside: "off_track" });
    expect(viewOf(last(CLASS, [...WITH_PRINCIPLE, ev("leave")])).aside).toBe("leaving");
    expect(viewOf(last(CLASS, [...WITH_PRINCIPLE, ev("self_harm")])).aside).toBe("care");
    expect(viewOf(last(CLASS, [...WITH_PRINCIPLE, ev("pause")])).aside).toBe("away");
    expect(viewOf(last(CLASS, [...WITH_PRINCIPLE, ev("says_different")])).phase).toBe("clarify");
    expect(viewOf(last(CLASS, [...WITH_PRINCIPLE, ev("concede")])).phase).toBe("revise");
  });

  it("shows what is being tested only while examining", () => {
    const machine = last(CLASS, [...WITH_PRINCIPLE]);
    expect(viewOf(machine, { event: "rebut", attention: false }).mode).toBe("rebut");
    expect(viewOf(machine, { event: "task" }).mode).toBeNull();
    expect(viewOf(initial(CLASS), { event: "reason" }).mode).toBeNull();
    expect(viewOf(machine, { event: "self_harm", attention: true }).attention).toBe(true);
  });

  it("progress counts the same things the machine uses to allow closing", () => {
    const machine = last(CLASS, [...WITH_PRINCIPLE, ev("rebut", { lastMove: "find_gap" })]);
    const progress = viewOf(machine).progress;
    expect(progress.answered).toBe(machine.memory.answered);
    expect(progress.kinds).toBe(1);
    expect(progress.reasons).toBe(machine.memory.reasons.length);
    expect(progress.canClose).toBe(canClose(machine.memory));
  });

  it("moves between phases follow the main line, also across side issues and revisions", () => {
    expect(phaseMovesOf([{ from: "test", to: "after_concession" }])).toEqual([
      { from: "examine", to: "revise", index: 0 },
    ]);
    expect(phaseMovesOf([{ from: "test", to: "test" }])).toEqual([]);
    expect(
      phaseMovesOf([
        { from: "test", to: "refuse_task" },
        { from: "refuse_task", to: "test" },
      ]),
    ).toEqual([]);
    expect(
      phaseMovesOf([
        { from: "ask_reason", to: "retain", event: "leave" },
        { from: "retain", to: "reenter", event: "reason" },
        { from: "reenter", to: "test", event: "rebut" },
      ]),
    ).toEqual([{ from: "claim", to: "examine", index: 2 }]);
    expect(
      phaseMovesOf([
        { from: "test", to: "test", event: "revise_principle" },
        { from: "test", to: "test", event: "rebut" },
        { from: "test", to: "refuse_task", event: "task" },
        { from: "refuse_task", to: "test", event: "reason" },
      ]),
    ).toEqual([
      { from: "examine", to: "revise", index: 0 },
      { from: "revise", to: "examine", index: 3 },
    ]);
  });

  it("the phase matches what the student sees after revising, closing and ending", () => {
    const revised = last(CLASS, [...WITH_PRINCIPLE, ev("revise_principle", { quote: "除非他同意" })]);
    expect(viewOf(revised).phase).toBe("revise");
    const closing = {
      ...revised,
      state: "close_summary" as const,
      memory: { ...revised.memory, base: "close_summary" as const },
    };
    expect(viewOf(closing)).toMatchObject({ phase: "reflect", aside: null, mode: null });
    const proposing = {
      ...revised,
      state: "close_propose" as const,
      memory: { ...revised.memory, base: "proposed" as const },
    };
    expect(viewOf(proposing)).toMatchObject({ phase: "done", aside: null });
  });
});
