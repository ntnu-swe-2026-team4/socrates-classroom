import type { Extension } from "@earendil-works/pi-durable";
import type { DialogueGuidance, Lang } from "@socrates/contract";
import type { LangSource } from "./socrates";
import ABSOLUTIST_ZH from "../prompts/guidance/absolutist.md?raw";
import ABSOLUTIST_EN from "../prompts/guidance/absolutist.en.md?raw";
import ABSOLUTIST_ES from "../prompts/guidance/absolutist.es.md?raw";
import ABSOLUTIST_JA from "../prompts/guidance/absolutist.ja.md?raw";
import MULTIPLIST_ZH from "../prompts/guidance/multiplist.md?raw";
import MULTIPLIST_EN from "../prompts/guidance/multiplist.en.md?raw";
import MULTIPLIST_ES from "../prompts/guidance/multiplist.es.md?raw";
import MULTIPLIST_JA from "../prompts/guidance/multiplist.ja.md?raw";
import EVALUATIVIST_ZH from "../prompts/guidance/evaluativist.md?raw";
import EVALUATIVIST_EN from "../prompts/guidance/evaluativist.en.md?raw";
import EVALUATIVIST_ES from "../prompts/guidance/evaluativist.es.md?raw";
import EVALUATIVIST_JA from "../prompts/guidance/evaluativist.ja.md?raw";

export const GUIDANCE_PROMPTS: Record<DialogueGuidance, Record<Lang, string>> = {
  absolutist: {
    zh: ABSOLUTIST_ZH.trim(),
    en: ABSOLUTIST_EN.trim(),
    es: ABSOLUTIST_ES.trim(),
    ja: ABSOLUTIST_JA.trim(),
  },
  multiplist: {
    zh: MULTIPLIST_ZH.trim(),
    en: MULTIPLIST_EN.trim(),
    es: MULTIPLIST_ES.trim(),
    ja: MULTIPLIST_JA.trim(),
  },
  evaluativist: {
    zh: EVALUATIVIST_ZH.trim(),
    en: EVALUATIVIST_EN.trim(),
    es: EVALUATIVIST_ES.trim(),
    ja: EVALUATIVIST_JA.trim(),
  },
};

export type GuidanceSource = () => Promise<DialogueGuidance | undefined>;

export function guidanceExtension(langOf: LangSource, guidanceOf: GuidanceSource): Extension {
  return {
    name: "dialogue-guidance",
    sections: [
      {
        key: "dialogue-guidance",
        render: async () => {
          const level = await guidanceOf();
          return level ? GUIDANCE_PROMPTS[level][await langOf()] : undefined;
        },
        tag: false,
      },
    ],
  };
}
