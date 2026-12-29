import { useQuery, useQueryClient } from "@tanstack/react-query";
import { classroomDispositionTargetsOptions } from "@/api/queries";
import { PanelState } from "@/components/ClassroomCommunity";
import { DispositionControl } from "@/components/DispositionControl";
import { DispositionHistory } from "@/components/DispositionHistory";
import { useT } from "@/i18n";

export function ClassroomDispositionPanel({ classroomId }: { classroomId: string }) {
  const t = useT();
  const queryClient = useQueryClient();
  const targets = useQuery(classroomDispositionTargetsOptions(classroomId));
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: classroomDispositionTargetsOptions(classroomId).queryKey });
  if (targets.isPending || targets.isError) {
    return <PanelState pending={targets.isPending} error={targets.isError} retry={() => void targets.refetch()} />;
  }
  const { classroomName, items } = targets.data;
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <h3 className="font-serif text-lg text-ink">{t("disposition_manage_restrictions")}</h3>
        <p className="text-sm text-ink-soft">{t("disposition_scope", { classroom: classroomName })}</p>
        {items.length === 0 ? (
          <p className="text-sm text-ink-soft">{t("disposition_no_targets")}</p>
        ) : (
          <ul className="divide-y divide-line rounded-xl border border-line bg-paper">
            {items.map((target) => (
              <li key={target.userId} className="flex min-w-0 flex-wrap items-center justify-between gap-3 p-4">
                <span className="min-w-0 wrap-anywhere text-sm font-medium text-ink">
                  {target.name ?? t("disposition_former_account")}
                </span>
                <DispositionControl
                  classroomId={classroomId}
                  classroomName={classroomName}
                  name={target.name ?? t("disposition_former_account")}
                  userId={target.userId}
                  restriction={target.restriction}
                  onChanged={() => void refresh()}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
      <DispositionHistory classroomId={classroomId} />
    </div>
  );
}
