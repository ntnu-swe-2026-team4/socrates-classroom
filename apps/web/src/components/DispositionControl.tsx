import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { DispositionSummary } from "@socrates/contract";
import { useState } from "react";
import { ApiError, client } from "@/api";
import { classroomDispositionTargetsOptions, classroomDispositionsOptions } from "@/api/queries";
import { Button, ConfirmDialog, Field, FormDialog, Input } from "@/components/ui";
import { useI18n } from "@/i18n";

type Props = {
  classroomId: string;
  classroomName: string;
  name: string;
  userId: string;
  restriction: DispositionSummary | null;
  onChanged?: () => void;
};

type DialogState = "mute" | "ban" | { restriction: DispositionSummary } | null;

export function DispositionControl(props: Props) {
  return <Control key={`${props.classroomId}:${props.userId}:${props.restriction?.id ?? ""}`} {...props} />;
}

function Control({ classroomId, classroomName, name, userId, restriction, onChanged }: Props) {
  const { t, locale } = useI18n();
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<DialogState>(null);
  const [until, setUntil] = useState("");
  const [reason, setReason] = useState("");
  const expiryMs = Date.parse(until);
  const validExpiry = Number.isFinite(expiryMs);
  const statusText = restriction
    ? restriction.action === "ban"
      ? t("live_disposition_banned")
      : t("live_disposition_muted", { time: new Date(restriction.expiresAt ?? "").toLocaleString(locale) })
    : null;
  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: classroomDispositionTargetsOptions(classroomId).queryKey }),
      queryClient.invalidateQueries({ queryKey: classroomDispositionsOptions(classroomId).queryKey }),
    ]);
    onChanged?.();
  };
  const mutation = useMutation({
    mutationFn: async () => {
      if (dialog === "mute") {
        return client.dispositions.create({
          id: classroomId,
          userId,
          action: "mute",
          reason: reason.trim(),
          expiresAt: new Date(until).toISOString(),
        });
      }
      if (dialog === "ban") {
        return client.dispositions.create({ id: classroomId, userId, action: "ban", reason: reason.trim() });
      }
      if (dialog !== null && typeof dialog === "object") {
        return client.dispositions.revoke({ id: classroomId, dispositionId: dialog.restriction.id });
      }
      throw new Error("classification_unavailable");
    },
    onSuccess: async () => {
      setDialog(null);
      await refresh();
    },
  });

  function open(next: DialogState) {
    mutation.reset();
    setReason("");
    setUntil("");
    setDialog(next);
  }

  function close() {
    if (!mutation.isPending) setDialog(null);
  }

  const error = mutation.isError && (
    <p role="alert" className="text-sm text-flag">
      {mutation.error instanceof ApiError && mutation.error.code === "conflict"
        ? t("disposition_conflict")
        : mutation.error instanceof ApiError && mutation.error.code === "validation"
          ? t("disposition_invalid")
          : t("common_error")}
    </p>
  );
  const createOpen = dialog === "mute" || dialog === "ban";
  const createTitle =
    dialog === "mute"
      ? t("disposition_mute_named", { name })
      : dialog === "ban"
        ? t("disposition_ban_named", { name })
        : "";
  const canSubmit = Boolean(reason.trim()) && (dialog !== "mute" || validExpiry);

  return (
    <>
      <div className="flex min-w-0 flex-wrap gap-2">
        {restriction && statusText ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-11 max-w-full whitespace-normal wrap-anywhere px-2 py-1 text-left"
            aria-haspopup="dialog"
            aria-label={`${statusText} · ${t("disposition_manage_named", { name })}`}
            onClick={() => open({ restriction })}
          >
            {statusText}
          </Button>
        ) : (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11 max-w-full whitespace-normal wrap-anywhere px-2 py-1 text-left"
              aria-label={t("disposition_mute_named", { name })}
              onClick={() => open("mute")}
            >
              {t("disposition_mute")}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11 max-w-full whitespace-normal wrap-anywhere px-2 py-1 text-left"
              aria-label={t("disposition_ban_named", { name })}
              onClick={() => open("ban")}
            >
              {t("disposition_ban")}
            </Button>
          </>
        )}
      </div>
      <FormDialog
        open={createOpen}
        title={createTitle}
        description={t("disposition_scope", { classroom: classroomName })}
        submitLabel={dialog === "mute" ? t("disposition_mute_confirm") : t("disposition_ban_confirm")}
        cancelLabel={t("common_cancel")}
        canSubmit={canSubmit}
        submitting={mutation.isPending}
        onSubmit={() => mutation.mutate()}
        onCancel={close}
      >
        {dialog === "mute" && (
          <Field label={t("disposition_until")}>
            <Input
              type="datetime-local"
              required
              value={until}
              onChange={(event) => setUntil(event.currentTarget.value)}
            />
          </Field>
        )}
        <Field label={t("disposition_reason")}>
          <Input required maxLength={500} value={reason} onChange={(event) => setReason(event.currentTarget.value)} />
        </Field>
        <p className="text-sm text-ink-soft">{t("disposition_reason_hint")}</p>
        {dialog === "mute" && until !== "" && !validExpiry && (
          <p role="alert" className="text-sm text-flag">
            {t("disposition_invalid")}
          </p>
        )}
        {error}
      </FormDialog>
      {dialog !== null && typeof dialog === "object" && (
        <ConfirmDialog
          open
          title={t("disposition_lift_named", { name })}
          body={
            <div className="flex flex-col gap-2 wrap-anywhere">
              <p>{t("disposition_scope", { classroom: classroomName })}</p>
              <p>{dialog.restriction.action === "ban" ? t("disposition_action_ban") : t("disposition_action_mute")}</p>
              {dialog.restriction.expiresAt !== null && (
                <p>
                  {t("disposition_expires", {
                    time: new Date(dialog.restriction.expiresAt).toLocaleString(locale),
                  })}
                </p>
              )}
              <dl>
                <dt className="font-medium text-ink">{t("disposition_reason")}</dt>
                <dd className="max-h-36 overflow-y-auto whitespace-pre-wrap">{dialog.restriction.reason}</dd>
              </dl>
              {error}
            </div>
          }
          confirmLabel={t("disposition_lift_confirm")}
          cancelLabel={t("common_cancel")}
          busy={mutation.isPending}
          onConfirm={() => mutation.mutate()}
          onCancel={close}
        />
      )}
    </>
  );
}
