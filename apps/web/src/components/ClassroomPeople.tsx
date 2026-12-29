import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Copy, KeyRound, LogOut, Power, QrCode, RefreshCw, UserMinus } from "lucide-react";
import { useState } from "react";
import type { ClassroomSummary } from "@socrates/contract";
import { client as orpc } from "@/api";
import { apiErrorMessage } from "@/api/errors";
import { classroomMembersOptions, classroomsScopeOptions } from "@/api/queries";
import { LoadMore, PanelState } from "@/components/ClassroomCommunity";
import { JoinCodeModal } from "@/components/JoinCodeModal";
import { ProfileAvatar } from "@/components/ProfileCard";
import { QrBlock, absoluteUrl } from "@/components/QrBlock";
import { Button, ConfirmDialog } from "@/components/ui";
import { useFormatDate, useT } from "@/i18n";
import { profileFrom } from "@/lib/profile";

export function ClassroomPeople({
  id,
  viewerId,
  teacher,
  code,
  url,
  hasLiveActivity,
  onLeave,
}: {
  id: string;
  viewerId: string;
  teacher: boolean;
  code: string | null;
  url: string | null;
  hasLiveActivity: boolean;
  onLeave: () => void;
}) {
  const t = useT();
  const formatDate = useFormatDate();
  const client = useQueryClient();
  const options = classroomMembersOptions(id);
  const roster = useInfiniteQuery(options);
  const [target, setTarget] = useState<{ id: string; name: string } | null>(null);
  const members = roster.data?.pages.flatMap((page) => page.items) ?? [];
  const owner = roster.data?.pages[0]?.teacher;
  const leaving = target?.id === viewerId;
  const remove = useMutation({
    mutationFn: (userId: string) => orpc.community.removeMember({ id, userId }),
    onSuccess: async (_, userId) => {
      if (userId === viewerId) {
        client.setQueriesData<ClassroomSummary[]>({ queryKey: classroomsScopeOptions.queryKey }, (rooms) =>
          rooms?.filter((room) => room.id !== id),
        );
        onLeave();
      } else {
        await client.invalidateQueries({ queryKey: options.queryKey });
      }
      await client.invalidateQueries({ queryKey: classroomsScopeOptions.queryKey });
    },
  });

  return (
    <div className="space-y-section">
      {teacher && <ClassroomJoinCode id={id} code={code} url={url} hasLiveActivity={hasLiveActivity} />}
      <PanelState pending={roster.isPending} error={roster.isError} retry={() => void roster.refetch()} />
      {owner && (
        <div className="overflow-hidden rounded-xl border border-line bg-paper">
          <div className="flex flex-wrap items-center justify-between gap-inline border-b border-line bg-card p-card">
            <span className="text-sm font-medium text-ink-soft">{t("room_members_teacher")}</span>
            <span className="flex min-w-0 items-center gap-inline">
              <ProfileAvatar profile={profileFrom(owner.id, owner)} />
              <span className="min-w-0 break-words text-sm font-semibold text-ink">{owner.name}</span>
            </span>
          </div>
          {members.length > 0 ? (
            <ul className="divide-y divide-line">
              {members.map((member) => (
                <li key={member.id} className="flex min-w-0 flex-wrap items-center justify-between gap-stack p-card">
                  <div className="flex min-w-0 flex-[1_1_10rem] items-center gap-inline">
                    <ProfileAvatar profile={profileFrom(member.id, member)} />
                    <div className="min-w-0">
                      <p className="break-words text-sm text-ink">
                        {member.name}
                        {member.id === viewerId && (
                          <span className="ml-2 text-xs text-ink-soft">{t("room_members_you")}</span>
                        )}
                      </p>
                      <p className="mt-1 text-xs text-ink-soft">
                        {t("room_members_joined", { date: formatDate(member.joinedAt) })}
                      </p>
                    </div>
                  </div>
                  {teacher && (
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={t("room_remove_named", { name: member.name })}
                      disabled={remove.isPending}
                      onClick={() => setTarget(member)}
                    >
                      <UserMinus className="size-4" aria-hidden />
                      {t("room_members_remove")}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-card text-sm text-ink-soft">{t("room_members_empty")}</p>
          )}
        </div>
      )}
      {roster.hasNextPage && (
        <LoadMore pending={roster.isFetchingNextPage} onClick={() => void roster.fetchNextPage()} />
      )}
      {!teacher && (
        <Button variant="outline" disabled={remove.isPending} onClick={() => setTarget({ id: viewerId, name: "" })}>
          <LogOut className="size-4" aria-hidden />
          {t("room_leave")}
        </Button>
      )}
      {remove.isError && (
        <p role="alert" className="text-sm text-flag">
          {t("common_error")}
        </p>
      )}
      {target && (
        <ConfirmDialog
          open
          danger
          title={leaving ? t("room_leave_title") : t("room_members_remove_title", { name: target.name })}
          body={t(leaving ? "room_leave_body" : "room_members_remove_body")}
          confirmLabel={t(leaving ? "room_leave" : "room_members_remove")}
          cancelLabel={t("common_cancel")}
          onCancel={() => setTarget(null)}
          onConfirm={() => {
            remove.mutate(target.id);
            setTarget(null);
          }}
        />
      )}
    </div>
  );
}

function ClassroomJoinCode({
  id,
  code,
  url,
  hasLiveActivity,
}: {
  id: string;
  code: string | null;
  url: string | null;
  hasLiveActivity: boolean;
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const [copied, setCopied] = useState<"code" | "url" | null>(null);
  const [copyFailed, setCopyFailed] = useState<"code" | "url" | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [projecting, setProjecting] = useState(false);
  const enabled = code !== null && url !== null;
  const apply = async (state: { enabled: boolean; code: string | null; url: string | null }) => {
    queryClient.setQueriesData<ClassroomSummary[]>({ queryKey: classroomsScopeOptions.queryKey }, (rooms) =>
      rooms?.map((entry) =>
        entry.id === id
          ? { ...entry, code: state.enabled ? state.code : null, url: state.enabled ? state.url : null }
          : entry,
      ),
    );
    await queryClient.invalidateQueries({ queryKey: classroomsScopeOptions.queryKey });
  };
  const reset = useMutation({
    mutationFn: () => orpc.classrooms.resetJoinCode({ id }),
    onSuccess: apply,
  });
  const toggle = useMutation({
    mutationFn: () => orpc.classrooms.setJoinCodeEnabled({ id, enabled: !enabled }),
    onSuccess: apply,
  });

  async function copy(kind: "code" | "url", text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
      setCopyFailed(null);
    } catch {
      setCopied(null);
      setCopyFailed(kind);
    }
  }

  return (
    <section className="space-y-stack rounded-xl border border-line bg-card p-card">
      <div className="space-y-1">
        <h3 className="flex items-center gap-inline font-serif text-xl text-ink">
          <KeyRound className="size-5" aria-hidden />
          {t("classroom_code_title")}
        </h3>
        <p className="text-sm text-ink-soft">{t("classroom_code_hint")}</p>
      </div>
      {enabled && !hasLiveActivity && (
        <p role="note" className="rounded-xl border border-line-strong bg-paper-deep p-card text-sm text-ink">
          {t("classroom_code_before_activity")}
        </p>
      )}
      {enabled && code !== null && url !== null ? (
        <div className="flex flex-wrap items-center gap-stack rounded-xl border border-line bg-paper p-card">
          <div className="shrink-0">
            <QrBlock url={url} size={112} />
          </div>
          <div className="min-w-0 flex-1 basis-44 space-y-inline">
            <button
              type="button"
              onClick={() => setProjecting(true)}
              className="cursor-pointer font-mono text-2xl font-semibold tracking-[0.25em] text-ink underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
            >
              {code}
            </button>
            <p className="break-all font-mono text-xs text-ink-soft">{absoluteUrl(url)}</p>
            <div className="flex flex-wrap gap-inline">
              <Button variant="outline" size="sm" onClick={() => void copy("code", code)}>
                <Copy className="size-3.5" aria-hidden />
                {copied === "code" ? t("setup_copied") : t("classroom_code_copy")}
              </Button>
              <Button variant="outline" size="sm" onClick={() => void copy("url", absoluteUrl(url))}>
                <Copy className="size-3.5" aria-hidden />
                {copied === "url" ? t("setup_copied") : t("setup_copy")}
              </Button>
              <Button variant="outline" size="sm" onClick={() => setProjecting(true)}>
                <QrCode className="size-3.5" aria-hidden />
                {t("classroom_code_project")}
              </Button>
            </div>
            {copyFailed && (
              <p role="alert" className="text-sm text-flag">
                {t(copyFailed === "code" ? "classroom_code_copy_failed" : "room_copy_failed")}
              </p>
            )}
          </div>
        </div>
      ) : (
        <p role="status" className="rounded-xl border border-line-strong bg-paper-deep p-card text-sm text-ink">
          {t("classroom_code_disabled")}
        </p>
      )}
      <div className="flex flex-wrap gap-inline">
        <Button
          variant="outline"
          size="sm"
          disabled={toggle.isPending || reset.isPending}
          onClick={() => toggle.mutate()}
        >
          <Power className="size-3.5" aria-hidden />
          {t(enabled ? "classroom_code_disable" : "classroom_code_enable")}
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={toggle.isPending || reset.isPending}
          onClick={() => setConfirmReset(true)}
        >
          <RefreshCw className="size-3.5" aria-hidden />
          {t("classroom_code_reset")}
        </Button>
      </div>
      {(reset.isError || toggle.isError) && (
        <p role="alert" className="text-sm text-flag">
          {apiErrorMessage(t, reset.error ?? toggle.error)}
        </p>
      )}
      {projecting && enabled && code !== null && url !== null && (
        <JoinCodeModal
          onClose={() => setProjecting(false)}
          label={t("classroom_code_title")}
          title={t("classroom_code_title")}
          code={code}
          url={url}
          hint={t("classroom_code_hint")}
        >
          <Button
            variant="outline"
            size="sm"
            disabled={toggle.isPending || reset.isPending}
            onClick={() => toggle.mutate()}
          >
            <Power className="size-3.5" aria-hidden />
            {t(enabled ? "classroom_code_disable" : "classroom_code_enable")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={toggle.isPending || reset.isPending}
            onClick={() => setConfirmReset(true)}
          >
            <RefreshCw className="size-3.5" aria-hidden />
            {t("classroom_code_reset")}
          </Button>
        </JoinCodeModal>
      )}
      <ConfirmDialog
        open={confirmReset}
        danger
        title={t("classroom_code_reset_title")}
        body={t("classroom_code_reset_body")}
        confirmLabel={t("classroom_code_reset")}
        cancelLabel={t("common_cancel")}
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          reset.mutate();
          setConfirmReset(false);
        }}
      />
    </section>
  );
}
