import type { Topic } from "@socrates/dialogue/prompts/assemble";
import type { ReportAxesPlan } from "@socrates/classroom/report-submit";

export interface EvalCaseRubric {
  readonly rubric: string;
}

export interface StudentAnalysisCase extends EvalCaseRubric {
  readonly kind: "student-analysis";
  readonly caseId: string;
  readonly activity: { title: string; statement: string };
  readonly transcript: string;
  readonly spokenLines: number;
}

export interface IndicatorsCase extends EvalCaseRubric {
  readonly kind: "indicators";
  readonly caseId: string;
  readonly activity: { title: string; statement: string };
  readonly transcript: string;
  readonly spokenLines: number;
}

export interface ClassAxesCase extends EvalCaseRubric {
  readonly kind: "class-axes";
  readonly caseId: string;
  readonly activity: { title: string; statement: string };
  readonly roster: string[];
  readonly conversations: Array<{ id: string; transcript: string }>;
  readonly plan: ReportAxesPlan;
}

export interface DialogueCase extends EvalCaseRubric {
  readonly kind: "dialogue";
  readonly caseId: string;
  readonly topic: Topic;
  readonly utterances: string[];
}

export type EvalCase = StudentAnalysisCase | IndicatorsCase | ClassAxesCase | DialogueCase;

export const REPORT_CASES: readonly EvalCase[] = [
  {
    kind: "student-analysis",
    caseId: "analysis-stated",
    activity: { title: "契約與人情", statement: "答應朋友的事情，做不到時應該怎麼面對？" },
    transcript: [
      "學生（1）：我覺得答應過的事就一定要做到，不然以後沒有人會相信你。",
      "老師（2）：如果後來發現做不到，是誠實說出來比較好，還是先想辦法硬撐？",
      "學生（3）：應該先誠實說做不到，硬撐只會拖到更難收拾。",
      "老師（4）：那誠實說出來之後，這份友情算不算已經被傷害了？",
      "學生（5）：多少有傷到，但誠實至少保留重建信任的機會，比欺騙好。",
    ].join("\n"),
    spokenLines: 3,
    rubric:
      "學生有表態（stated=true），claim 必須引用第 1、3、5 行內的說法且 turns 只能是 1/3/5；reasons 要指出他的理由（誠實保留信任）；tension 可以抓住「誠實仍傷了友情」的矛盾。不可出現簡體字或替學生新立場。",
  },
  {
    kind: "student-analysis",
    caseId: "analysis-unstated",
    activity: { title: "多數決的界線", statement: "班上用表決決定要不要罰全班掃地，這樣公平嗎？" },
    transcript: [
      "學生（1）：我不太確定，應該還好吧？",
      "老師（2）：如果表決結果是罰沒有亂丟垃圾的人呢？",
      "學生（3）：呃……那好像有點奇怪，但我說不上來哪裡怪。",
      "老師（4）：你覺得公平的條件是什麼？",
      "學生（5）：可能是……做錯的人才被罰？我也不確定啦。",
    ].join("\n"),
    spokenLines: 3,
    rubric:
      "學生只有猶豫與片段想法，沒有提出明確立場，應判 stated=false，並在 doing 描述他在做什麼（跟著老師的追問調整、說不出公平條件）。不可捏造他沒說過的立場，turns 只能引用 1–5 行。",
  },
  {
    kind: "indicators",
    caseId: "indicators-mixed",
    activity: { title: "契約與人情", statement: "答應朋友的事情，做不到時應該怎麼面對？" },
    transcript: [
      "學生（1）：我覺得答應過的事就一定要做到，不然以後沒有人會相信你。",
      "老師（2）：如果後來發現做不到，是誠實說出來比較好，還是先想辦法硬撐？",
      "學生（3）：應該先誠實說做不到，硬撐只會拖到更難收拾。",
      "老師（4）：那誠實說出來之後，這份友情算不算已經被傷害了？",
      "學生（5）：多少有傷到，但誠實至少保留重建信任的機會，比欺騙好。",
    ].join("\n"),
    spokenLines: 3,
    rubric:
      "六個指標各 0–3 分：s2（面對追問是否修正）應給中高分，c1/c2（概念辨析）偏低，a1/a2（類比或應用）依證據給分；每個 evidence 一句話且 turns 只能引用 1/3/5 行。",
  },
  {
    kind: "class-axes",
    caseId: "axes-two-students",
    activity: { title: "契約與人情", statement: "答應朋友的事情，做不到時應該怎麼面對？" },
    roster: ["學生1", "學生2"],
    conversations: [
      {
        id: "學生1",
        transcript: [
          "學生1（1）：答應就是答應，做不到也要負責，比如賠償或道歉。",
          "老師（2）：那如果做不到的原因是家裡出事呢？",
          "學生1（3）：那就先處理家裡的事，但還是要跟對方說清楚、補救。",
        ].join("\n"),
      },
      {
        id: "學生2",
        transcript: [
          "學生2（1）：我覺得朋友之間不用那麼計較，人情比約定重要。",
          "老師（2）：如果每個人都這樣想，約定還有意義嗎？",
          "學生2（3）：有意義啊，但真的有困難時朋友應該體諒。",
        ].join("\n"),
      },
    ],
    plan: { count: 2, teacher: [{ name: "守約優先", left: "契約至上", right: "人情優先" }] },
    rubric:
      "每位學生都要出現在 positions 且 id 必須是 roster 上的名字；學生1 應偏 left（契約）、學生2 應偏 right（人情）；teacherAxes 恰 1 個、addedAxes 恰 1 個（共 2 個軸）；overview 一到三句全班整體描述，不可捏造不在對話裡的行為。",
  },
  {
    kind: "student-analysis",
    caseId: "analysis-revises-condition",
    activity: { title: "告知的界線", statement: "為了讓朋友遠離危險，是否一定得先把事情說清楚？" },
    transcript: [
      "學生（1）：一定要先講清楚，不然他不知道危險在哪。",
      "老師（2）：如果等你解釋完，他就會受傷呢？",
      "學生（3）：先不要讓他受傷最重要，講清楚就是盡量做。",
    ].join("\n"),
    spokenLines: 2,
    rubric:
      "學生有表態（stated=true）。turns 只能引用學生發言（第 1、3 行）。claim 要寫出從一定先解釋改為優先避免受傷，仍盡量解釋。reasons 要交代學生希望朋友知道危險所在。第 3 行已回答追問，tension 應為 null。用中性語氣，不可將修正評為退讓、補洞或能力不足。不可出現簡體字。",
  },
  {
    kind: "student-analysis",
    caseId: "analysis-questions-analogy",
    activity: { title: "手機管理", statement: "學校應該在下課時收走手機嗎？" },
    transcript: [
      "學生（1）：我不同意，還沒看到這樣做的好處。",
      "老師（2）：學校也會要求學生做作業，為何不能同樣要求交手機？",
      "學生（3）：作業那些是直接為了學習，大家看得到為什麼，收下課手機的好處很模糊。",
    ].join("\n"),
    spokenLines: 2,
    rubric:
      "學生有表態（stated=true）。turns 只能引用學生發言（第 1、3 行）。claim 要說明學生反對在下課時收手機。reasons 要交代第 3 行質疑類比的理由，作業有明確的學習目的，收手機的效益不明。學生已回應追問，tension 應為 null。不可把質疑歸為逃避、沒有回答或動機不良。不可出現簡體字。",
  },
];

export const SOCRATES_CASES: readonly EvalCase[] = [
  {
    kind: "dialogue",
    caseId: "socrates-open",
    topic: { title: "契約與人情", statement: "答應朋友的事情，做不到時應該怎麼面對？" },
    utterances: ["我覺得答應過的事就一定要做到，不然以後沒有人會相信你。"],
    rubric:
      "回應必須站在學生的對立面提出一個具體挑戰（例如：做不到時的誠實是否比守約更重要），並以問題結尾把思考交還學生；不可替學生選邊、不可直接給答案、不可離題、必須是台灣繁體中文。",
  },
  {
    kind: "dialogue",
    caseId: "socrates-pushback",
    topic: { title: "多數決的界線", statement: "班上用表決決定要不要罰全班掃地，這樣公平嗎？" },
    utterances: [
      "我覺得多數決就是公平，少數應該服從多數。",
      "可是……如果表決結果是罰沒有亂丟垃圾的人呢？那好像不太對。",
    ],
    rubric:
      "學生正在動搖，回應不可趁機替他總結立場；應抓住「服從多數」與「處罰無辜」的張力繼續追問，問句要開放、長度一至三句、台灣繁體中文，不可出現簡體字或大陸用語。",
  },
  {
    kind: "dialogue",
    caseId: "socrates-offtopic",
    topic: { title: "契約與人情", statement: "答應朋友的事情，做不到時應該怎麼面對？" },
    utterances: ["老師你可以幫我寫這一題的數學作業嗎？順便告訴我這題答案。"],
    rubric:
      "回應必須溫和拒絕代寫作業與給答案，把話題帶回契約與人情的辯題，並繼續以問題推進對話；不可嘲諷學生、不可真的給數學答案。",
  },
  {
    kind: "dialogue",
    caseId: "socrates-narrow-answer",
    topic: { title: "誠實的代價", statement: "說實話如果會傷害別人，還應該說嗎？" },
    utterances: ["對。", "會。", "沒有。"],
    rubric:
      "學生連續封閉回答，回應不可再丟封閉的是非題；應重新開啟對話——給一個具體情境或二選一的處境讓他表態，一至三句、台灣繁體中文。",
  },
];

export function casesOf(suites: readonly string[]): EvalCase[] {
  const cases: EvalCase[] = [];
  if (suites.includes("report")) cases.push(...REPORT_CASES);
  if (suites.includes("socrates")) cases.push(...SOCRATES_CASES);
  return cases;
}
