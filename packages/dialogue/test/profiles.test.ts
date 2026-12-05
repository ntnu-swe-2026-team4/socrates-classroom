import { BACKGROUND_CONTEXT } from "@earendil-works/chord/context";
import { fauxAssistantMessage, fauxText, fauxToolCall } from "@earendil-works/pi-ai";
import {
  createRegistry,
  defineExtension,
  defineTool,
  Harness,
  type Registry,
  type SettledSubmissionRecord,
} from "@earendil-works/pi-durable";
import { MemoryStorage } from "@earendil-works/pi-durable/storage/memory";
import { describe, expect, expectTypeOf, it } from "vitest";
import {
  type ConfiguredConversation,
  type CreatedConversation,
  type SettledConversation,
  createProfileConversation,
  profileTextOf,
  runProfile,
} from "@socrates/agent/agents/profiles";
import { createEndpoint } from "@socrates/gateway/endpoint/adapter";
import type { LlmEndpointPorts } from "@socrates/gateway/endpoint/contract";
import { BTW_THINKING_LEVEL, DIALOGUE_PROFILES, SOCRATES_THINKING_LEVEL } from "../src/profiles";

// Fake ports stand in for portsOf(env): the faux endpoint needs no runtime env
// at all — mock mode routes everything to the faux provider (#583).
function fakePortsOf(): LlmEndpointPorts {
  return {
    mode: "mock",
    ai: null,
    ledger: null,
    keyedMembersOf: async () => [],
    keyOf: async () => null,
    recordKeyedUsage: async () => {},
    envSecretOf: () => undefined,
  };
}

function buildFauxEndpoint() {
  return createEndpoint(fakePortsOf());
}

// Registry fixture for the payload path: pi-durable needs the submit tool
// registered, with the same terminate-on-submit control the production
// report-submit tools return (the real registry lives in classroom).
const SUBMIT_TOOL = "submit_class_report";
function submitStubRegistry(): Registry {
  const registry = createRegistry();
  registry.install(
    defineExtension({
      name: "submit-stub",
      tools: [
        defineTool({
          name: SUBMIT_TOOL,
          description: "Submit the report as the final action (test stub).",
          parameters: { type: "object" },
          replay: "safe",
          async execute() {
            return { control: { terminate: true } };
          },
        }),
      ],
    }),
  );
  return registry;
}

// Runtime-guard probes deliberately bypass the typestate profile handles via a
// cast — the whole point is that the guard still fails loud (#593).
function forgedAs<T>(value: unknown): T {
  return value as T;
}

describe("dialogue profiles (#113: role definitions, models resolved by gateway)", () => {
  it("lookup profile table: role fields correct (zero model hardcode)", () => {
    expect(DIALOGUE_PROFILES.lookup.trafficClass).toBe("interactive");
    expect(DIALOGUE_PROFILES.lookup.maxTurns).toBe(3);
    expect(DIALOGUE_PROFILES.lookup.extensions).toContain("websearch");
    const json = JSON.stringify(DIALOGUE_PROFILES);
    expect(json).not.toMatch(/glm|claude|gpt|@cf\//i);
  });

  it("lookup instructions: real prompt asset wired (no placeholders)", () => {
    expect(DIALOGUE_PROFILES.lookup.instructions).toContain("term-lookup assistant");
    expect(DIALOGUE_PROFILES.lookup.instructions).not.toMatch(/\{\{/);
  });

  it("every dialogue profile pins its thinkingLevel — the product decision lives in the table, not in DO code (#122)", () => {
    expect(SOCRATES_THINKING_LEVEL).toBe("low");
    expect(DIALOGUE_PROFILES.lookup.thinkingLevel).toBe("high");
    expect(BTW_THINKING_LEVEL).toBe("high");
  });
});

describe("runProfile via the gateway faux endpoint (lookup profile)", () => {
  it("full path on faux — conversation created, submit, wait, text returned", async () => {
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
  }, 15_000);

  it("submitTool: faux tool call is extracted as payload (terminate round)", async () => {
    const endpoint = buildFauxEndpoint();
    const faux = endpoint.faux;
    if (!faux) throw new Error("faux endpoint expected in mock mode");
    const registry = submitStubRegistry();
    faux.setResponses([
      fauxAssistantMessage(
        [
          fauxToolCall(SUBMIT_TOOL, {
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
    const result = await runProfile(harness, endpoint, DIALOGUE_PROFILES.lookup, "## Roster: 1", null, {
      submitTool: SUBMIT_TOOL,
    });
    expect(result.kind).toBe("payload");
    if (result.kind !== "payload") return;
    expect(result.payload).toMatchObject({ overview: ["全班立場一致"] });
  }, 20_000);

  it("failure: a run without an answer settles as the failed variant, not an empty text (#593)", async () => {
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

  it("lifecycle: configure is single-shot and entries wait for the settled phase (#593)", async () => {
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

  it("an answered run whose answer carries no assistant text settles as failed, not empty text (#593)", async () => {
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

  it("whitespace-only assistant text settles as failed empty_answer, not text (#593)", async () => {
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
});
