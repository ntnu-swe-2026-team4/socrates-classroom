import type { PiHarness } from "agents/harness/pi";
import type { DurableObjectStorage } from "@cloudflare/workers-types";
import { describe, expect, it } from "vitest";
import { DialogueConcludedError, DialogueConclusion, NoConclusionProposalError } from "../src/conclusion";

type Submitted = { type: string; entry?: { kind: string; data?: unknown } };

function setup(options: { failWrite?: boolean } = {}) {
  const kv = new Map<string, unknown>();
  const submitted: Submitted[] = [];
  const storage = {
    kv: {
      get: (key: string) => kv.get(key),
      put: (key: string, value: unknown) => {
        kv.set(key, value);
      },
    },
  } as unknown as DurableObjectStorage;
  const harness = {
    pi: async () => ({
      root: async () => ({
        submit: async (op: Submitted) => {
          if (options.failWrite) throw new Error("write failed");
          submitted.push(op);
        },
      }),
    }),
  } as unknown as PiHarness;
  return { conclusion: new DialogueConclusion(storage, harness), submitted };
}

describe("DialogueConclusion", () => {
  it("starts open and refuses to conclude without a proposal", async () => {
    const { conclusion, submitted } = setup();
    expect(conclusion.state()).toEqual({ kind: "open" });
    expect(() => conclusion.assertOpen()).not.toThrow();
    await expect(conclusion.conclude()).rejects.toBeInstanceOf(NoConclusionProposalError);
    expect(submitted).toEqual([]);
    expect(conclusion.state()).toEqual({ kind: "open" });
  });

  it("records a proposal once and keeps the thread writable", () => {
    const { conclusion } = setup();
    conclusion.markProposed();
    conclusion.markProposed();
    expect(conclusion.state()).toEqual({ kind: "proposed" });
    expect(() => conclusion.assertOpen()).not.toThrow();
  });

  it("concludes a proposal, writes the record once, and locks the thread", async () => {
    const { conclusion, submitted } = setup();
    conclusion.markProposed();
    const at = await conclusion.conclude();
    expect(conclusion.state()).toEqual({ kind: "concluded", at });
    expect(() => conclusion.assertOpen()).toThrow(DialogueConcludedError);
    expect(submitted).toHaveLength(1);
    expect(submitted[0]?.entry).toEqual({ kind: "app.concluded", data: { at } });

    expect(await conclusion.conclude()).toBe(at);
    expect(submitted).toHaveLength(1);
  });

  it("ignores a late proposal after the discussion ended", async () => {
    const { conclusion } = setup();
    conclusion.markProposed();
    const at = await conclusion.conclude();
    conclusion.markProposed();
    expect(conclusion.state()).toEqual({ kind: "concluded", at });
  });

  it("shares one write between concurrent conclude calls", async () => {
    const { conclusion, submitted } = setup();
    conclusion.markProposed();
    const [first, second] = await Promise.all([conclusion.conclude(), conclusion.conclude()]);
    expect(first).toBe(second);
    expect(submitted).toHaveLength(1);
  });

  it("locks the thread before the record is written, so a failed write never leaves it open", async () => {
    const { conclusion } = setup({ failWrite: true });
    conclusion.markProposed();
    await expect(conclusion.conclude()).rejects.toThrow("write failed");
    expect(conclusion.state().kind).toBe("concluded");
    expect(() => conclusion.assertOpen()).toThrow(DialogueConcludedError);
  });
});
