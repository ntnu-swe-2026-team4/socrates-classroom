import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChevronRight, Copy, KeyRound, Link2, LogOut, UserMinus, UserPlus } from "lucide-react";
import { useState } from "react";
import type { ClassroomInviteScope, ClassroomSummary } from "@socrates/contract";
import { client as orpc } from "@/api";
import {
  classroomActivitiesOptions,
  classroomInvitesOptions,
  classroomMembersOptions,
  classroomsScopeOptions,
} from "@/api/queries";
import { EmptyPanel, LoadMore, PanelState } from "@/components/ClassroomCommunity";
import { QrBlock, absoluteUrl } from "@/components/QrBlock";
import { Button, ConfirmDialog, Field, Spinner, buttonStyles } from "@/components/ui";
import { useNow } from "@/hooks/useSubscription";
import { apiLangOf, useFormatDate, useI18n, useT } from "@/i18n";
import { inviteScopeLabels } from "@/lib/classroomInvite";

const selectStyle =
  "h-10 min-w-0 rounded-lg border border-line-strong bg-paper px-3 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-ember/60";

export function ClassroomPeople({
  id,
  viewerId,
  teacher,
  onLeave,
}: {
  id: string;
  viewerId: string;
  teacher: boolean;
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
    <div className="space-y-6">
      <PanelState pending={roster.isPending} error={roster.isError} retry={() => void roster.refetch()} />
      {owner && (
        <>
          <section className="space-y-2">
            <h2 className="font-serif text-lg font-medium text-ink">{t("room_members_teacher")}</h2>
            <div className="rounded-xl border border-line bg-paper px-4 py-3">
              <p className="min-w-0 break-words text-sm font-medium text-ink">{owner.name}</p>
            </div>
          </section>
          <section className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif text-lg font-medium text-ink">{t("room_tab_members")}</h2>
              {teacher && (
                <Link
                  to="/classrooms/$classroomId"
                  params={{ classroomId: id }}
                  search={{ tab: "manage", section: "invite" }}
                  className={buttonStyles({ variant: "outline", size: "sm" })}
                >
                  <UserPlus className="size-3.5" aria-hidden />
                  {t("room_members_invite")}
                </Link>
              )}
            </div>
            <div className="overflow-hidden rounded-xl border border-line bg-paper">
              {members.length > 0 ? (
                <ul className="divide-y divide-line">
                  {members.map((member) => (
                    <li key={member.id} className="flex min-w-0 items-center justify-between gap-3 p-4">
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
                <p className="p-4 text-sm text-ink-soft">{t("room_members_empty")}</p>
              )}
            </div>
          </section>
        </>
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

export function ClassroomManageInvite({
  id,
  code,
  url,
  hasCurrentActivity,
}: {
  id: string;
  code: string | null;
  url: string | null;
  hasCurrentActivity: boolean;
}) {
  const t = useT();
  const formatDate = useFormatDate();
  const now = useNow(30_000);
  const client = useQueryClient();
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [revoking, setRevoking] = useState<string | null>(null);
  const options = classroomInvitesOptions(id);
  const invites = useInfiniteQuery(options);
  const refresh = () => client.invalidateQueries({ queryKey: options.queryKey });
  const create = useMutation({
    mutationFn: () => orpc.classroomInvites.create({ id, scope: "classroom" }),
    onMutate: () => {
      setCopied(false);
      setCopyFailed(false);
    },
    onSuccess: refresh,
  });
  const created = create.isSuccess ? create.data : null;
  const listed = (invites.data?.pages.flatMap((page) => page.items) ?? []).filter(
    (invite) => invite.scope === "classroom",
  );
  const entries = created && !listed.some((invite) => invite.id === created.id) ? [created, ...listed] : listed;
  const revoke = useMutation({
    mutationFn: (inviteId: string) => orpc.classroomInvites.revoke({ id, inviteId }),
    onSuccess: (_, inviteId) => {
      if (create.data?.id === inviteId) create.reset();
      return refresh();
    },
  });

  async function copy(targetUrl: string) {
    try {
      await navigator.clipboard.writeText(absoluteUrl(targetUrl));
      setCopied(true);
      setCopyFailed(false);
    } catch {
      setCopyFailed(true);
    }
  }

  return (
    <div className="space-y-4">
      <Link
        to="/classrooms/$classroomId"
        params={{ classroomId: id }}
        search={{ tab: "activity-invites" }}
        className="flex items-center justify-between gap-2 rounded-xl border border-line bg-paper px-4 py-3 text-sm font-medium text-ink transition-colors hover:border-line-strong hover:bg-paper-deep focus-visible:outline-2 focus-visible:outline-ember"
      >
        <span className="flex items-center gap-2">
          <Link2 className="size-4 text-ink-soft" aria-hidden />
          {t("room_invite_to_activities")}
        </span>
        <ChevronRight className="size-4 text-ink-soft" aria-hidden />
      </Link>

      <div className="space-y-4 rounded-xl border border-line bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 font-serif text-lg text-ink">
            <KeyRound className="size-4.5 text-ink-soft" aria-hidden />
            {t("room_classroom_invite")}
          </h3>
          <Button size="sm" disabled={create.isPending} onClick={() => create.mutate()}>
            {create.isPending ? <Spinner /> : t("classroom_activity_invite")}
          </Button>
        </div>

        {create.isError && (
          <p role="alert" className="text-sm text-flag">
            {t("common_error")}
          </p>
        )}

        {created && (
          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-line bg-paper p-3">
            <div className="shrink-0">
              <QrBlock url={created.url} size={112} />
            </div>
            <div className="min-w-0 flex-1 basis-44 space-y-2">
              <p className="text-sm font-medium text-ink">{t(inviteScopeLabels[created.scope])}</p>
              <p className="break-all font-mono text-xs text-ink-soft">{absoluteUrl(created.url)}</p>
              <p className="text-xs text-ink-soft">{t("room_invite_once")}</p>
              <Button variant="outline" size="sm" onClick={() => void copy(created.url)}>
                <Copy className="size-3.5" aria-hidden />
                {copied ? t("setup_copied") : t("setup_copy")}
              </Button>
              {copyFailed && (
                <p role="alert" className="text-sm text-flag">
                  {t("room_copy_failed")}
                </p>
              )}
            </div>
          </div>
        )}

        {code && url && <ClassroomJoinCode code={code} url={url} hasCurrentActivity={hasCurrentActivity} />}

        <PanelState pending={invites.isPending} error={invites.isError} retry={() => void invites.refetch()} />
        {invites.isSuccess && !entries.length && <EmptyPanel>{t("room_invites_empty")}</EmptyPanel>}
        {entries.length > 0 && (
          <ul className="divide-y divide-line border-t border-line">
            {entries.map((invite) => {
              const active = invite.revokedAt === null && Date.parse(invite.expiresAt) > now;
              return (
                <li key={invite.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <p className="text-sm font-medium text-ink">{t(inviteScopeLabels[invite.scope])}</p>
                    <p className="mt-0.5 text-xs text-ink-soft">
                      {invite.revokedAt
                        ? t("room_invite_revoked")
                        : active
                          ? t("room_invite_expires", { date: formatDate(invite.expiresAt) })
                          : t("room_invite_expired")}
                    </p>
                  </div>
                  {active && (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={revoke.isPending}
                      onClick={() => setRevoking(invite.id)}
                    >
                      {t("room_invite_revoke")}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {invites.hasNextPage && (
          <LoadMore pending={invites.isFetchingNextPage} onClick={() => void invites.fetchNextPage()} />
        )}
        {revoke.isError && (
          <p role="alert" className="text-sm text-flag">
            {t("common_error")}
          </p>
        )}
        {revoking && (
          <ConfirmDialog
            open
            danger
            title={t("room_invite_revoke_title")}
            confirmLabel={t("room_invite_revoke")}
            cancelLabel={t("common_cancel")}
            onCancel={() => setRevoking(null)}
            onConfirm={() => {
              revoke.mutate(revoking);
              setRevoking(null);
            }}
          />
        )}
      </div>
    </div>
  );
}

type ActivityInviteScope = Exclude<ClassroomInviteScope, "classroom">;

function isActivityInviteScope(value: string): value is ActivityInviteScope {
  return value === "activity_guest" || value === "classroom_activity";
}

export function ClassroomActivityInvites({ id }: { id: string }) {
  const { t, locale } = useI18n();
  const formatDate = useFormatDate();
  const now = useNow(30_000);
  const client = useQueryClient();
  const [scope, setScope] = useState<ActivityInviteScope>("activity_guest");
  const [picked, setPicked] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [revoking, setRevoking] = useState<string | null>(null);
  const options = classroomInvitesOptions(id);
  const invites = useInfiniteQuery(options);
  const activities = useInfiniteQuery(classroomActivitiesOptions(id, apiLangOf(locale)));
  const openActivities =
    activities.data?.pages
      .flatMap((page) => page.items)
      .filter((activity) => activity.mode === "live" && !activity.finishedAt) ?? [];
  const activityId = picked ?? openActivities[0]?.id;
  const validActivity = openActivities.some((activity) => activity.id === activityId);
  const refresh = () => client.invalidateQueries({ queryKey: options.queryKey });
  const create = useMutation({
    mutationFn: () => {
      if (!activityId || !validActivity) throw new Error("Activity required");
      return orpc.classroomInvites.create({ id, scope, activityId });
    },
    onMutate: () => {
      setCopied(false);
      setCopyFailed(false);
    },
    onSuccess: refresh,
  });
  const created =
    create.isSuccess && create.data.scope === scope && create.data.activityId === activityId ? create.data : null;
  const listed = (invites.data?.pages.flatMap((page) => page.items) ?? []).filter(
    (invite) => invite.scope !== "classroom",
  );
  const entries = created && !listed.some((invite) => invite.id === created.id) ? [created, ...listed] : listed;
  const revoke = useMutation({
    mutationFn: (inviteId: string) => orpc.classroomInvites.revoke({ id, inviteId }),
    onSuccess: (_, inviteId) => {
      if (create.data?.id === inviteId) create.reset();
      return refresh();
    },
  });

  async function copy(targetUrl: string) {
    try {
      await navigator.clipboard.writeText(absoluteUrl(targetUrl));
      setCopied(true);
      setCopyFailed(false);
    } catch {
      setCopyFailed(true);
    }
  }

  return (
    <section className="space-y-4 rounded-xl border border-line bg-card p-4 sm:p-5">
      <form
        className="flex flex-wrap items-end gap-3"
        aria-busy={create.isPending}
        onSubmit={(event) => {
          event.preventDefault();
          if (!create.isPending && validActivity) create.mutate();
        }}
      >
        <div className="min-w-0 max-w-full">
          <Field label={t("room_invite_scope")}>
            <select
              className={selectStyle}
              value={scope}
              disabled={create.isPending}
              onChange={(event) => {
                create.reset();
                const next = event.target.value;
                if (isActivityInviteScope(next)) setScope(next);
              }}
            >
              <option value="activity_guest">{t(inviteScopeLabels.activity_guest)}</option>
              <option value="classroom_activity">{t(inviteScopeLabels.classroom_activity)}</option>
            </select>
          </Field>
        </div>
        <div className="min-w-0 max-w-full flex-1 basis-48">
          <Field label={t("room_invite_activity")}>
            <select
              className={selectStyle}
              disabled={create.isPending}
              value={validActivity ? activityId : ""}
              onChange={(event) => {
                create.reset();
                setPicked(event.target.value);
              }}
            >
              <option value="" disabled>
                {t("room_invite_pick_activity")}
              </option>
              {openActivities.map((activity) => (
                <option key={activity.id} value={activity.id}>
                  {activity.topicTitle}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Button type="submit" className="h-10" disabled={create.isPending || !validActivity}>
          {t("classroom_activity_invite")}
        </Button>
      </form>
      <PanelState pending={activities.isPending} error={activities.isError} retry={() => void activities.refetch()} />
      {activities.isSuccess && !openActivities.length && (
        <p className="text-sm text-ink-soft">{t("room_invite_no_activity")}</p>
      )}
      {activities.hasNextPage && (
        <LoadMore pending={activities.isFetchingNextPage} onClick={() => void activities.fetchNextPage()} />
      )}
      {create.isError && (
        <p role="alert" className="text-sm text-flag">
          {t("common_error")}
        </p>
      )}
      {created && (
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-line bg-paper p-3">
          <div className="shrink-0">
            <QrBlock url={created.url} size={112} />
          </div>
          <div className="min-w-0 flex-1 basis-44 space-y-2">
            <p className="text-sm font-medium text-ink">{t(inviteScopeLabels[created.scope])}</p>
            <p className="break-all font-mono text-xs text-ink-soft">{absoluteUrl(created.url)}</p>
            <p className="text-xs text-ink-soft">{t("room_invite_once")}</p>
            <Button variant="outline" size="sm" onClick={() => void copy(created.url)}>
              <Copy className="size-3.5" aria-hidden />
              {copied ? t("setup_copied") : t("setup_copy")}
            </Button>
            {copyFailed && (
              <p role="alert" className="text-sm text-flag">
                {t("room_copy_failed")}
              </p>
            )}
          </div>
        </div>
      )}
      <PanelState pending={invites.isPending} error={invites.isError} retry={() => void invites.refetch()} />
      {invites.isSuccess && !entries.length && <EmptyPanel>{t("room_invites_empty")}</EmptyPanel>}
      {entries.length > 0 && (
        <ul className="divide-y divide-line border-t border-line">
          {entries.map((invite) => {
            const active = invite.revokedAt === null && Date.parse(invite.expiresAt) > now;
            return (
              <li key={invite.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="text-sm font-medium text-ink">{t(inviteScopeLabels[invite.scope])}</p>
                  <p className="mt-0.5 text-xs text-ink-soft">
                    {invite.revokedAt
                      ? t("room_invite_revoked")
                      : active
                        ? t("room_invite_expires", { date: formatDate(invite.expiresAt) })
                        : t("room_invite_expired")}
                  </p>
                </div>
                {active && (
                  <Button variant="ghost" size="sm" disabled={revoke.isPending} onClick={() => setRevoking(invite.id)}>
                    {t("room_invite_revoke")}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {invites.hasNextPage && (
        <LoadMore pending={invites.isFetchingNextPage} onClick={() => void invites.fetchNextPage()} />
      )}
      {revoke.isError && (
        <p role="alert" className="text-sm text-flag">
          {t("common_error")}
        </p>
      )}
      {revoking && (
        <ConfirmDialog
          open
          danger
          title={t("room_invite_revoke_title")}
          confirmLabel={t("room_invite_revoke")}
          cancelLabel={t("common_cancel")}
          onCancel={() => setRevoking(null)}
          onConfirm={() => {
            revoke.mutate(revoking);
            setRevoking(null);
          }}
        />
      )}
    </section>
  );
}

function ClassroomJoinCode({
  code,
  url,
  hasCurrentActivity,
}: {
  code: string;
  url: string;
  hasCurrentActivity: boolean;
}) {
  const t = useT();
  const [copied, setCopied] = useState<"code" | "url" | null>(null);
  const [copyFailed, setCopyFailed] = useState<"code" | "url" | null>(null);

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
    <div className="space-y-3">
      <p className="text-sm text-ink-soft">{t("classroom_code_hint")}</p>
      {!hasCurrentActivity && (
        <div role="note" className="space-y-1 rounded-xl border border-line-strong bg-paper-deep p-3 text-sm text-ink">
          <p>{t("classroom_invite_needs_topic")}</p>
          <p className="text-xs text-ink-soft">{t("classroom_code_use_link_hint")}</p>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-line bg-paper p-3">
        <div className="shrink-0">
          <QrBlock url={url} size={112} />
        </div>
        <div className="min-w-0 flex-1 basis-44 space-y-2">
          <p className="font-mono text-2xl font-semibold tracking-[0.25em] text-ink">{code}</p>
          <p className="break-all font-mono text-xs text-ink-soft">{absoluteUrl(url)}</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => void copy("code", code)}>
              <Copy className="size-3.5" aria-hidden />
              {copied === "code" ? t("setup_copied") : t("classroom_code_copy")}
            </Button>
            <Button variant="outline" size="sm" onClick={() => void copy("url", absoluteUrl(url))}>
              <Copy className="size-3.5" aria-hidden />
              {copied === "url" ? t("setup_copied") : t("setup_copy")}
            </Button>
          </div>
          {copyFailed && (
            <p role="alert" className="text-sm text-flag">
              {t(copyFailed === "code" ? "classroom_code_copy_failed" : "room_copy_failed")}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
