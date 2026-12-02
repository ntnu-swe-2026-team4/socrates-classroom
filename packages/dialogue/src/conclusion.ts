import { BACKGROUND_CONTEXT } from "@earendil-works/chord/context";
import type { EntryId } from "@earendil-works/pi-durable";
import type { PiHarness } from "agents/harness/pi";
import { CONCLUDED_KIND, CONCLUSION_PROPOSED_KIND } from "./extensions/conclusion";
import { entryIdOf } from "./ws/protocol";

const CONCLUSION_STATE_KEY = "dialogue-conclusion";
const SCAN_PAGE_SIZE = 128;

export type ConclusionState = { kind: "open" } | { kind: "proposed" } | { kind: "concluded"; at: number };
export type ConclusionEvent = { kind: "proposed" } | { kind: "concluded"; at: number };

export class DialogueConcludedError extends Error {
  constructor() {
    super("This discussion has ended");
    this.name = "DialogueConcluded";
  }
}

export class NoConclusionProposalError extends Error {
  constructor() {
    super("The discussion has not been proposed for ending yet");
    this.name = "NoConclusionProposal";
  }
}

export function transition(state: ConclusionState, event: ConclusionEvent): ConclusionState {
  switch (state.kind) {
    case "open":
      if (event.kind === "concluded") throw new NoConclusionProposalError();
      return { kind: "proposed" };
    case "proposed":
      return event.kind === "concluded" ? { kind: "concluded", at: event.at } : state;
    case "concluded":
      return state;
  }
}

export function eventOf(entry: { kind: string; data?: unknown }): ConclusionEvent | null {
  if (entry.kind === CONCLUSION_PROPOSED_KIND) return { kind: "proposed" };
  if (entry.kind !== CONCLUDED_KIND) return null;
  const at = typeof entry.data === "object" && entry.data !== null ? Reflect.get(entry.data, "at") : undefined;
  return { kind: "concluded", at: typeof at === "number" ? at : 0 };
}

export function conclusionOf(entries: readonly { kind: string; data?: unknown }[]): ConclusionState {
  let state: ConclusionState = { kind: "open" };
  for (const entry of entries) {
    const event = eventOf(entry);
    if (event && !(state.kind === "open" && event.kind === "concluded")) state = transition(state, event);
  }
  return state;
}

export class DialogueConclusion {
  #pending: Promise<number> | null = null;

  constructor(
    private readonly storage: DurableObjectStorage,
    private readonly harness: PiHarness,
  ) {}

  assertOpen(): void {
    if (this.storage.kv.get<ConclusionState>(CONCLUSION_STATE_KEY)?.kind === "concluded") {
      throw new DialogueConcludedError();
    }
  }

  conclude(): Promise<number> {
    const stored = this.storage.kv.get<ConclusionState>(CONCLUSION_STATE_KEY);
    if (stored?.kind === "concluded") return Promise.resolve(stored.at);
    this.#pending ??= this.#write().finally(() => {
      this.#pending = null;
    });
    return this.#pending;
  }

  async #write(): Promise<number> {
    const pi = await this.harness.pi();
    const root = await pi.root(BACKGROUND_CONTEXT);
    const entries: { kind: string; data?: unknown }[] = [];
    let minEntryId: EntryId | undefined;
    for (;;) {
      const page = await root.entries(
        { order: "ascending", ...(minEntryId === undefined ? {} : { minEntryId }) },
        SCAN_PAGE_SIZE,
        undefined,
        BACKGROUND_CONTEXT,
      );
      entries.push(...page.items);
      const last = page.items.at(-1);
      if (!last || page.items.length < SCAN_PAGE_SIZE) break;
      minEntryId = entryIdOf(last.id + 1);
    }
    const at = Date.now();
    const next = transition(conclusionOf(entries), { kind: "concluded", at });
    if (next.kind !== "concluded") throw new NoConclusionProposalError();
    if (next.at === at) {
      await root.submit({ type: "write", entry: { kind: CONCLUDED_KIND, data: { at } } }, BACKGROUND_CONTEXT);
    }
    this.storage.kv.put(CONCLUSION_STATE_KEY, next);
    return next.at;
  }
}
