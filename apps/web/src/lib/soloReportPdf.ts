import type { SoloReportContent, SoloReportDraft } from "@socrates/contract";
import type { Content, TDocumentDefinitions } from "pdfmake/interfaces";
import { type Locale, type MessageKey, translate } from "@/i18n";
import { downloadPdf, type ReportPdfPalette, reportPdfPalette, thinkingSvg } from "@/lib/reportPdf";
import { SOLO_CRITERIA } from "@/lib/soloReport";
import { indicatorsToGoals, THINKING_CODES, type ThinkingCode } from "@/lib/thinking";

const GOAL_NAMES: Record<ThinkingCode, MessageKey> = {
  C1: "thinking_c1_name",
  C2: "thinking_c2_name",
  S1: "thinking_s1_name",
  S2: "thinking_s2_name",
  A1: "thinking_a1_name",
  A2: "thinking_a2_name",
};
const LEVELS: MessageKey[] = ["thinking_level_0", "thinking_level_1", "thinking_level_2", "thinking_level_3"];

export function soloReportPdfDefinition(
  content: SoloReportContent | SoloReportDraft,
  title: string,
  locale: Locale,
  colors: ReportPdfPalette,
): TDocumentDefinitions {
  const t = (key: MessageKey, vars?: Record<string, string | number>) => translate(locale, key, vars);
  const heading = (text: string): Content => ({ text, style: "heading", margin: [0, 18, 0, 8] });
  const cited = (turns: readonly number[]): Content[] =>
    turns.length ? [{ text: t("report_turn_ref", { turns: turns.join(", ") }), style: "reference" }] : [];
  const body: Content[] = [];
  if (content.sufficient) {
    const start = content.journey.length > 1 ? content.journey[0] : undefined;
    body.push(heading(t("solo_report_question")), { text: content.question, style: "question" });
    if (content.currentPosition) {
      if (start) body.push({ text: t("solo_report_start"), style: "label" }, { text: start.stance });
      body.push({ text: t("solo_report_now"), style: "label" }, { text: content.currentPosition });
    }
    if (content.framing) {
      body.push(heading(t("solo_report_framing")), { text: content.framing.text }, ...cited(content.framing.turns));
    }
    if (content.journey.length) body.push(heading(t("solo_report_journey")));
    for (const step of content.journey) {
      if (step.prompt) body.push({ text: t("solo_report_prompted", { prompt: step.prompt }), style: "reference" });
      body.push({ text: step.stance, margin: [0, 2, 0, 0] }, ...cited([step.turn]));
    }
    if (content.reasons.length) body.push(heading(t("solo_report_reasons")));
    for (const reason of content.reasons)
      body.push({ text: reason.text, margin: [0, 4, 0, 0] }, ...cited(reason.turns));
    if (content.openQuestions.length) {
      body.push(heading(t("solo_report_next")), { ul: content.openQuestions });
    }
    body.push(heading(t("thinking_title")));
    if ("indicators" in content) {
      const svg = thinkingSvg({ indicators: content.indicators }, locale, colors);
      if (svg) body.push({ svg, width: 360, alignment: "center" });
      for (const goal of indicatorsToGoals(content.indicators)) {
        const code = THINKING_CODES.find((candidate) => candidate === goal.code);
        if (!code) continue;
        const level = LEVELS[goal.level];
        body.push({
          text: `${t(GOAL_NAMES[code])}　${level ? t(level) : ""}`,
          style: "label",
        });
        const criterion = code === "C2" || code === "A2" ? SOLO_CRITERIA[code] : undefined;
        if (criterion) body.push({ text: t(criterion), style: "reference" });
        if (goal.evidence) body.push({ text: goal.evidence });
      }
    } else {
      body.push({ text: t("solo_report_indicators_pending"), style: "reference" });
    }
  } else {
    body.push({ text: t("solo_report_insufficient") });
  }
  return {
    info: { title: t("solo_report_title") },
    pageSize: "A4",
    pageMargins: [52, 52, 52, 52],
    defaultStyle: { font: "NotoSansTC", fontSize: 10.5, lineHeight: 1.4, color: colors.ink },
    styles: {
      title: { font: "GenSenRounded", fontSize: 22 },
      question: { font: "GenSenRounded", fontSize: 14 },
      heading: { font: "GenSenRounded", fontSize: 13 },
      label: { fontSize: 10, color: colors.muted, margin: [0, 8, 0, 2] },
      reference: { fontSize: 9, color: colors.muted },
    },
    content: [{ text: t("solo_report_title"), style: "title" }, { text: title, style: "reference" }, ...body],
  };
}

export async function downloadSoloReportPdf(
  content: SoloReportContent | SoloReportDraft,
  title: string,
  locale: Locale,
): Promise<void> {
  await downloadPdf(soloReportPdfDefinition(content, title, locale, reportPdfPalette()), "socrates-solo.pdf");
}
