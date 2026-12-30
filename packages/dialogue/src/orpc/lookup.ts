import { profileTextOf, runProfile } from "@socrates/agent/agents/profiles";
import { fail } from "@socrates/lib";
import { DIALOGUE_PROFILES, openDialogueHarness } from "../profiles";
import { lookupInput } from "../prompts/assemble";
import { requireDialogueCaller, type DialogueImplementer } from "./ports";

function mockMarkdown(term: string, lang: string): string {
  if (lang === "en") return `**${term}** — a working definition for our dialogue, then back to the argument.`;
  if (lang === "es") return `**${term}** — definición provisional para el diálogo; volvamos al argumento.`;
  if (lang === "ja") return `**${term}**——対話の中で使う仮の定義（サンプル）。確認したら、論証そのものに戻ります。`;
  if (lang === "de") return `**${term}** — eine Arbeitsdefinition für unseren Dialog, dann zurück zum Argument.`;
  if (lang === "fr") return `**${term}** — une définition de travail pour notre dialogue, puis revenons à l'argument.`;
  if (lang === "pt")
    return `**${term}** — uma definição de trabalho para o nosso diálogo; depois voltamos ao argumento.`;
  if (lang === "ko") return `**${term}** — 대화를 위한 임시 정의(예시)입니다. 확인한 뒤 논증으로 돌아갑니다.`;
  if (lang === "th") return `**${term}** — คำจำกัดความชั่วคราวสำหรับบทสนทนาของเรา แล้วกลับไปที่ข้อโต้แย้ง`;
  return `**${term}**——在對話中使用的定義（示例）。理解之後，我們回到論證本身。`;
}

export function registerDialogueLookup(implementer: DialogueImplementer) {
  const explain = implementer.lookup.explain.handler(async ({ input, context }) => {
    const ports = context.dialoguePorts;
    const caller = await requireDialogueCaller(context);
    if (ports.llm.LLM_PROVIDER === "mock") {
      context.resHeaders.set("X-Socrates-Fallback", "mock");
      return { term: input.term, markdown: mockMarkdown(input.term, context.lang) };
    }
    if (!ports.llm.AI) fail(502, "llm_unavailable");
    let markdown = "";
    try {
      const { harness, endpoint } = await openDialogueHarness(ports.llm, "lookup");
      const result = await runProfile(
        harness,
        endpoint,
        DIALOGUE_PROFILES.lookup,
        lookupInput(input.term, context.lang),
        null,
        caller.platformOnly ? { platformOnly: true } : undefined,
      );
      markdown = profileTextOf(result).trim();
    } catch (error) {
      console.error("[lookup] pipeline failed", error instanceof Error ? error.name : typeof error);
      fail(502, "llm_unavailable");
    }
    if (!markdown) fail(502, "llm_unavailable");
    return { term: input.term, markdown };
  });

  return { explain };
}
