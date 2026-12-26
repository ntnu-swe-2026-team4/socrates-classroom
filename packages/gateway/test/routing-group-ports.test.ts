import { describe, expect, it, vi } from "vitest";
import { fauxAssistantMessage } from "@earendil-works/pi-ai";
import { createEndpoint } from "../src/endpoint/adapter";
import type { LlmEndpointPorts } from "../src/endpoint/contract";

function endpointWithKeyedSpy() {
  const keyedMembersOf = vi.fn(async () => []);
  const ports: LlmEndpointPorts = {
    mode: "mock",
    keyedMembersOf,
    keyOf: async () => null,
    recordKeyedUsage: async () => {},
    envSecretOf: () => undefined,
  };
  return { endpoint: createEndpoint(ports), keyedMembersOf };
}

describe("routing group traffic-class wiring", () => {
  it("forwards the traffic class to keyedMembersOf for capacity and stream picks", async () => {
    const { endpoint, keyedMembersOf } = endpointWithKeyedSpy();
    await endpoint.capacityOf("u_teacher", "judgment");
    expect(keyedMembersOf).toHaveBeenLastCalledWith("u_teacher", "judgment");
    await endpoint.capacityOf("u_teacher", "batch");
    expect(keyedMembersOf).toHaveBeenLastCalledWith("u_teacher", "batch");
    keyedMembersOf.mockClear();
    endpoint.faux?.setResponses([fauxAssistantMessage("ok")]);
    await endpoint.models.completeSimple(endpoint.groupOf("u_teacher", "batch"), {
      messages: [{ role: "user", content: "hi", timestamp: 0 }],
    });
    expect(keyedMembersOf).toHaveBeenCalledWith("u_teacher", "batch");
    expect(keyedMembersOf).toHaveBeenCalledTimes(1);
    keyedMembersOf.mockClear();
    endpoint.faux?.setResponses([fauxAssistantMessage("ok")]);
    await endpoint.models.completeSimple(endpoint.groupOf("u_teacher", "judgment"), {
      messages: [{ role: "user", content: "hi", timestamp: 0 }],
    });
    expect(keyedMembersOf).toHaveBeenCalledWith("u_teacher", "judgment");
    expect(keyedMembersOf).toHaveBeenCalledTimes(1);
  });
});
