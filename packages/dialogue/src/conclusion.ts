import { BACKGROUND_CONTEXT } from "@earendil-works/chord/context";
import type { EntryId } from "@earendil-works/pi-durable";
import { CONCLUDED_KIND, type ConclusionState, conclusionOf, transition } from "@socrates/contract";
import type { PiHarness } from "agents/harness/pi";
import { entryIdOf } from "./ws/protocol";

const CONCLUSION_STATE_KEY = "dialogue-conclusion";
const SCAN_PAGE_SIZE = 128;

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

export class DialogueConclusion {
  #pending: Promise<number> | null = null;

  constructor(
    private readonly storage: DurableObjectStorage,
    private readonly harness: PiHarness,
  ) {}

  assertOpen(): void {
    if (this.#stored()?.kind === "concluded") throw new DialogueConcludedError();
  }

  async state(): Promise<ConclusionState> {
    const stored = this.#stored();
    if (stored?.kind === "concluded") return stored;
    return conclusionOf(await this.#entries());
  }

  conclude(): Promise<number> {
    const stored = this.#stored();
    if (stored?.kind === "concluded") return Promise.resolve(stored.at);
    this.#pending ??= this.#write().finally(() => {
      this.#pending = null;
    });
    return this.#pending;
  }

  #stored(): ConclusionState | undefined {
    return this.storage.kv.get<ConclusionState>(CONCLUSION_STATE_KEY);
  }

  async #entries(): Promise<{ kind: string; data?: unknown }[]> {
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
      if (!last || page.items.length < SCAN_PAGE_SIZE) return entries;
      minEntryId = entryIdOf(last.id + 1);
    }
  }

  async #write(): Promise<number> {
    const at = Date.now();
    const next = transition(conclusionOf(await this.#entries()), { kind: "concluded", at });
    if (next?.kind !== "concluded") throw new NoConclusionProposalError();
    if (next.at === at) {
      const pi = await this.harness.pi();
      const root = await pi.root(BACKGROUND_CONTEXT);
      await root.submit({ type: "write", entry: { kind: CONCLUDED_KIND, data: { at } } }, BACKGROUND_CONTEXT);
    }
    this.storage.kv.put(CONCLUSION_STATE_KEY, next);
    return next.at;
  }
}
