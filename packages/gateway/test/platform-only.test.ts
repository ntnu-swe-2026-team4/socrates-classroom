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
