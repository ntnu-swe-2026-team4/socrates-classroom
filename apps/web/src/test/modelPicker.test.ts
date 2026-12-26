import { describe, expect, it } from "vitest";
import { modelCandidates, type ModelOption } from "@/lib/modelPicker";

const catalog: ModelOption[] = [
  { id: "z-ai/glm-4.7-flash", name: "GLM-4.7 Flash" },
  { id: "z-ai/glm-5.3", name: "GLM-5.3" },
  { id: "openai/gpt-5.2", name: "GPT-5.2" },
  { id: "anthropic/claude-opus-4.6", name: "Claude Opus 4.6" },
];

const ids = (candidates: ModelOption[]) => candidates.map((model) => model.id);

describe("modelCandidates", () => {
  it("lists every catalog option before any query is typed", () => {
    expect(ids(modelCandidates(catalog, new Set(), ""))).toEqual([
      "z-ai/glm-4.7-flash",
      "z-ai/glm-5.3",
      "openai/gpt-5.2",
      "anthropic/claude-opus-4.6",
    ]);
  });

  it("keeps the pre-query list untruncated for large catalogs", () => {
    const large: ModelOption[] = Array.from({ length: 60 }, (_, index) => ({
      id: `provider/model-${index}`,
      name: `Model ${index}`,
    }));
    expect(modelCandidates(large, new Set(), "")).toHaveLength(60);
  });

  it("never offers a model the key already owns, with or without a query", () => {
    const owned = new Set(["z-ai/glm-4.7-flash"]);
    expect(ids(modelCandidates(catalog, owned, ""))).toEqual([
      "z-ai/glm-5.3",
      "openai/gpt-5.2",
      "anthropic/claude-opus-4.6",
    ]);
    expect(ids(modelCandidates(catalog, owned, "glm"))).toEqual(["z-ai/glm-5.3"]);
    expect(ids(modelCandidates(catalog, owned, "GLM-4.7"))).toEqual([]);
  });

  it("matches queries against the model id and the display name, case-insensitively", () => {
    expect(ids(modelCandidates(catalog, new Set(), "GPT"))).toEqual(["openai/gpt-5.2"]);
    expect(ids(modelCandidates(catalog, new Set(), "claude opus"))).toEqual(["anthropic/claude-opus-4.6"]);
    expect(ids(modelCandidates(catalog, new Set(), "FLASH"))).toEqual(["z-ai/glm-4.7-flash"]);
    expect(ids(modelCandidates(catalog, new Set(), "z-ai/"))).toEqual(["z-ai/glm-4.7-flash", "z-ai/glm-5.3"]);
  });

  it("treats a whitespace-only query as no query at all", () => {
    expect(ids(modelCandidates(catalog, new Set(), "   "))).toEqual([
      "z-ai/glm-4.7-flash",
      "z-ai/glm-5.3",
      "openai/gpt-5.2",
      "anthropic/claude-opus-4.6",
    ]);
  });

  it("returns nothing when the query matches no catalog option", () => {
    expect(modelCandidates(catalog, new Set(), "gemini")).toEqual([]);
  });

  it("returns nothing for an empty catalog", () => {
    expect(modelCandidates([], new Set(), "")).toEqual([]);
    expect(modelCandidates([], new Set(), "glm")).toEqual([]);
  });
});
