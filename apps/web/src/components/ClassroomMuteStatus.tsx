import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ClassroomMute } from "@socrates/contract";
import { useState } from "react";
import { ApiError, client as orpc } from "@/api";
import { classroomModerationHistoryOptions, classroomMuteTargetsOptions } from "@/api/queries";
import { ClassroomBanAction } from "@/components/ClassroomBanAction";
import { Button, ConfirmDialog, Field, FormDialog, Input } from "@/components/ui";
import { useI18n } from "@/i18n";

type StatusProps = {
  classroomId: string;
  classroomName: string;
  name: string;
  target: Omit<Awaited<ReturnType<typeof orpc.mutes.targets>>["items"][number], "name">;
};

export function ClassroomMuteStatus(props: StatusProps) {
  const { classroomId, classroomName, name, target } = props;
  return (
    <div className="flex min-w-0 flex-wrap gap-2">
      <TemporaryMute key={`${classroomId}:${target.id}:${target.muteId ?? ""}`} {...props} />
      <ClassroomBanAction classroomId={classroomId} classroomName={classroomName} name={name} target={target} />
    </div>
  );
}

function TemporaryMute({ classroomId, classroomName, name, target }: StatusProps) {
  const { t, locale } = useI18n();
  const client = useQueryClient();
  const { queryKey } = classroomMuteTargetsOptions(classroomId);
  const [dialog, setDialog] = useState<"create" | { muteId: string; expiresAt: string; reason: string | null } | null>(
    null,
  );
  const [until, setUntil] = useState("");
  const [reason, setReason] = useState("");

  function update(record: ClassroomMute) {
    client.setQueryData(
      queryKey,
      (previous) =>
        previous && {
          ...previous,
          items: previous.items.map((item) =>
            item.id === record.userId
              ? {
                  ...item,
                  muteId: record.status === "active" ? record.id : null,
                  expiresAt: record.status === "active" ? record.expiresAt : null,
                  reason: record.status === "active" ? record.reason : null,
                }
              : item,
          ),
        },
    );
    setDialog(null);
  }

  const mutation = useMutation({
    mutationFn: async (operation: "create" | { muteId: string }) =>
      operation === "create"
        ? orpc.mutes.create({
            id: classroomId,
            userId: target.id,
            expiresAt: new Date(until).toISOString(),
            reason,
          })
        : orpc.mutes.revoke({ id: classroomId, muteId: operation.muteId }),
    onMutate: () => client.cancelQueries({ queryKey }),
    onSuccess: update,
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey }),
        client.invalidateQueries({ queryKey: classroomModerationHistoryOptions(classroomId, "mutes").queryKey }),
      ]),
  });

  function open() {
    mutation.reset();
    setReason("");
    setUntil("");
    setDialog(
      target.muteId && target.expiresAt
        ? { muteId: target.muteId, expiresAt: target.expiresAt, reason: target.reason }
        : "create",
    );
  }

  function close() {
    if (!mutation.isPending) setDialog(null);
  }

  const error = mutation.error && (
    <p role="alert" className="text-sm text-flag">
      {mutation.error instanceof ApiError && mutation.error.code === "conflict"
        ? t("mute_conflict")
        : mutation.error instanceof ApiError && mutation.error.code === "validation"
          ? t("mute_invalid")
          : t("common_error")}
    </p>
  );
  const validExpiry = Number.isFinite(Date.parse(until));
  const expiryNotice = (expiresAt: string) => t("mute_notice", { time: new Date(expiresAt).toLocaleString(locale) });
  const notice = target.expiresAt ? expiryNotice(target.expiresAt) : null;

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-auto min-h-11 max-w-full whitespace-normal wrap-anywhere px-2 py-1 text-left"
        aria-haspopup="dialog"
        aria-label={notice ? `${notice} · ${t("mute_manage_named", { name })}` : t("mute_create_named", { name })}
        onClick={open}
      >
        {notice ?? t("mute_create")}
      </Button>
      <FormDialog
        open={dialog === "create"}
        title={t("mute_create_named", { name })}
        description={t("mute_scope", { classroom: classroomName })}
        submitLabel={t("mute_confirm")}
        cancelLabel={t("common_cancel")}
        canSubmit={Boolean(reason.trim()) && validExpiry}
        submitting={mutation.isPending}
        onSubmit={() => mutation.mutate("create")}
        onCancel={close}
      >
        <Field label={t("mute_until")}>
          <Input type="datetime-local" required value={until} onChange={(event) => setUntil(event.target.value)} />
        </Field>
        <Field label={t("mute_reason")}>
          <Input required maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
        </Field>
        <p className="text-sm text-ink-soft">{t("moderation_reason_hint")}</p>
        {validExpiry && <p className="text-sm text-ink-soft">{expiryNotice(until)}</p>}
        {error}
      </FormDialog>
      {dialog && dialog !== "create" && (
        <ConfirmDialog
          open
          title={t("mute_revoke_named", { name })}
          body={
            <>
              <p>{classroomName}</p>
              <p>{expiryNotice(dialog.expiresAt)}</p>
              {dialog.reason !== null && (
                <dl className="mt-3">
                  <dt className="font-medium text-ink">{t("mute_reason")}</dt>
                  <dd className="max-h-36 overflow-y-auto whitespace-pre-wrap wrap-anywhere">{dialog.reason}</dd>
                </dl>
              )}
              {error}
            </>
          }
          confirmLabel={t("mute_revoke")}
          cancelLabel={t("common_cancel")}
          busy={mutation.isPending}
          onConfirm={() => mutation.mutate(dialog)}
          onCancel={close}
        />
      )}
    </>
  );
}
