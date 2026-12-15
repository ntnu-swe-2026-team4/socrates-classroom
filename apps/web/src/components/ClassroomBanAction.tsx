import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ApiError, client } from "@/api";
import { classroomModerationHistoryOptions, classroomMuteTargetsOptions } from "@/api/queries";
import { Button, ConfirmDialog, Field, FormDialog, Input } from "@/components/ui";
import { useT } from "@/i18n";

type BanProps = {
  classroomId: string;
  classroomName: string;
  name: string;
  target: Pick<Awaited<ReturnType<typeof client.mutes.targets>>["items"][number], "id" | "ban">;
};

export function ClassroomBanAction(props: BanProps) {
  return <BanControl key={`${props.classroomId}:${props.target.id}:${props.target.ban?.id ?? ""}`} {...props} />;
}

function BanControl({ classroomId, classroomName, name, target }: BanProps) {
  const t = useT();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const { ban } = target;
  const title = t(ban ? "ban_lift_named" : "ban_create_named", { name });
  const targets = classroomMuteTargetsOptions(classroomId);
  const mutation = useMutation({
    mutationFn: (action: { banId: string } | { userId: string; reason: string }) =>
      "banId" in action
        ? client.bans.revoke({ id: classroomId, banId: action.banId })
        : client.bans.create({ id: classroomId, ...action }),
    onMutate: () => queryClient.cancelQueries({ queryKey: targets.queryKey }),
    onSuccess: (record) => {
      queryClient.setQueryData(targets.queryKey, (current) => {
        if (!current || record.classroomId !== classroomId || record.userId !== target.id) return current;
        return {
          items: current.items.map((item) => {
            if (item.id !== record.userId || (item.ban && item.ban.id !== record.id)) return item;
            const ban = record.status === "active" ? { id: record.id, reason: record.reason } : undefined;
            return { ...item, ban };
          }),
        };
      });
      setOpen(false);
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: targets.queryKey }),
        queryClient.invalidateQueries({ queryKey: classroomModerationHistoryOptions(classroomId, "bans").queryKey }),
      ]),
  });
  const error = mutation.isError && (
    <p role="alert" className="text-sm text-flag">
      {t(mutation.error instanceof ApiError && mutation.error.code === "conflict" ? "ban_conflict" : "common_error")}
    </p>
  );
  const close = () => {
    if (!mutation.isPending) setOpen(false);
  };
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-auto min-h-11 max-w-full whitespace-normal wrap-anywhere border-flag px-2 py-1 text-flag"
        aria-haspopup="dialog"
        aria-label={title}
        disabled={mutation.isPending}
        onClick={() => {
          mutation.reset();
          setReason("");
          setOpen(true);
        }}
      >
        {t(ban ? "ban_lift" : "ban_create")}
      </Button>
      {open &&
        (ban ? (
          <ConfirmDialog
            open
            title={title}
            body={
              <div className="space-y-2 wrap-anywhere">
                <p>{target.id}</p>
                <p>{t("ban_lift_scope", { classroom: classroomName })}</p>
                <dl>
                  <dt className="font-medium text-ink">{t("mute_reason")}</dt>
                  <dd className="max-h-36 overflow-y-auto whitespace-pre-wrap">{ban.reason}</dd>
                </dl>
                {error}
              </div>
            }
            confirmLabel={t("ban_lift")}
            cancelLabel={t("common_cancel")}
            busy={mutation.isPending}
            onConfirm={() => mutation.mutate({ banId: ban.id })}
            onCancel={close}
          />
        ) : (
          <FormDialog
            open
            title={title}
            description={<span className="wrap-anywhere">{t("ban_scope", { classroom: classroomName })}</span>}
            submitLabel={t("ban_confirm")}
            cancelLabel={t("common_cancel")}
            canSubmit={Boolean(reason.trim())}
            submitting={mutation.isPending}
            onSubmit={() => mutation.mutate({ userId: target.id, reason: reason.trim() })}
            onCancel={close}
          >
            <p className="wrap-anywhere text-sm text-ink-soft">{target.id}</p>
            <Field label={t("mute_reason")}>
              <Input required maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
            </Field>
            <p className="text-sm text-ink-soft">{t("moderation_reason_hint")}</p>
            {error}
          </FormDialog>
        ))}
    </>
  );
}
