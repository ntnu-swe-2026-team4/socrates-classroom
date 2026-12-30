import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { apiErrorMessage } from "@/api/errors";
import { soloReportOptions } from "@/api/queries";
import { Button } from "@/components/ui";
import { useCreateSoloReport } from "@/hooks/useCreateSoloReport";
import { useT } from "@/i18n";

export function SoloReportEntry({ userId, threadId }: { userId: string; threadId: string }) {
  const t = useT();
  const navigate = useNavigate();
  const report = useQuery(soloReportOptions(userId, threadId));
  const open = () => void navigate({ to: "/chat/$chatId/report", params: { chatId: threadId } });
  const create = useCreateSoloReport(userId, threadId, open);
  if (!report.data) return null;
  const startable = report.data.status === "none" || report.data.status === "failed";

  return (
    <div className="flex flex-col items-center gap-1">
      <Button type="button" disabled={create.isPending} onClick={startable ? () => create.mutate() : open}>
        {t(startable ? "solo_report_generate" : "solo_report_view")}
      </Button>
      {create.isError && (
        <p role="alert" className="text-[12.5px] text-ember">
          {apiErrorMessage(t, create.error)}
        </p>
      )}
    </div>
  );
}
