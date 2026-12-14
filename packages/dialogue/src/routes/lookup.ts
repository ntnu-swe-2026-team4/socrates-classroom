import { Hono } from "hono";
import { LookupInputSchema } from "@socrates/contract";
import { fail, langOf, rateLimit, validateJson } from "@socrates/lib";
import type { AppEnv } from "../env";
import { profileTextOf, runProfile } from "@socrates/agent/agents/profiles";
import { DIALOGUE_PROFILES, openDialogueHarness } from "../profiles";
import { lookupInput } from "../prompts/assemble";
import { dialogueCallerOf, guardDialogueCaller } from "./guest-guard";

function mockMarkdown(term: string, lang: string): string {
  if (lang === "en") return `**${term}** — a working definition for our dialogue, then back to the argument.`;
  if (lang === "es") return `**${term}** — definición provisional para el diálogo; volvamos al argumento.`;
  if (lang === "ja") return `**${term}**——対話の中で使う仮の定義（サンプル）。確認したら、論証そのものに戻ります。`;
  return `**${term}**——在對話中使用的定義（示例）。理解之後，我們回到論證本身。`;
}

export function lookupRoutes() {
  return new Hono<AppEnv>().post(
    "/lookup",
    guardDialogueCaller(),
    rateLimit("lookup", 20),
    validateJson(LookupInputSchema),
    async (c) => {
      const caller = dialogueCallerOf(c);
      const input = c.req.valid("json");
      const lang = c.get("lang");
      if (c.env.LLM_PROVIDER === "mock") {
        return c.json({ term: input.term, markdown: mockMarkdown(input.term, lang) }, 200, {
          "X-Socrates-Fallback": "mock",
        });
      }
      if (!c.env.AI) fail(502, "llm_unavailable");
      let markdown = "";
      try {
        const { harness, endpoint } = await openDialogueHarness(c.env, "lookup");
        const result = await runProfile(
          harness,
          endpoint,
          DIALOGUE_PROFILES.lookup,
          lookupInput(input.term, langOf(c)),
          null,
          caller.kind === "guest" ? { platformOnly: true } : undefined,
        );
        markdown = profileTextOf(result).trim();
      } catch (error) {
        console.error("[lookup] pipeline failed", error instanceof Error ? error.name : typeof error);
        fail(502, "llm_unavailable");
      }
      if (!markdown) fail(502, "llm_unavailable");
      return c.json({ term: input.term, markdown });
    },
  );
}
