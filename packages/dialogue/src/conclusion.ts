import { BACKGROUND_CONTEXT } from "@earendil-works/chord/context";
import { CONCLUDED_KIND, type ConclusionState, transition } from "@socrates/contract";
import type { PiHarness } from "agents/harness/pi";
import { DialogueDestroyedError } from "./dialogue-core";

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
  #destroyed = false;

  constructor(
    private readonly storage: DurableObjectStorage,
    private readonly harness: PiHarness,
  ) {}

  async destroy(): Promise<void> {
    this.#destroyed = true;
    await this.#pending?.catch(() => undefined);
  }

  assertOpen(): void {
    if (this.state().kind === "concluded") throw new DialogueConcludedError();
  }

  state(): ConclusionState {
    return this.storage.kv.get<ConclusionState>(CONCLUSION_STATE_KEY) ?? { kind: "open" };
  }

  markProposed(): void {
    if (this.#destroyed) return;
    const next = transition(this.state(), { kind: "proposed" });
    if (next) this.storage.kv.put(CONCLUSION_STATE_KEY, next);
  }

  conclude(): Promise<number> {
    if (this.#destroyed) return Promise.reject(new DialogueDestroyedError());
    const current = this.state();
    if (current.kind === "concluded") return Promise.resolve(current.at);
    this.#pending ??= this.#write().finally(() => {
      this.#pending = null;
    });
    return this.#pending;
  }

  async #write(): Promise<number> {
    if (this.#destroyed) throw new DialogueDestroyedError();
    const at = Date.now();
    const next = transition(this.state(), { kind: "concluded", at });
    if (next?.kind !== "concluded") throw new NoConclusionProposalError();
    this.storage.kv.put(CONCLUSION_STATE_KEY, next);
    if (this.#destroyed) throw new DialogueDestroyedError();
    const pi = await this.harness.pi();
    if (this.#destroyed) throw new DialogueDestroyedError();
    const root = await pi.root(BACKGROUND_CONTEXT);
    if (this.#destroyed) throw new DialogueDestroyedError();
    await root.submit({ type: "write", entry: { kind: CONCLUDED_KIND, data: { at } } }, BACKGROUND_CONTEXT);
    return at;
  }
}
