import { describe, expect, it, vi } from "vitest";
import { fauxAssistantMessage, fauxProvider } from "@earendil-works/pi-ai";
import { createEndpoint, groupModelIdOf, parseGroupModelId, registerTestProvider } from "../src/endpoint/adapter";
import type { LlmEndpointPorts, LlmKeyedMember } from "../src/endpoint/contract";

function portsWithKeyedLegs(legs: readonly LlmKeyedMember[]): {
  ports: LlmEndpointPorts;
  keyedMembersOf: ReturnType<typeof vi.fn>;
  keyOf: ReturnType<typeof vi.fn>;
  recordKeyedUsage: ReturnType<typeof vi.fn>;
} {
  const keyedMembersOf = vi.fn(async () => legs);
  const keyOf = vi.fn(async () => "sk-secret-byok");
  const recordKeyedUsage = vi.fn(async () => {});
  return {
    ports: {
      mode: "mock",
      keyedMembersOf,
      keyOf,
      recordKeyedUsage,
      envSecretOf: () => undefined,
    },
    keyedMembersOf,
    keyOf,
    recordKeyedUsage,
  };
}

describe("keyed member discovery", () => {
  it.each(["interactive", "judgment"] as const)(
    "uses the platform for a failed %s lookup and retries on the next turn",
    async (trafficClass) => {
      const { ports, keyedMembersOf, keyOf, recordKeyedUsage } = portsWithKeyedLegs([
        {
          provider: "byok-test",
          model: "byok-model",
          credential: "teacher:u_teacher",
          maxConcurrency: 4,
          providerMaxConcurrency: null,
          priority: 0,
          rpmLimit: null,
          estimatedCostUsd: 0,
        },
      ]);
      keyedMembersOf.mockRejectedValueOnce(new Error("D1 unavailable"));
      const endpoint = createEndpoint(ports);
      const byok = fauxProvider({ provider: "byok-test", models: [{ id: "byok-model" }] });
      byok.setResponses([fauxAssistantMessage("recovered")]);
      registerTestProvider(endpoint, byok.provider);
      endpoint.faux?.setResponses([fauxAssistantMessage("fallback")]);
      const model = endpoint.groupOf("u_teacher", trafficClass);
      const turn = () =>
        endpoint.models.completeSimple(model, {
          messages: [{ role: "user", content: "hi", timestamp: Date.now() }],
        });
      expect((await turn()).content).toEqual([{ type: "text", text: "fallback" }]);
      expect(keyOf).not.toHaveBeenCalled();
      expect(recordKeyedUsage).not.toHaveBeenCalled();
      expect(keyedMembersOf).toHaveBeenNthCalledWith(1, "u_teacher", trafficClass);
      expect((await turn()).content).toEqual([{ type: "text", text: "recovered" }]);
      expect(keyOf).toHaveBeenCalledWith({ provider: "byok-test", credential: "teacher:u_teacher" });
      expect(keyedMembersOf).toHaveBeenNthCalledWith(2, "u_teacher", trafficClass);
    },
  );

  it("does not advertise keyed capacity when the pool lookup fails", async () => {
    const { ports, keyedMembersOf } = portsWithKeyedLegs([]);
    keyedMembersOf.mockRejectedValueOnce(new Error("D1 unavailable"));
    await expect(createEndpoint(ports).capacityOf("u_teacher", "batch")).resolves.toBe(0);
    expect(keyedMembersOf).toHaveBeenCalledWith("u_teacher", "batch");
  });
});

describe("platform-only gateway scope (guest BYOK guardrail)", () => {
  it("encodes and parses platform-only group model ids ignoring any teacherId", () => {
    expect(groupModelIdOf(null, "interactive", { platformOnly: true })).toBe("platform:interactive");
    expect(groupModelIdOf("u_teacher", "interactive", { platformOnly: true })).toBe("platform:interactive");
    expect(parseGroupModelId("platform:interactive")).toEqual({
      teacherId: null,
      trafficClass: "interactive",
      platformOnly: true,
    });
    expect(parseGroupModelId("platform:unknown")).toBeNull();
  });

  it("never queries keyedMembersOf, keyOf, or recordKeyedUsage when platformOnly is set", async () => {
    const byokLeg: LlmKeyedMember = {
      provider: "byok-test",
      model: "byok-model",
      credential: "teacher:u_teacher",
      maxConcurrency: 4,
      providerMaxConcurrency: null,
      priority: 0,
      rpmLimit: null,
      estimatedCostUsd: 0,
    };
    const { ports, keyedMembersOf, keyOf, recordKeyedUsage } = portsWithKeyedLegs([byokLeg]);
    const endpoint = createEndpoint(ports);
    const byokFaux = fauxProvider({ provider: "byok-test", models: [{ id: "byok-model" }] });
    byokFaux.setResponses([fauxAssistantMessage("from-byok")]);
    registerTestProvider(endpoint, byokFaux.provider);
    endpoint.faux?.setResponses([fauxAssistantMessage("from-platform")]);

    const platformModel = endpoint.groupOf("u_teacher", "interactive", { platformOnly: true });
    expect(platformModel.id).toBe("platform:interactive");

    const reply = await endpoint.models.completeSimple(platformModel, {
      messages: [{ role: "user", content: "hi", timestamp: Date.now() }],
    });
    expect(reply.content).toEqual([{ type: "text", text: "from-platform" }]);
    expect(keyedMembersOf).not.toHaveBeenCalled();
    expect(keyOf).not.toHaveBeenCalled();
    expect(recordKeyedUsage).not.toHaveBeenCalled();
  });
});
