import { env } from "cloudflare:workers";
import { BACKGROUND_CONTEXT } from "@earendil-works/chord/context";
import { fauxAssistantMessage, fauxText, fauxToolCall } from "@earendil-works/pi-ai";
import { createRegistry, Harness } from "@earendil-works/pi-durable";
import { MemoryStorage } from "@earendil-works/pi-durable/storage/memory";
import { describe, expect, expectTypeOf, it } from "vitest";
import type { SettledSubmissionRecord } from "@earendil-works/pi-durable";
import type { Context } from "@earendil-works/chord/context";
import {
  type ConfiguredConversation,
  type CreatedConversation,
  type SettledConversation,
  createProfileConversation,
  profileTextOf,
  runProfile,
} from "@socrates/agent/agents/profiles";
import {
  reportSubmitAxesExtension,
  reportSubmitEngagementExtension,
  reportSubmitExtension,
  reportSubmitIndicatorsExtension,
  SUBMIT_CLASS_AXES_REPORT,
  SUBMIT_CLASS_REPORT,
  SUBMIT_STUDENT_ANALYSIS,
  SUBMIT_STUDENT_ENGAGEMENT,
  SUBMIT_STUDENT_INDICATORS,
} from "@socrates/classroom/extensions/report-submit";
import { CLASSROOM_PROFILES, classroomProfileRegistry } from "@socrates/classroom/profiles";
import { BTW_THINKING_LEVEL, DIALOGUE_PROFILES, SOCRATES_THINKING_LEVEL } from "@socrates/dialogue/profiles";
import { portsOf } from "@socrates/gateway/endpoint";
import { createEndpoint } from "@socrates/gateway/endpoint/adapter";
import { forgedAs } from "./helpers";

function buildFauxEndpoint() {
  return createEndpoint({
    ...portsOf(env),
    keyedMembersOf: async () => [],
    recordKeyedUsage: async () => {},
  });
}

describe("agent profiles (#113: role definitions, models resolved by gateway)", () => {
  it("profiles table: role fields correct (zero model hardcode)", () => {
    expect(DIALOGUE_PROFILES.lookup.trafficClass).toBe("interactive");
    expect(DIALOGUE_PROFILES.lookup.maxTurns).toBe(3);
    expect(DIALOGUE_PROFILES.lookup.extensions).toContain("websearch");
    expect(CLASSROOM_PROFILES["topic-gen"].trafficClass).toBe("batch");
    expect(CLASSROOM_PROFILES["student-report"].extensions).toEqual(["report-submit"]);
    expect(CLASSROOM_PROFILES["class-report"].extensions).toEqual(["report-submit"]);
    expect(reportSubmitExtension.tools?.map((tool) => tool.name)).toEqual([
      SUBMIT_STUDENT_ANALYSIS,
      SUBMIT_CLASS_REPORT,
    ]);
    expect(reportSubmitAxesExtension.tools?.map((tool) => tool.name)).toEqual([SUBMIT_CLASS_AXES_REPORT]);
    expect(
      classroomProfileRegistry(CLASSROOM_PROFILES["class-report-axes"])
        .snapshot()
        .tools()
        .map(({ tool }) => tool.name)
        .filter((name) => name.startsWith("submit_")),
    ).toEqual([SUBMIT_CLASS_AXES_REPORT]);
    expect(CLASSROOM_PROFILES["student-indicators"].extensions).toEqual(["report-submit-indicators"]);
    expect(reportSubmitIndicatorsExtension.tools?.map((tool) => tool.name)).toEqual([SUBMIT_STUDENT_INDICATORS]);
    expect(
      classroomProfileRegistry(CLASSROOM_PROFILES["student-indicators"])
        .snapshot()
        .tools()
        .map(({ tool }) => tool.name)
        .filter((name) => name.startsWith("submit_")),
    ).toEqual([SUBMIT_STUDENT_INDICATORS]);
    expect(CLASSROOM_PROFILES["student-engagement"].extensions).toEqual(["report-submit-engagement"]);
    expect(reportSubmitEngagementExtension.tools?.map((tool) => tool.name)).toEqual([SUBMIT_STUDENT_ENGAGEMENT]);
    expect(
      classroomProfileRegistry(CLASSROOM_PROFILES["student-engagement"])
        .snapshot()
        .tools()
        .map(({ tool }) => tool.name)
        .filter((name) => name.startsWith("submit_")),
    ).toEqual([SUBMIT_STUDENT_ENGAGEMENT]);
    for (const profile of [...Object.values(DIALOGUE_PROFILES), ...Object.values(CLASSROOM_PROFILES)]) {
      const json = JSON.stringify(profile);
      expect(json).not.toMatch(/glm|claude|gpt|@cf\//i);
    }
  });

  it("instructions: real prompt assets wired (no placeholders) + submit-tool appendix + no Handlebars residue", () => {
    expect(CLASSROOM_PROFILES["student-report"].instructions).toContain("You are reading one student's conversation");
    expect(CLASSROOM_PROFILES["student-report"].instructions).toContain(SUBMIT_STUDENT_ANALYSIS);
    expect(CLASSROOM_PROFILES["student-report"].instructions).toContain("First judge whether they stated a position");
    expect(CLASSROOM_PROFILES["class-report"].instructions).toContain(
      "You are analyzing the whole class's conversations",
    );
    expect(CLASSROOM_PROFILES["class-report"].instructions).toContain(SUBMIT_CLASS_REPORT);
    expect(CLASSROOM_PROFILES["class-report-axes"].instructions).toContain(SUBMIT_CLASS_AXES_REPORT);
    expect(CLASSROOM_PROFILES["student-indicators"].instructions).toContain(SUBMIT_STUDENT_INDICATORS);
    expect(CLASSROOM_PROFILES["student-engagement"].instructions).toContain(SUBMIT_STUDENT_ENGAGEMENT);
    expect(DIALOGUE_PROFILES.lookup.instructions).toContain("term-lookup assistant");
    expect(CLASSROOM_PROFILES["topic-gen"].instructions).toContain("蘇格拉底式課堂的討論主題編輯");
    expect(DIALOGUE_PROFILES.lookup.instructions).not.toMatch(/\{\{/);
    expect(CLASSROOM_PROFILES["topic-gen"].instructions).not.toMatch(/\{\{/);
    expect(CLASSROOM_PROFILES["student-report"].instructions).toContain("{{lang}}");
  });

  it("runProfile (lookup profile): full path on faux — conversation created, submit, wait, text returned", async () => {
    const endpoint = buildFauxEndpoint();
    const faux = endpoint.faux;
    if (!faux) throw new Error("faux endpoint expected in mock mode");
    faux.setResponses([
      fauxAssistantMessage([
        fauxText("功利主義是一種主張：行為對錯取決於結果帶來的幸福總量。你覺得快樂可以用總量衡量嗎？"),
      ]),
    ]);
    const harness = await Harness.open(
      new MemoryStorage(),
      { models: endpoint.models, registry: createRegistry() },
      BACKGROUND_CONTEXT,
    );
    const result = await runProfile(harness, endpoint, DIALOGUE_PROFILES.lookup, "什麼是功利主義？", null, {
      lang: "es",
    });
    expect(result.kind).toBe("text");
    if (result.kind !== "text") return;
    expect(result.text).toContain("功利主義");
    const { conversation } = result;
    const agent = await conversation.agent(BACKGROUND_CONTEXT);
    expect(agent.thinkingLevel).toBe(DIALOGUE_PROFILES.lookup.thinkingLevel);
    expect(agent.instructions).not.toMatch(/\{\{/);

    const esRegistry = classroomProfileRegistry(CLASSROOM_PROFILES["student-report"]);
    const esEndpoint = buildFauxEndpoint();
    const esFaux = esEndpoint.faux;
    if (!esFaux) throw new Error("faux endpoint expected in mock mode");
    const esHarness = await Harness.open(
      new MemoryStorage(),
      { models: esEndpoint.models, registry: esRegistry },
      BACKGROUND_CONTEXT,
    );
    esFaux.setResponses([
      fauxAssistantMessage(
        [
          fauxToolCall(SUBMIT_STUDENT_ANALYSIS, {
            report: { stated: false, doing: { text: "還在探索", turns: [1] } },
          }),
        ],
        { stopReason: "toolUse" },
      ),
    ]);
    const esRun = await runProfile(
      esHarness,
      esEndpoint,
      CLASSROOM_PROFILES["student-report"],
      "學生（1）：我覺得……",
      null,
      { lang: "es", submitTool: SUBMIT_STUDENT_ANALYSIS },
    );
    const esAgent = await esRun.conversation.agent(BACKGROUND_CONTEXT);
    expect(esAgent.instructions).toContain("Spanish (Español)");
  }, 15_000);

  it("runProfile submitTool: faux tool call is extracted as payload (terminate round)", async () => {
    const endpoint = buildFauxEndpoint();
    const faux = endpoint.faux;
    if (!faux) throw new Error("faux endpoint expected in mock mode");
    const registry = classroomProfileRegistry(CLASSROOM_PROFILES["class-report"]);
    faux.setResponses([
      fauxAssistantMessage(
        [
          fauxToolCall(SUBMIT_CLASS_REPORT, {
            students: [{ id: "學生A", summary: [{ step: "提出直覺判斷", turns: [1] }] }],
            unstated: [],
            axes: [],
            overview: ["全班立場一致"],
          }),
        ],
        { stopReason: "toolUse" },
      ),
    ]);
    const harness = await Harness.open(new MemoryStorage(), { models: endpoint.models, registry }, BACKGROUND_CONTEXT);
    const result = await runProfile(harness, endpoint, CLASSROOM_PROFILES["class-report"], "## Roster: 1", null, {
      submitTool: SUBMIT_CLASS_REPORT,
    });
    expect(result.kind).toBe("payload");
    if (result.kind !== "payload") return;
    expect(result.payload).toMatchObject({ overview: ["全班立場一致"] });
  }, 20_000);

  it("runProfile failure: a run without an answer settles as the failed variant, not an empty text (#593)", async () => {
    const endpoint = buildFauxEndpoint();
    const harness = await Harness.open(
      new MemoryStorage(),
      { models: endpoint.models, registry: createRegistry() },
      BACKGROUND_CONTEXT,
    );
    const result = await runProfile(harness, endpoint, DIALOGUE_PROFILES.lookup, "什麼是功利主義？", null);
    expect(result.kind).toBe("failed");
    if (result.kind !== "failed") return;
    expect(result.reason).toContain("unanswered");
  }, 20_000);

  it("runProfile lifecycle: the typestate handle bars submit before configure at compile time; runtime guard as defense-in-depth (#593)", async () => {
    const endpoint = buildFauxEndpoint();
    const harness = await Harness.open(
      new MemoryStorage(),
      { models: endpoint.models, registry: createRegistry() },
      BACKGROUND_CONTEXT,
    );
    const created = await createProfileConversation(harness, DIALOGUE_PROFILES.lookup, "zh", BACKGROUND_CONTEXT);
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

  it("runProfile lifecycle: configure is single-shot and entries wait for the settled phase (#593)", async () => {
    const endpoint = buildFauxEndpoint();
    const faux = endpoint.faux;
    if (!faux) throw new Error("faux endpoint expected in mock mode");
    faux.setResponses([fauxAssistantMessage([fauxText("answer")])]);
    const harness = await Harness.open(
      new MemoryStorage(),
      { models: endpoint.models, registry: createRegistry() },
      BACKGROUND_CONTEXT,
    );
    const created = await createProfileConversation(harness, DIALOGUE_PROFILES.lookup, "zh", BACKGROUND_CONTEXT);
    const group = endpoint.groupOf(null, DIALOGUE_PROFILES.lookup.trafficClass);
    const configured = await created.configure({ provider: group.provider, modelId: group.id }, BACKGROUND_CONTEXT);
    expectTypeOf(configured).toMatchTypeOf<ConfiguredConversation>();
    expectTypeOf(configured).not.toMatchTypeOf<CreatedConversation>();
    // Runtime defense-in-depth: double-configure on a configured handle fails loud.
    await expect(
      forgedAs<CreatedConversation>(configured).configure(
        { provider: group.provider, modelId: group.id },
        BACKGROUND_CONTEXT,
      ),
    ).rejects.toThrow(/expected phase "created", got "configured"/);
    const run = await configured.submitAndWait("什麼是功利主義？", BACKGROUND_CONTEXT);
    const record = run.settled;
    if (record.status !== "done" || record.type !== "input") throw new Error("expected an answered input submission");
    expectTypeOf(run.settled).toMatchTypeOf<SettledSubmissionRecord>();
    expectTypeOf(run).toMatchTypeOf<SettledConversation>();
    const answer = await run.entries(record, BACKGROUND_CONTEXT);
    expect(answer.items.length).toBeGreaterThan(0);
  });

  it("runProfile lifecycle: concurrent configure calls on one handle cannot both pass the phase check (#593)", async () => {
    let configureCalls = 0;
    const stubConversation = {
      async configure(): Promise<void> {
        configureCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
      },
    };
    const stubHarness = forgedAs<Harness>({ createConversation: async () => stubConversation });
    const created = await createProfileConversation(stubHarness, DIALOGUE_PROFILES.lookup, "zh", BACKGROUND_CONTEXT);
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

  it("runProfile lifecycle: concurrent submitAndWait calls cannot double-submit one conversation (#593)", async () => {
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
    const stubHarness = forgedAs<Harness>({ createConversation: async () => stubConversation });
    const created = await createProfileConversation(stubHarness, DIALOGUE_PROFILES.lookup, "zh", BACKGROUND_CONTEXT);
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

  it("runProfile lifecycle: a rejected configure leaves the handle retryable — the phase records completed transitions only (#593)", async () => {
    let configureCalls = 0;
    const stubConversation = {
      async configure(): Promise<void> {
        configureCalls += 1;
        if (configureCalls === 1) throw new Error("gateway refused the model");
      },
    };
    const stubHarness = forgedAs<Harness>({ createConversation: async () => stubConversation });
    const created = await createProfileConversation(stubHarness, DIALOGUE_PROFILES.lookup, "zh", BACKGROUND_CONTEXT);
    await expect(created.configure({ provider: "bogus", modelId: "x" }, BACKGROUND_CONTEXT)).rejects.toThrow(
      "gateway refused the model",
    );
    await expect(created.configure({ provider: "ok", modelId: "y" }, BACKGROUND_CONTEXT)).resolves.toBeDefined();
    expect(configureCalls).toBe(2);
  });

  it("runProfile lifecycle: a rejected submit wait leaves the handle retryable for configure-then-submit-again (#593)", async () => {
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
    const stubHarness = forgedAs<Harness>({ createConversation: async () => stubConversation });
    const created = await createProfileConversation(stubHarness, DIALOGUE_PROFILES.lookup, "zh", BACKGROUND_CONTEXT);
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

  it("runProfile: an answered run whose answer carries no assistant text settles as failed, not empty text (#593)", async () => {
    const endpoint = buildFauxEndpoint();
    const faux = endpoint.faux;
    if (!faux) throw new Error("faux endpoint expected in mock mode");
    faux.setResponses([fauxAssistantMessage([fauxText("")])]);
    const harness = await Harness.open(
      new MemoryStorage(),
      { models: endpoint.models, registry: createRegistry() },
      BACKGROUND_CONTEXT,
    );
    const result = await runProfile(harness, endpoint, DIALOGUE_PROFILES.lookup, "什麼是功利主義？", null);
    expect(result.kind).toBe("failed");
    if (result.kind !== "failed") return;
    expect(result.reason).toBe("empty_answer");
    expect(() => profileTextOf(result)).toThrow(/^profile_empty_answer$/);
  });

  it("runProfile: whitespace-only assistant text settles as failed empty_answer, not text (#593)", async () => {
    const endpoint = buildFauxEndpoint();
    const faux = endpoint.faux;
    if (!faux) throw new Error("faux endpoint expected in mock mode");
    faux.setResponses([fauxAssistantMessage([fauxText("   ")])]);
    const harness = await Harness.open(
      new MemoryStorage(),
      { models: endpoint.models, registry: createRegistry() },
      BACKGROUND_CONTEXT,
    );
    const result = await runProfile(harness, endpoint, DIALOGUE_PROFILES.lookup, "什麼是功利主義？", null);
    expect(result.kind).toBe("failed");
    if (result.kind !== "failed") return;
    expect(result.reason).toBe("empty_answer");
  });

  it("every profile pins its thinkingLevel — the product decision lives in the table, not in DO code (#122)", () => {
    expect(SOCRATES_THINKING_LEVEL).toBe("low");
    expect(DIALOGUE_PROFILES.lookup.thinkingLevel).toBe("high");
    expect(CLASSROOM_PROFILES["topic-gen"].thinkingLevel).toBe("high");
    expect(CLASSROOM_PROFILES["student-report"].thinkingLevel).toBe("high");
    expect(CLASSROOM_PROFILES["class-report"].thinkingLevel).toBe("low");
    expect(BTW_THINKING_LEVEL).toBe("high");
  });
});
