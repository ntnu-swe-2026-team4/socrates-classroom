import { type Lang, type SoloTopicId, SoloTopicIdSchema } from "@socrates/contract";
import type { Topic } from "./prompts/assemble";

export const SOLO_TOPICS: Record<SoloTopicId, Record<Lang, Topic>> = {
  effort: {
    zh: { title: "努力就一定會有回報嗎？", statement: "只要夠努力，就一定會得到相應的回報。" },
    en: {
      title: "Does effort always pay off?",
      statement: "If you work hard enough, you will always be rewarded accordingly.",
    },
    es: {
      title: "¿El esfuerzo siempre se recompensa?",
      statement: "Si te esfuerzas lo suficiente, siempre obtendrás la recompensa que corresponde.",
    },
  },
  freedom: {
    zh: { title: "自由的界線在哪裡？", statement: "一個人想做什麼都可以，只要不傷害到別人。" },
    en: {
      title: "Where are the limits of freedom?",
      statement: "People should be free to do whatever they want, as long as they do not harm others.",
    },
    es: {
      title: "¿Dónde están los límites de la libertad?",
      statement: "Cada persona debería ser libre de hacer lo que quiera, siempre que no perjudique a otros.",
    },
  },
  report_friend: {
    zh: {
      title: "朋友犯錯，我該不該檢舉？",
      statement: "你發現好朋友做了違反規定的事；你可以向老師或有關單位檢舉，但這可能會毀掉你們的友誼。你會檢舉嗎？",
    },
    en: {
      title: "Should I report a friend who did wrong?",
      statement:
        "You find out that a close friend has broken a rule. You could report it to a teacher or the authorities, but doing so might end your friendship. Would you report it?",
    },
    es: {
      title: "¿Debo denunciar a un amigo que hizo algo mal?",
      statement:
        "Descubres que un buen amigo ha roto una norma. Podrías denunciarlo ante un profesor o las autoridades, pero eso podría acabar con su amistad. ¿Lo denunciarías?",
    },
  },
};

export function parseSoloTopicId(stored: unknown): SoloTopicId | null {
  const parsed = SoloTopicIdSchema.safeParse(stored);
  return parsed.success ? parsed.data : null;
}

export function soloTopic(id: SoloTopicId | null, lang: Lang): Topic | null {
  return id === null ? null : SOLO_TOPICS[id][lang];
}
