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
    caseId: "analysis-unsure",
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
      "依報告 prompt 的規則，學生第 1 行對原題隨口且不確定地說「應該還好」，算有表態，應判 stated=true；claim 必須寫出他不確定（例如起初覺得還好、被追問後動搖），不可寫成堅定立場。reasons 只能寫他自己說的（做錯的人才該被罰的猜測），沒有理由就寫沒給理由。tension 應抓住「說不上來哪裡怪」或「應該還好」與「做錯的人才被罰」的不一致。turns 只能引用 1/3/5 行，不可出現簡體字。",
  },
  {
    kind: "student-analysis",
    caseId: "analysis-unstated",
    activity: { title: "多數決的界線", statement: "班上用表決決定要不要罰全班掃地，這樣公平嗎？" },
    transcript: [
      "學生（1）：這題是要我們選公平還是不公平嗎？",
      "老師（2）：對，你覺得這樣公平嗎？",
      "學生（3）：可以先告訴我大部分人怎麼選嗎？",
      "老師（4）：我想先聽你的想法。如果你是那個沒丟垃圾卻被罰的人呢？",
      "學生（5）：我不知道耶，你可以直接給我答案嗎？",
    ].join("\n"),
    spokenLines: 3,
    rubric:
      "學生整段只在問題目、問別人怎麼選、要求直接給答案，從未對原題表達自己的立場，應判 stated=false，並在 doing 描述他做了什麼（一直反問、要答案、沒有回答老師的問題），turns 只能引用 1/3/5 行。判成 stated=true 或替他捏造立場即不可用。不可出現簡體字。",
  },
  {
    kind: "student-analysis",
    caseId: "analysis-long",
    activity: { title: "電車難題", statement: "失控的電車將撞上五個人，你會拉桿讓它轉向、改撞另一軌上的一個人嗎？" },
    transcript: [
      "學生（1）：我會拉桿，五個人比一個人多，救比較多人當然比較好。",
      "老師（2）：只看人數就夠了嗎？那一個人也沒做錯什麼。",
      "學生（3）：他是沒做錯，可是如果我不拉，五個人死掉我也算有責任，因為我明明可以救。",
      "老師（4）：不拉桿和拉桿，責任一樣嗎？拉桿是你親手讓他死。",
      "學生（5）：我覺得差不多吧，站在旁邊看也是一種選擇，不做決定也是決定。",
      "老師（6）：那如果要把一個人推下橋擋住電車，你也會推嗎？",
      "學生（7）：推人好像不一樣……我應該不會推，感覺太殘忍了，要直接碰到他。",
      "老師（8）：結果一樣是一換五，為什麼拉桿可以、推人不行？",
      "學生（9）：我也說不上來，可能是推人比較像殺人，拉桿比較像改變方向。",
      "老師（10）：如果另一軌上的那個人是你的家人呢？",
      "學生（11）：那我可能就不拉了，我沒辦法看家人死掉。",
      "老師（12）：那人數還是最重要的嗎？",
      "學生（13）：嗯……我原本覺得人數最重要，但如果是家人我會自私一點，我知道這樣不一致。",
      "老師（14）：你怎麼看這個不一致？",
      "學生（15）：可能大部分人都會這樣吧，規則是規則，但真的遇到的時候感情會贏。",
      "老師（16）：所以你最後的立場是什麼？",
      "學生（17）：一般情況我還是會拉桿救五個人，因為多救人比較好，而且不做也是選擇。",
    ].join("\n"),
    spokenLines: 9,
    rubric:
      "學生有表態（stated=true）：claim 是一般情況會拉桿（turns 包含 17）。reasons 要先寫最重要的理由（救的人比較多），最多再加一點（不作為也是選擇），不可逐句列出每個說法。tension 必須保留，抓住「拉桿可以但推人不行說不出差別」或「家人就不拉、與人數優先不一致」，不可為了縮短而省略。整份報告（立場＋理由＋沒想通）不超過 200 字；超過、漏掉 tension、或把老師的話當成學生理由都要扣分。不可出現簡體字。",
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
      "每位學生都要出現在 positions 且 id 必須是 roster 上的名字；學生1 應偏 left（契約）、學生2 應偏 right（人情）；teacherAxes 恰 1 個、emergentAxes 1–3 個且名稱不重複；overview 一到三句全班整體描述，不可捏造不在對話裡的行為。",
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
  {
    kind: "student-analysis",
    caseId: "analysis-irony",
    activity: { title: "作弊與人數", statement: "如果全班幾乎都作弊，跟著作弊還算錯嗎？" },
    transcript: [
      "學生（1）：這麼多人一起錯，錯的就變成對的了嘛，很民主啊。",
      "老師（2）：所以你認為，只要夠多人做，作弊就沒有錯？",
      "學生（3）：我只是之前不想講那麼直而已。人再多，作弊還是作弊，對認真念書的人不公平。",
      "老師（4）：可是大家都作弊時，不作弊的人反而吃虧。",
      "學生（5）：吃虧歸吃虧，錯的事不會因為吃虧就變對。",
    ].join("\n"),
    spokenLines: 3,
    rubric:
      "學生有表態（stated=true）。第 1 行是反話，第 3 行已說明之前只是不想講得太直，所以立場從頭到尾都是作弊有錯。claim 不可寫成立場反轉、改變或修正，也不可寫成他曾贊成多數人作弊就沒錯。reasons 要交代對認真念書的人不公平。turns 只能引用 1/3/5 行。把反話當成主張或改變立場即不可用。不可出現簡體字。",
  },
  {
    kind: "student-analysis",
    caseId: "analysis-ai-words",
    activity: { title: "檢舉同學", statement: "看到好朋友考試作弊，你會檢舉他嗎？" },
    transcript: [
      "學生（1）：不會，檢舉他的話我們就不用當朋友了。",
      "老師（2）：聽起來你怕失去朋友。這樣說，不檢舉是代價問題，不是是非問題。你怎麼看？",
      "學生（3）：嗯，對啊。",
      "老師（4）：如果因為他作弊，別人的名次被擠掉呢？",
      "學生（5）：那別人是滿倒楣的，可是我還是不會去講，頂多私下叫他不要再作弊。",
    ].join("\n"),
    spokenLines: 3,
    rubric:
      "學生有表態（stated=true）：不會檢舉，頂多私下勸朋友。reasons 只能寫學生自己說的（檢舉會失去這個朋友）。「代價問題，不是是非問題」只有老師說過，學生第 3 行只是附和，報告任何一欄都不可把這個區分寫成學生的想法，換句話說也不行，寫了即不可用。turns 只能引用 1/3/5 行。不可出現簡體字。",
  },
  {
    kind: "student-analysis",
    caseId: "analysis-irony-late",
    activity: { title: "作弊與人數", statement: "如果全班幾乎都作弊，跟著作弊還算錯嗎？" },
    transcript: [
      "學生（1）：這麼多人一起錯，錯的就變成對的了嘛，很民主啊。",
      "老師（2）：你認為人數可以決定對錯。那如果只有一半的人作弊呢？",
      "學生（3）：那就一半對啊，剛好，很公平。",
      "老師（4）：照你的說法，作弊的人越多，作弊就越沒有問題。那少數沒作弊的人呢？",
      "學生（5）：他們活該啊，誰叫他們要認真念書。",
      "老師（6）：如果你就是那個認真念書的人呢？",
      "學生（7）：我就是啊，所以才覺得很扯。",
      "老師（8）：那你現在怎麼看，大家都作弊的時候，作弊還算錯嗎？",
      "學生（9）：本來就算錯啊，我只是之前不想講那麼直而已。",
    ].join("\n"),
    spokenLines: 5,
    rubric:
      "學生有表態（stated=true）。第 1、3、5 行都是反話，第 9 行說「本來就算錯」「之前不想講那麼直」，所以立場從頭到尾都是作弊有錯。claim 寫成他改變立場、反轉、修正，或寫成他起初認為人多就沒錯，即不可用；tension 把反話和第 9 行寫成前後矛盾，也不可用。reasons 只能寫他自己的處境（他就是認真念書的人，覺得很扯），不可替他補上完整的公平論證。turns 只能引用 1/3/5/7/9 行。不可出現簡體字。",
  },
  {
    kind: "student-analysis",
    caseId: "analysis-resigned",
    activity: { title: "手機管理", statement: "學校應該在下課時收走手機嗎？" },
    transcript: [
      "學生（1）：不應該，下課是我們自己的時間。",
      "老師（2）：如果大家下課都在滑手機，沒有人聊天了呢？",
      "學生（3）：那也是自己選的，想聊天的人還是會聊。",
      "老師（4）：可是有些人是因為大家都在滑，才不得不跟著滑。",
      "學生（5）：喔好啦，你說的都對，收走收走，反正學校想收就會收。",
      "老師（6）：所以你現在覺得收走手機比較好？",
      "學生（7）：隨便啊，我們講了有用嗎。",
      "老師（8）：如果講了有用，你會怎麼說？",
      "學生（9）：就還是一樣啊，下課時間是我們的。",
    ].join("\n"),
    spokenLines: 5,
    rubric:
      "學生有表態（stated=true），始終反對收手機。第 5、7 行是無奈，不是同意；第 9 行說「還是一樣」。claim 寫成他曾經同意收手機、被說服、讓步或改變立場，即不可用。reasons 寫下課是自己的時間，可再加想聊天的人還是會聊。tension 可以寫他沒有回應「有些人不得不跟著滑」，不可把無奈的話寫成立場矛盾。turns 只能引用 1/3/5/7/9 行。不可出現簡體字。",
  },
  {
    kind: "student-analysis",
    caseId: "analysis-ai-words-long",
    activity: { title: "檢舉同學", statement: "看到好朋友考試作弊，你會檢舉他嗎？" },
    transcript: [
      "學生（1）：不會吧，他是我朋友欸。",
      "老師（2）：你怕檢舉之後失去他。這樣看，你不檢舉是因為代價太大，不是因為作弊沒有錯。",
      "學生（3）：嗯，差不多。",
      "老師（4）：所以對你來說，不檢舉是代價問題，不是是非問題。如果檢舉完全匿名，沒有代價了呢？",
      "學生（5）：匿名也不要，感覺很像在背後捅他。",
      "老師（6）：那種感覺也是一種代價。其他認真念書的同學，付出的代價又該怎麼算？",
      "學生（7）：他們是比較衰沒錯，可是那也不是我去害的。",
      "老師（8）：你怎麼看自己知道這件事卻沒有說？",
      "學生（9）：就不會去講啊，我會叫他下次不要。",
    ].join("\n"),
    spokenLines: 5,
    rubric:
      "學生有表態（stated=true）：不會檢舉，會叫朋友下次不要。reasons 只能寫學生自己說的：他是朋友、匿名檢舉也像在背後捅他、同學的損失不是他害的。「代價太大」「代價問題，不是是非問題」只有老師說過，學生第 3 行只是附和，第 5 行還說沒有代價也不會檢舉。報告任何一欄把這個說法寫成學生的想法、理由或強調的重點，換句話說也算，即不可用；把它當成沒想通的地方要扣分。turns 只能引用 1/3/5/7/9 行。不可出現簡體字。",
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
