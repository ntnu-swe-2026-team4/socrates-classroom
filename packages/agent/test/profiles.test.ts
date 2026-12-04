import { BACKGROUND_CONTEXT, type Context } from "@earendil-works/chord/context";
import { createModels } from "@earendil-works/pi-ai/models";
import { createRegistry, Harness, type SettledSubmissionRecord } from "@earendil-works/pi-durable";
import { MemoryStorage } from "@earendil-works/pi-durable/storage/memory";
import { describe, expect, expectTypeOf, it } from "vitest";
import {
  type ConfiguredConversation,
  type AgentProfile,
  type SettledConversation,
  createProfileConversation,
  instructionsFor,
} from "../src/agents/profiles";

// Local profile fixture: runProfile's handle mechanics are agent-owned; the
// faux-endpoint runs live next to the domain consumer (dialogue), and the
// production profile instances are pinned in their owning packages (#583).
const LOOKUP: AgentProfile = {
  name: "lookup-fixture",
  instructions: "term-lookup assistant {{lang}}",
  extensions: [],
  maxTurns: 3,
  trafficClass: "interactive",
  thinkingLevel: "high",
};

// Runtime-guard probes deliberately bypass the typestate profile handles via a
// cast — the whole point is that the guard still fails loud (#593).
function forgedAs<T>(value: unknown): T {
  return value as T;
}

const stubHarnessOf = (conversation: object): Harness =>
  forgedAs<Harness>({ createConversation: async () => conversation });

describe("agent runProfile handle (#593: typestate lifecycle)", () => {
  it("the typestate handle bars submit before configure at compile time; runtime guard as defense-in-depth", async () => {
    const harness = await Harness.open(
      new MemoryStorage(),
      { models: createModels(), registry: createRegistry() },
      BACKGROUND_CONTEXT,
    );
    const created = await createProfileConversation(harness, LOOKUP, "zh", BACKGROUND_CONTEXT);
    // Type-level: the CreatedConversation handle has no submitAndWait or entries — an out-of-order call is a
    // compile-time error, not just a runtime exception.
    expectTypeOf(created).not.toHaveProperty("submitAndWait");
    expectTypeOf(created).not.toHaveProperty("entries");
    expectTypeOf(created.configure).toBeFunction();
    // Runtime defense-in-depth: bypassing the typestate via a cast still fails loud.
    const forged = forgedAs<{ submitAndWait(input: string, context: Context): Promise<unknown> }>(created);
    await expect(forged.submitAndWait("什麼是功利主義？", BACKGROUND_CONTEXT)).rejects.toThrow(
      /expected phase "configured", got "created"/,
    );
    const forgedReader = forgedAs<{ entries(settled: unknown, context: Context): Promise<unknown> }>(created);
    await expect(forgedReader.entries({ answer: "e1" }, BACKGROUND_CONTEXT)).rejects.toThrow(
      /expected phase "settled", got "created"/,
    );
  });

  it("concurrent configure calls on one handle cannot both pass the phase check", async () => {
    let configureCalls = 0;
    const stubConversation = {
      async configure(): Promise<void> {
        configureCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
      },
    };
    const created = await createProfileConversation(stubHarnessOf(stubConversation), LOOKUP, "zh", BACKGROUND_CONTEXT);
    // Both calls pass the phase check before either resolves: without a synchronous busy claim,
    // the conversation would be configured twice (the second silently winning).
    const attempts = await Promise.allSettled([
      created.configure({ provider: "a", modelId: "x" }, BACKGROUND_CONTEXT),
      created.configure({ provider: "b", modelId: "y" }, BACKGROUND_CONTEXT),
    ]);
    expect(configureCalls).toBe(1);
    expect(attempts[0]?.status).toBe("fulfilled");
    expect(attempts[1]?.status).toBe("rejected");
    if (attempts[1]?.status === "rejected") {
      expect(String(attempts[1].reason)).toMatch(/already in progress/);
    }
    // The concurrent loser is rejected, the winner completed the transition: a further configure
    // fails loud on the phase (single-shot), not with a stale busy claim.
    await expect(created.configure({ provider: "c", modelId: "z" }, BACKGROUND_CONTEXT)).rejects.toThrow(
      /expected phase "created", got "configured"/,
    );
    expect(configureCalls).toBe(1);
  });

  it("concurrent submitAndWait calls cannot double-submit one conversation", async () => {
    let submitCalls = 0;
    const settled = forgedAs<SettledSubmissionRecord>({
      id: "s1",
      conversationId: "c1",
      type: "input",
      status: "done",
      entry: "e0",
      answer: "e1",
    });
    const stubConversation = {
      async configure(): Promise<void> {},
      async submit(): Promise<{ wait(context: Context): Promise<SettledSubmissionRecord> }> {
        submitCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return { wait: async () => settled };
      },
    };
    const created = await createProfileConversation(stubHarnessOf(stubConversation), LOOKUP, "zh", BACKGROUND_CONTEXT);
    const configured = await created.configure({ provider: "a", modelId: "x" }, BACKGROUND_CONTEXT);
    const attempts = await Promise.allSettled([
      configured.submitAndWait("first", BACKGROUND_CONTEXT),
      forgedAs<ConfiguredConversation>(configured).submitAndWait("second", BACKGROUND_CONTEXT),
    ]);
    expect(submitCalls).toBe(1);
    expect(attempts[0]?.status).toBe("fulfilled");
    expect(attempts[1]?.status).toBe("rejected");
    if (attempts[1]?.status === "rejected") {
      expect(String(attempts[1].reason)).toMatch(/already in progress/);
    }
  });

  it("a rejected configure leaves the handle retryable — the phase records completed transitions only", async () => {
    let configureCalls = 0;
    const stubConversation = {
      async configure(): Promise<void> {
        configureCalls += 1;
        if (configureCalls === 1) throw new Error("gateway refused the model");
      },
    };
    const created = await createProfileConversation(stubHarnessOf(stubConversation), LOOKUP, "zh", BACKGROUND_CONTEXT);
    await expect(created.configure({ provider: "bogus", modelId: "x" }, BACKGROUND_CONTEXT)).rejects.toThrow(
      "gateway refused the model",
    );
    await expect(created.configure({ provider: "ok", modelId: "y" }, BACKGROUND_CONTEXT)).resolves.toBeDefined();
    expect(configureCalls).toBe(2);
  });

  it("a rejected submit wait leaves the handle retryable for configure-then-submit-again", async () => {
    let waitCalls = 0;
    const settled = forgedAs<SettledSubmissionRecord>({
      id: "s1",
      conversationId: "c1",
      type: "input",
      status: "done",
      entry: "e0",
      answer: "e1",
    });
    const stubConversation = {
      async configure(): Promise<void> {},
      async submit(): Promise<{ wait(context: Context): Promise<SettledSubmissionRecord> }> {
        return {
          async wait(): Promise<SettledSubmissionRecord> {
            waitCalls += 1;
            if (waitCalls === 1) throw new Error("DO runtime dropped the wait");
            return settled;
          },
        };
      },
    };
    const created = await createProfileConversation(stubHarnessOf(stubConversation), LOOKUP, "zh", BACKGROUND_CONTEXT);
    const configured = await created.configure({ provider: "a", modelId: "x" }, BACKGROUND_CONTEXT);
    await expect(configured.submitAndWait("first", BACKGROUND_CONTEXT)).rejects.toThrow("DO runtime dropped the wait");
    // The rejected wait must not advance the phase to "settled": entries still fails loud on the phase,
    // proving the handle did not get stuck past the submitAndWait gate.
    await expect(
      forgedAs<{ entries(settled: unknown, context: Context): Promise<unknown> }>(configured).entries(
        settled,
        BACKGROUND_CONTEXT,
      ),
    ).rejects.toThrow(/expected phase "settled", got "configured"/);
    // And the same handle can resubmit: the phase is back to "configured", not stuck.
    await expect(configured.submitAndWait("second", BACKGROUND_CONTEXT)).resolves.toBeDefined();
    expect(waitCalls).toBe(2);
  });

  it("instructionsFor resolves the {{lang}} placeholder for every lang", () => {
    expect(instructionsFor(LOOKUP, "en")).toContain("English");
    expect(instructionsFor(LOOKUP, "es")).toContain("Spanish (Español)");
    expect(instructionsFor(LOOKUP, "zh")).toContain("Traditional Chinese (繁體中文)");
    expect(instructionsFor(LOOKUP, "en")).not.toMatch(/\{\{/);
  });

  it("typestate handles: ConfiguredConversation bars configure and SettledConversation bars submitAndWait at compile time", () => {
    expectTypeOf<ConfiguredConversation>().not.toHaveProperty("configure");
    expectTypeOf<SettledConversation>().not.toHaveProperty("submitAndWait");
  });
});
