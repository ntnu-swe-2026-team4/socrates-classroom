import { fauxProvider, normalizeContext } from "@earendil-works/pi-ai";
import { createModels } from "@earendil-works/pi-ai/models";
import { gatewayConfig } from "@socrates/gateway/gateway/config.gen";
import { createAI, type AISettings } from "agents/models/pi-ai";
import { describe, expect, it, vi } from "vitest";
import {
  modeRequestMessages,
  modeRequestOptions,
  SET_MODE_TOOL,
  withModeSelection,
} from "../src/extensions/socrates-mode";

const raw = normalizeContext({
  tools: [SET_MODE_TOOL],
  messages: [{ role: "user", content: "你好", timestamp: 1 }],
});

const selection = { ...raw, messages: [...modeRequestMessages(raw.messages, "zh")] };

describe("provider mode selection (#951)", () => {
  it.each(gatewayConfig.defaults.availability.filter((entry) => entry.provider === "workers-ai"))(
    "restricts the actual Workers AI request to one mode tool for $model",
    async ({ model: id }) => {
      if (!id) throw new Error("Workers AI requires a configured model");
      const run = vi.fn(async (_id: string, _payload: unknown) => new Response(null, { status: 400 }));
      const ai = createAI({ binding: { run }, id: "default" } as unknown as AISettings);
      const model = ai(id);
      const models = createModels();
      models.setProvider(ai.provider);
      const hook = vi.fn((payload: unknown) => payload);
      await withModeSelection(models).streamSimple(model, selection, { onPayload: hook }).result();
      expect(hook).toHaveBeenCalledOnce();
      expect(run).toHaveBeenCalledExactlyOnceWith(
        id,
        expect.objectContaining({
          tools: [expect.objectContaining({ function: expect.objectContaining({ name: "set_mode" }) })],
          tool_choice: { type: "function", function: { name: "set_mode" } },
        }),
        expect.anything(),
      );
    },
  );

  it("uses the resolved provider, respects other hooks and leaves auto-only Z.ai alone", async () => {
    const model = fauxProvider({ models: [{ id: "test" }] }).getModel();
    const body = { tools: [{ type: "function", function: { name: "set_mode" } }] };
    const options = modeRequestOptions(selection.messages, { onPayload: () => ({ ...body, temperature: 0.3 }) });
    const openRouter = { ...model, api: "openai-completions", provider: "openrouter" };
    const direct = { ...openRouter, provider: "zai" };
    expect(await options?.onPayload?.(body, openRouter)).toEqual({
      ...body,
      tool_choice: { type: "function", function: { name: "set_mode" } },
      temperature: 0.3,
    });
    expect(await options?.onPayload?.(body, direct)).toEqual({ ...body, temperature: 0.3 });
    expect(body).not.toHaveProperty("tool_choice");
    const veto = { ...body, tool_choice: "none" };
    const vetoed = modeRequestOptions(selection.messages, { onPayload: () => veto });
    expect(await vetoed?.onPayload?.(body, openRouter)).toBe(veto);
    const unrelated = { tools: [{ type: "function", function: { name: "report_violation" } }] };
    expect(await modeRequestOptions(selection.messages)?.onPayload?.(unrelated, openRouter)).toBe(unrelated);
  });

  it("does not force tool-disabled, legacy, completed, or unrelated requests", () => {
    const none = { toolChoice: "none" } as const;
    expect(modeRequestOptions(selection.messages, none)).toBe(none);
    expect(modeRequestOptions(raw.messages)).toBeUndefined();
    expect(modeRequestOptions(selection.messages.slice(1))).toBeUndefined();
    expect(
      modeRequestOptions([
        ...selection.messages,
        { role: "toolResult", toolCallId: "a", toolName: "set_mode", isError: false, timestamp: 2, content: [] },
      ]),
    ).toBeUndefined();
    const other = normalizeContext({
      tools: [{ ...SET_MODE_TOOL, name: "report_violation" }],
      messages: selection.messages.slice(1),
    });
    expect(modeRequestOptions(other.messages)).toBeUndefined();
  });
});
