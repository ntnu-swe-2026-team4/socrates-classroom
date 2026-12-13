import { LookupInputSchema, type TermExplanation } from "@socrates/contract";
import { fail } from "@socrates/lib";
import { enforceIpLimitByHeader } from "@socrates/lib/http";
import type { RestContext } from "@socrates/contract/orpc";
import { profileTextOf, runProfile } from "@socrates/agent/agents/profiles";
import { DIALOGUE_PROFILES, openDialogueHarness } from "../profiles";
import { lookupInput } from "../prompts/assemble";
import type { DialoguePorts } from "./ports";
import { callerOf, requireDialogueCaller } from "./ports";

function mockMarkdown(term: string, lang: string): string {
  if (lang === "en") return `**${term}** — a working definition for our dialogue, then back to the argument.`;
  if (lang === "es") return `**${term}** — definición provisional para el diálogo; volvamos al argumento.`;
  return `**${term}**——在對話中使用的定義（示例）。理解之後，我們回到論證本身。`;
}

/** Structural surface of the lookup implementer this module needs. */
interface LookupImplementer {
  lookup: {
    explain: { handler(h: (options: { input: unknown }) => unknown): unknown };
  };
}

export function registerDialogueLookup<I extends LookupImplementer>(
  implementer: I,
  ports: DialoguePorts,
  context: RestContext,
) {
  const explain = implementer.lookup.explain.handler(async ({ input }): Promise<TermExplanation> => {
    await requireDialogueCaller(context, ports);
    const parsed = LookupInputSchema.parse(input);
    await enforceIpLimitByHeader(ports.rateLimiter, ports.connectingIp, "lookup", 20);
    const caller = callerOf(context);
    if (ports.llm.LLM_PROVIDER === "mock") {
      context.resHeaders?.set("X-Socrates-Fallback", "mock");
      return { term: parsed.term, markdown: mockMarkdown(parsed.term, context.lang) };
    }
    if (!ports.llm.AI) fail(502, "llm_unavailable");
    let markdown = "";
    try {
      const { harness, endpoint } = await openDialogueHarness(ports.llm, "lookup");
      const result = await runProfile(
        harness,
        endpoint,
        DIALOGUE_PROFILES.lookup,
        lookupInput(parsed.term, context.lang),
        null,
        caller.kind === "guest" ? { platformOnly: true } : undefined,
      );
      markdown = profileTextOf(result).trim();
    } catch (error) {
      console.error("[lookup] pipeline failed", error instanceof Error ? error.name : typeof error);
      fail(502, "llm_unavailable");
    }
    if (!markdown) fail(502, "llm_unavailable");
    return { term: parsed.term, markdown };
  });

  return { explain: explain as ReturnType<I["lookup"]["explain"]["handler"]> };
}
