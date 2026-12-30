import type { Extension } from "@earendil-works/pi-durable";
import type { DialogueGuidance, Lang } from "@socrates/contract";
import type { LangSource } from "./socrates";
import ABSOLUTIST_ZH from "../prompts/guidance/absolutist.md?raw";
import ABSOLUTIST_EN from "../prompts/guidance/absolutist.en.md?raw";
import ABSOLUTIST_ES from "../prompts/guidance/absolutist.es.md?raw";
import ABSOLUTIST_JA from "../prompts/guidance/absolutist.ja.md?raw";
import ABSOLUTIST_DE from "../prompts/guidance/absolutist.de.md?raw";
import ABSOLUTIST_FR from "../prompts/guidance/absolutist.fr.md?raw";
import ABSOLUTIST_PT from "../prompts/guidance/absolutist.pt.md?raw";
import ABSOLUTIST_KO from "../prompts/guidance/absolutist.ko.md?raw";
import ABSOLUTIST_TH from "../prompts/guidance/absolutist.th.md?raw";
import MULTIPLIST_ZH from "../prompts/guidance/multiplist.md?raw";
import MULTIPLIST_EN from "../prompts/guidance/multiplist.en.md?raw";
import MULTIPLIST_ES from "../prompts/guidance/multiplist.es.md?raw";
import MULTIPLIST_JA from "../prompts/guidance/multiplist.ja.md?raw";
import MULTIPLIST_DE from "../prompts/guidance/multiplist.de.md?raw";
import MULTIPLIST_FR from "../prompts/guidance/multiplist.fr.md?raw";
import MULTIPLIST_PT from "../prompts/guidance/multiplist.pt.md?raw";
import MULTIPLIST_KO from "../prompts/guidance/multiplist.ko.md?raw";
import MULTIPLIST_TH from "../prompts/guidance/multiplist.th.md?raw";
import EVALUATIVIST_ZH from "../prompts/guidance/evaluativist.md?raw";
import EVALUATIVIST_EN from "../prompts/guidance/evaluativist.en.md?raw";
import EVALUATIVIST_ES from "../prompts/guidance/evaluativist.es.md?raw";
import EVALUATIVIST_JA from "../prompts/guidance/evaluativist.ja.md?raw";
import EVALUATIVIST_DE from "../prompts/guidance/evaluativist.de.md?raw";
import EVALUATIVIST_FR from "../prompts/guidance/evaluativist.fr.md?raw";
import EVALUATIVIST_PT from "../prompts/guidance/evaluativist.pt.md?raw";
import EVALUATIVIST_KO from "../prompts/guidance/evaluativist.ko.md?raw";
import EVALUATIVIST_TH from "../prompts/guidance/evaluativist.th.md?raw";

export const GUIDANCE_PROMPTS: Record<DialogueGuidance, Record<Lang, string>> = {
  absolutist: {
    zh: ABSOLUTIST_ZH.trim(),
    en: ABSOLUTIST_EN.trim(),
    es: ABSOLUTIST_ES.trim(),
    ja: ABSOLUTIST_JA.trim(),
    de: ABSOLUTIST_DE.trim(),
    fr: ABSOLUTIST_FR.trim(),
    pt: ABSOLUTIST_PT.trim(),
    ko: ABSOLUTIST_KO.trim(),
    th: ABSOLUTIST_TH.trim(),
  },
  multiplist: {
    zh: MULTIPLIST_ZH.trim(),
    en: MULTIPLIST_EN.trim(),
    es: MULTIPLIST_ES.trim(),
    ja: MULTIPLIST_JA.trim(),
    de: MULTIPLIST_DE.trim(),
    fr: MULTIPLIST_FR.trim(),
    pt: MULTIPLIST_PT.trim(),
    ko: MULTIPLIST_KO.trim(),
    th: MULTIPLIST_TH.trim(),
  },
  evaluativist: {
    zh: EVALUATIVIST_ZH.trim(),
    en: EVALUATIVIST_EN.trim(),
    es: EVALUATIVIST_ES.trim(),
    ja: EVALUATIVIST_JA.trim(),
    de: EVALUATIVIST_DE.trim(),
    fr: EVALUATIVIST_FR.trim(),
    pt: EVALUATIVIST_PT.trim(),
    ko: EVALUATIVIST_KO.trim(),
    th: EVALUATIVIST_TH.trim(),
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
