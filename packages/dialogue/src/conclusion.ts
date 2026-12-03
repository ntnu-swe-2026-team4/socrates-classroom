import { BACKGROUND_CONTEXT } from "@earendil-works/chord/context";
import { CONCLUDED_KIND, type ConclusionState, transition } from "@socrates/contract";
import type { PiHarness } from "agents/harness/pi";

const CONCLUSION_STATE_KEY = "dialogue-conclusion";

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
    if (this.state().kind === "concluded") throw new DialogueConcludedError();
  }

  state(): ConclusionState {
    return this.storage.kv.get<ConclusionState>(CONCLUSION_STATE_KEY) ?? { kind: "open" };
  }

  markProposed(): void {
    const next = transition(this.state(), { kind: "proposed" });
    if (next) this.storage.kv.put(CONCLUSION_STATE_KEY, next);
  }

  conclude(): Promise<number> {
    const current = this.state();
    if (current.kind === "concluded") return Promise.resolve(current.at);
    this.#pending ??= this.#write().finally(() => {
      this.#pending = null;
    });
    return this.#pending;
  }

  async #write(): Promise<number> {
    const at = Date.now();
    const next = transition(this.state(), { kind: "concluded", at });
    if (next?.kind !== "concluded") throw new NoConclusionProposalError();
    this.storage.kv.put(CONCLUSION_STATE_KEY, next);
    const pi = await this.harness.pi();
    const root = await pi.root(BACKGROUND_CONTEXT);
    await root.submit({ type: "write", entry: { kind: CONCLUDED_KIND, data: { at } } }, BACKGROUND_CONTEXT);
    return at;
  }
}
