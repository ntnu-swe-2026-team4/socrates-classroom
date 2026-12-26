import { describe, expect, it } from "vitest";
import { SOCRATES_PROMPTS } from "../src/extensions/socrates";

const LANGS = ["zh", "en", "es"] as const;

type Lang = (typeof LANGS)[number];

interface ToneRules {
  reductioNeverDefault: RegExp[];
  reductioDefaultBanned: RegExp[];
  concessionAffirmed: RegExp[];
  revisionAcknowledged: RegExp[];
  replyBudget: RegExp[];
  moderateCases: RegExp[];
  notEveryTurnRebuts: RegExp[];
  everyTurnBanned: RegExp[];
  concreteAffirmation: RegExp[];
  emptyPraiseBanned: RegExp[];
  strategies: RegExp[];
  strategyNameHidden: RegExp[];
  strategyNameRevealedBanned: RegExp[];
}

const RULES: Record<Lang, ToneRules> = {
  zh: {
    reductioNeverDefault: [/沒有預設的模式/, /歸謬法（選用）/, /選用時機/],
    reductioDefaultBanned: [/本次對話使用的模式/, /歸謬法（預設）/],
    concessionAffirmed: [/學生讓步時，先肯定再繼續/, /肯定要具體，不可空泛/],
    revisionAcknowledged: [/先用一句話肯定他的修正/],
    replyBudget: [/每次最多提出一個問題/, /一般回覆不超過 150 字/],
    moderateCases: [/案例要貼近學生的日常經驗/, /不要連續堆疊極端、聳動的情境來施壓/],
    notEveryTurnRebuts: [/不必每一則回覆都反駁/, /以肯定或引導為主/],
    everyTurnBanned: [/每一則回覆都要對學生/],
    concreteAffirmation: [/肯定要具體：指出學生實際做到的事/, /適時肯定與引導/],
    emptyPraiseBanned: [/不用空泛的稱讚/],
    strategies: [/歸謬法/, /對立辯護/, /升高代價/],
    strategyNameHidden: [/反對策略的名稱/],
    strategyNameRevealedBanned: [/衝突模式/],
  },
  en: {
    reductioNeverDefault: [/There is no default mode/, /Reductio ad absurdum \(optional\)/, /When to use each/],
    reductioDefaultBanned: [/The mode used in this conversation/, /\(default\)/],
    concessionAffirmed: [
      /When the student concedes, affirm first, then continue/,
      /The affirmation must be concrete, never empty/,
    ],
    revisionAcknowledged: [/First acknowledge the revision in one sentence/],
    replyBudget: [/Ask at most one question per reply/, /Keep a normal reply under about 95 words/],
    moderateCases: [
      /Keep the case close to the student's everyday experience/,
      /never stack extreme or sensational scenarios/,
    ],
    notEveryTurnRebuts: [/not every reply has to be a rebuttal/, /affirmation or guidance/],
    everyTurnBanned: [/every reply must raise one challenge/],
    concreteAffirmation: [
      /Affirm specifically: point to what the student actually did/,
      /Affirm and guide at the right moments/,
    ],
    emptyPraiseBanned: [/Do not use empty praise/],
    strategies: [/Reductio ad absurdum/, /Opposing advocacy/, /Raising the stakes/],
    strategyNameHidden: [/the name of the strategy you are using/],
    strategyNameRevealedBanned: [/conflict mode/i],
  },
  es: {
    reductioNeverDefault: [
      /No hay un modo predeterminado/,
      /Reducción al absurdo \(opcional\)/,
      /Cuándo usar cada una/,
    ],
    reductioDefaultBanned: [/El modo que se usa en esta conversación/, /\(predeterminado\)/],
    concessionAffirmed: [
      /Cuando el estudiante cede, afirma primero y sigue/,
      /La afirmación debe ser concreta, nunca vacía/,
    ],
    revisionAcknowledged: [/Reconoce primero la revisión en una oración/],
    replyBudget: [/máximo una pregunta por respuesta/, /unas 105 palabras/],
    moderateCases: [
      /Mantén el caso cerca de la experiencia cotidiana/,
      /nunca acumules situaciones extremas o sensacionalistas/,
    ],
    notEveryTurnRebuts: [/no todas tus respuestas tienen que ser una refutación/, /afirmar o guiar/],
    everyTurnBanned: [/cada respuesta tuya debe plantear un desafío/],
    concreteAffirmation: [
      /Afirma de forma concreta: señala lo que el estudiante realmente hizo/,
      /Afirma y guía en el momento adecuado/,
    ],
    emptyPraiseBanned: [/No uses elogios vacíos/],
    strategies: [/Reducción al absurdo/, /Defensa de la postura contraria/, /Subir lo que está en juego/],
    strategyNameHidden: [/el nombre de la estrategia que estás usando/],
    strategyNameRevealedBanned: [/modo de confrontación/],
  },
};

interface PressureConsistency {
  extreme: RegExp;
  bounded: RegExp;
  blanketBan: RegExp;
  stakesOptional: RegExp;
  stakesInvitational: RegExp;
}

const PRESSURE: Record<Lang, PressureConsistency> = {
  zh: {
    extreme: /極端/,
    bounded: /單一面向|堆疊|聳動/,
    blanketBan: /不靠極端案例或連環反駁施壓/,
    stakesOptional: /升高代價（選用）/,
    stakesInvitational: /邀請學生沿著單一面向/,
  },
  en: {
    extreme: /extreme/i,
    bounded: /single dimension|one dimension|stack|sensational/i,
    blanketBan: /never apply pressure through extreme cases/,
    stakesOptional: /Raising the stakes \(optional\)/,
    stakesInvitational: /Invite the student to follow their own principle/,
  },
  es: {
    extreme: /extrem/i,
    bounded: /una sola dimensión|acumul|sensacionalista/i,
    blanketBan: /nunca presiones con casos extremos ni refutaciones en cadena/,
    stakesOptional: /Subir lo que está en juego \(opcional\)/,
    stakesInvitational: /Invita al estudiante a seguir su propio principio/,
  },
};

const SENTENCE_END = /(?<=[.!?。！？])/;

function caseInsensitive(pattern: RegExp): RegExp {
  return pattern.flags.includes("i") ? pattern : new RegExp(pattern.source, `${pattern.flags}i`);
}

function unboundedExtremeSentences(lang: Lang): string[] {
  const rules = PRESSURE[lang];
  return SOCRATES_PROMPTS[lang]
    .split(SENTENCE_END)
    .map((sentence) => sentence.trim())
    .filter((sentence) => caseInsensitive(rules.extreme).test(sentence))
    .filter((sentence) => !caseInsensitive(rules.bounded).test(sentence));
}

function assertPrompt(lang: Lang, patterns: RegExp[], present: boolean): void {
  for (const pattern of patterns) {
    const hit = caseInsensitive(pattern).test(SOCRATES_PROMPTS[lang]);
    expect(hit, `${lang}: /${pattern.source}/ must ${present ? "match" : "not match"}`).toBe(present);
  }
}

describe("socrates prompt tone (#807): fixed cases across zh/en/es", () => {
  for (const lang of LANGS) {
    const rules = RULES[lang];

    it(`${lang}: case "no principle stated yet" — reductio is a chosen strategy, never the conversation default`, () => {
      assertPrompt(lang, rules.reductioNeverDefault, true);
      assertPrompt(lang, rules.reductioDefaultBanned, false);
      assertPrompt(lang, rules.strategies, true);
    });

    it(`${lang}: case "student concedes a point" — the reply affirms the concession before pressing what remains`, () => {
      assertPrompt(lang, rules.concessionAffirmed, true);
    });

    it(`${lang}: case "student revises their position well" — the revision is acknowledged, then opposed anew`, () => {
      assertPrompt(lang, rules.revisionAcknowledged, true);
    });

    it(`${lang}: case "normal reply budget" — one question and a bounded length at most`, () => {
      assertPrompt(lang, rules.replyBudget, true);
    });

    it(`${lang}: case "extreme reductio scenario" — cases stay near everyday experience without stacking pressure`, () => {
      assertPrompt(lang, rules.moderateCases, true);
    });

    it(`${lang}: case "student argues well" — challenge no longer every turn, affirmation is concrete, flattery stays banned`, () => {
      assertPrompt(lang, rules.notEveryTurnRebuts, true);
      assertPrompt(lang, rules.everyTurnBanned, false);
      assertPrompt(lang, rules.concreteAffirmation, true);
      assertPrompt(lang, rules.emptyPraiseBanned, true);
    });

    it(`${lang}: case "student asks what mode this is" — the strategy name stays hidden`, () => {
      assertPrompt(lang, rules.strategyNameHidden, true);
      assertPrompt(lang, rules.strategyNameRevealedBanned, false);
    });

    it(`${lang}: case "principle followed to its edge" — the top-level pressure rule and Step 5 agree`, () => {
      expect(
        unboundedExtremeSentences(lang),
        `${lang}: a sentence may mention an extreme case only together with its boundary (one dimension at a time, never stacked sensational scenarios)`,
      ).toEqual([]);
      assertPrompt(lang, [PRESSURE[lang].blanketBan], false);
      assertPrompt(lang, [PRESSURE[lang].stakesOptional, PRESSURE[lang].stakesInvitational], true);
    });
  }
});
