import { defineEntry, defineExtension, defineTool, type Entry } from "@earendil-works/pi-durable";
import { obj } from "@earendil-works/pi-schema";
import { conclusionToolReply } from "../prompts/assemble";

export const CONCLUSION_PROPOSED_KIND = "app.conclusion_proposed";
export const CONCLUDED_KIND = "app.concluded";

export const ConclusionProposedEntry: Entry<{ [key: string]: never }> = defineEntry(CONCLUSION_PROPOSED_KIND);
export const ConcludedEntry: Entry<{ [key: string]: never }> = defineEntry(CONCLUDED_KIND);

export function createProposeConclusionTool() {
  return defineTool({
    name: "propose_conclusion",
    description:
      "Offer the student a button that ends this discussion. Call it once, at the final step of wrapping up, in the same reply that leaves the student one open question. It does not end anything by itself: the button stays until the student presses it, and only then does the discussion end.",
    parameters: obj({}),
    replay: "safe",
    async execute(_args, api, context) {
      const recorded = await api.memo<boolean>("conclusion_proposed", context);
      if (!recorded) {
        const handle = await api.conversation(api.conversationId, context);
        if (handle) {
          await api.commit(async (tx) => {
            await handle.submit(tx, { type: "write", entry: { kind: CONCLUSION_PROPOSED_KIND, data: {} } });
          }, context);
        }
        await api.memo("conclusion_proposed", true, context);
      }
      return { output: [{ type: "text" as const, text: conclusionToolReply() }] };
    },
  });
}

export function conclusionExtension() {
  return defineExtension({ name: "conclusion", tools: [createProposeConclusionTool()] });
}
