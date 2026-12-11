import { defineDoc, defineExtension, defineTool, section, type JsonObject } from "@earendil-works/pi-durable";
import type { Schema } from "@earendil-works/pi-schema";

export interface StateMachineEntry {
  readonly kind: string;
  readonly data: JsonObject;
}

export interface StateMachineSpec<Machine extends { readonly state: string }, Event, Args extends object, Start, Lang> {
  readonly name: string;
  readonly sectionKey: string;
  readonly tool: { readonly name: string; readonly description: string; readonly parameters: Schema<Args> };
  readonly parse: (args: Args) => Event;
  readonly initial: (start: Start) => Machine;
  readonly transition: (machine: Machine, event: Event) => Machine;
  readonly render: (machine: Machine, lang: Lang) => string;
  readonly reply: (machine: Machine, lang: Lang) => string;
  readonly entries: (before: Machine, after: Machine, event: Event) => readonly StateMachineEntry[];
  readonly encode: (machine: Machine) => JsonObject;
  readonly decode: (value: unknown) => Machine | null;
}

export interface StateMachinePorts<Start, Lang> {
  readonly startOf: () => Promise<Start>;
  readonly langOf: () => Lang | Promise<Lang>;
}

type StateMachineDoc = {
  started: boolean;
  callId: string;
  machine: JsonObject;
  pending: { kind: string; data: JsonObject }[];
};

export function stateMachineDocOf(name: string) {
  return defineDoc<StateMachineDoc>({
    kind: `app.${name}.state`,
    version: 1,
    scope: "conversation",
    history: "rewindable",
    fork: "asOf",
    initial: () => ({ started: false, callId: "", machine: {}, pending: [] }),
    checkpointWhen: () => true,
  });
}

export function createStateMachineExtension<
  Machine extends { readonly state: string },
  Event,
  Args extends object,
  Start,
  Lang,
>(spec: StateMachineSpec<Machine, Event, Args, Start, Lang>, ports: StateMachinePorts<Start, Lang>) {
  const doc = stateMachineDocOf(spec.name);

  const current = async (stored: Readonly<StateMachineDoc> | undefined): Promise<Machine> =>
    (stored?.started ? spec.decode(stored.machine) : null) ?? spec.initial(await ports.startOf());

  const record = defineTool({
    name: spec.tool.name,
    description: spec.tool.description,
    parameters: spec.tool.parameters,
    replay: "safe",
    async execute(args, api, context) {
      const lang = await ports.langOf();
      const replayed = await api.memo<JsonObject>("machine_after", context);
      const settled = replayed ? spec.decode(replayed) : null;
      if (settled) return { output: [{ type: "text" as const, text: spec.reply(settled, lang) }] };
      const event = spec.parse(args);
      const start = await ports.startOf();
      const handle = await api.conversation(api.conversationId, context);
      const callKey = String(api.taskId);
      let after: Machine = spec.initial(start);
      await api.commit(async (tx) => {
        const draft = await tx.doc(doc, api.conversationId);
        const before = (draft.started ? spec.decode(draft.machine) : null) ?? spec.initial(start);
        if (draft.callId === callKey) {
          after = before;
          return;
        }
        after = spec.transition(before, event);
        const [first, ...rest] = spec.entries(before, after, event);
        if (handle && first) await handle.admit(tx, { type: "write", entry: first });
        draft.started = true;
        draft.callId = callKey;
        draft.machine = spec.encode(after);
        draft.pending = handle ? rest.map((entry) => ({ kind: entry.kind, data: entry.data })) : [];
      }, context);
      if (handle) {
        for (;;) {
          let admitted = false;
          await api.commit(async (tx) => {
            const draft = await tx.doc(doc, api.conversationId);
            const entry = draft.pending[0];
            if (!entry) return;
            await handle.admit(tx, { type: "write", entry: { kind: entry.kind, data: entry.data } });
            draft.pending.shift();
            admitted = true;
          }, context);
          if (!admitted) break;
        }
      }
      await api.memo("machine_after", spec.encode(after), context);
      return { output: [{ type: "text" as const, text: spec.reply(after, lang) }] };
    },
  });

  const stateSection = section(
    spec.sectionKey,
    async (input, context) => {
      const stored = await input.read.snapshot(doc, input.conversationId, context);
      return spec.render(await current(stored), await ports.langOf());
    },
    { tag: false },
  );

  return defineExtension({ name: spec.name, tools: [record], sections: [stateSection] });
}
