import type { SoloReportContent, SoloReportDraft } from "@socrates/contract";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui";
import { useI18n } from "@/i18n";
import { downloadSoloReportPdf } from "@/lib/soloReportPdf";

export function SoloReportPdfButton({
  content,
  title,
}: {
  content: SoloReportContent | SoloReportDraft;
  title: string;
}) {
  const { t, locale } = useI18n();
  const download = useMutation({ mutationFn: () => downloadSoloReportPdf(content, title, locale) });

  return (
    <div className="flex flex-col items-start gap-1">
      <Button type="button" variant="outline" size="sm" disabled={download.isPending} onClick={() => download.mutate()}>
        {t(download.isPending ? "report_pdf_generating" : "solo_report_pdf")}
      </Button>
      {download.isError && (
        <p role="alert" className="text-[12.5px] text-ember">
          {t("report_pdf_error")}
        </p>
      )}
    </div>
  );
}
