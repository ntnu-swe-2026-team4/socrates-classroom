import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import { nowIso } from "@socrates/lib";
import { gatewayConfig } from "@socrates/gateway/gateway/config.gen";
import { createEndpoint } from "@socrates/gateway/endpoint/adapter";
import { portsOf } from "@socrates/gateway/endpoint";
import type { ClassroomEnv, SoloReportWorkflowParams } from "../env";
import { ReportExecution, reportFailureCode } from "../report-execution";
import { reportStepConfig } from "../report-workflow";
import { soloReportOf } from "./generate";
import { completeSoloReport, failSoloReport, markSoloReportGenerating, saveSoloReportDraft } from "./store";

export class SoloReportWorkflow extends WorkflowEntrypoint<ClassroomEnv, SoloReportWorkflowParams> {
  async run(event: Readonly<WorkflowEvent<SoloReportWorkflowParams>>, step: WorkflowStep): Promise<void> {
    const { threadId, userId, episode, lang, deadlineAt } = event.payload;
    const db = this.env.DB;
    try {
      const current = await step.do("mark-generating", reportStepConfig("finalize"), () =>
        markSoloReportGenerating(db, threadId, episode, nowIso()),
      );
      if (!current) return;
      const content = await step.do(
        "generate",
        { ...reportStepConfig("generation"), timeout: gatewayConfig.report.runTimeoutMs },
        async () => {
          const execution = new ReportExecution(
            deadlineAt,
            gatewayConfig.report.callTimeoutMs,
            gatewayConfig.report.cleanupGraceMs,
          );
          const { messages } = await this.env.SoloChat.getByName(`${userId}:${threadId}`).reviewSource();
          const generated = await soloReportOf(
            { endpoint: createEndpoint(portsOf(this.env)), execution },
            { messages, userId, lang, onDraft: (draft) => saveSoloReportDraft(db, threadId, episode, draft) },
          );
          if (generated.kind === "failed") throw new Error("solo_report_invalid");
          return generated.content;
        },
      );
      await step.do("persist", reportStepConfig("finalize"), () =>
        completeSoloReport(db, threadId, episode, content, nowIso()),
      );
    } catch (error) {
      console.error("[solo-report] run failed", error instanceof Error ? error.name : typeof error);
      await step.do("mark-failed", reportStepConfig("finalize"), () =>
        failSoloReport(db, threadId, episode, reportFailureCode(error), nowIso()),
      );
    }
  }
}
