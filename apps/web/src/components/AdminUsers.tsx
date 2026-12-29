import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AdminUser, AdminUserUpdateInput } from "@socrates/contract";
import { PASSWORD_MAX, PASSWORD_MIN } from "@socrates/contract";
import { ApiError, client } from "@/api";
import { apiErrorMessage } from "@/api/errors";
import { adminUsersOptions } from "@/api/queries";
import { AdminBulkUsers } from "@/components/AdminBulkUsers";
import { Button, Card, ConfirmDialog, Field, Input, Spinner, cn, Truncate } from "@/components/ui";
import { canDemoteAdmin, filterAdminUsers } from "@/lib/adminAccounts";
import { useFormatDate, useT } from "@/i18n";

interface RoleChange {
  user: AdminUser;
  nextIsAdmin: boolean;
}

export function AdminUsers() {
  const t = useT();
  const queryClient = useQueryClient();
  const users = useQuery(adminUsersOptions);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [created, setCreated] = useState<string | null>(null);
  const [disabling, setDisabling] = useState<AdminUser | null>(null);
  const [roleChange, setRoleChange] = useState<RoleChange | null>(null);
  const [search, setSearch] = useState("");

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: adminUsersOptions.queryKey });
  };

  const create = useMutation({
    mutationFn: () => client.platform.users.create({ name: name.trim(), email: email.trim(), password }),
    onSuccess: async (user) => {
      setCreated(user.name);
      setName("");
      setEmail("");
      setPassword("");
      await invalidate();
    },
  });

  const update = useMutation({
    mutationFn: (input: AdminUserUpdateInput) => client.platform.users.update(input),
    onSuccess: async () => {
      setDisabling(null);
      setRoleChange(null);
      await invalidate();
    },
  });

  const visible = users.data ? filterAdminUsers(users.data, search) : [];
  const allUsers = users.data ?? [];

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <h2 className="mb-4 font-serif text-lg">{t("admin_create_title")}</h2>
        <p className="mb-4 text-[13px] leading-relaxed text-ink-soft">{t("admin_create_desc")}</p>
        <form
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (!create.isPending) create.mutate();
          }}
        >
          <Field label={t("admin_create_name")}>
            <Input value={name} onChange={(event) => setName(event.target.value)} required maxLength={80} />
          </Field>
          <Field label={t("admin_create_email")}>
            <Input
              type="email"
              autoComplete="off"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </Field>
          <Field
            label={t("admin_create_password")}
            hint={t("password_length_hint", { min: PASSWORD_MIN, max: PASSWORD_MAX })}
          >
            <Input
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              minLength={PASSWORD_MIN}
              maxLength={PASSWORD_MAX}
            />
          </Field>
          <div className="flex items-end">
            <Button
              type="submit"
              disabled={create.isPending || !name.trim() || !email.trim() || password.length < PASSWORD_MIN}
            >
              {create.isPending ? <Spinner /> : null}
              {t("admin_create_submit")}
            </Button>
          </div>
          {create.isError && (
            <p role="alert" className="text-[13px] text-flag sm:col-span-2">
              {create.error instanceof ApiError && create.error.code === "conflict"
                ? t("admin_create_failed")
                : apiErrorMessage(t, create.error)}
            </p>
          )}
          {created && (
            <p className="text-[13px] text-moss sm:col-span-2">{t("admin_create_done", { name: created })}</p>
          )}
        </form>
      </Card>

      <AdminBulkUsers />

      <section>
        <h2 className="mb-3 font-serif text-lg">{t("admin_list_title")}</h2>
        <div className="mb-3">
          <Field label={t("admin_search_users")}>
            <Input
              type="search"
              autoComplete="off"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </Field>
        </div>
        {update.isError && (
          <p role="alert" className="mb-3 text-[13px] text-flag">
            {apiErrorMessage(t, update.error)}
          </p>
        )}
        {users.isPending ? (
          <div className="flex justify-center py-10">
            <Spinner className="h-6 w-6" />
          </div>
        ) : users.isError ? (
          <Card className="p-6 text-sm text-ink-soft">{t("common_error")}</Card>
        ) : visible.length === 0 ? (
          <Card className="p-6 text-sm text-ink-soft">{t("admin_search_empty")}</Card>
        ) : (
          <ul className="space-y-3">
            {visible.map((user) => (
              <UserRow
                key={user.id}
                user={user}
                busy={update.isPending && update.variables?.id === user.id}
                canDemote={canDemoteAdmin(allUsers, user)}
                onDisable={setDisabling}
                onRestore={(id) => update.mutate({ id, disabled: false })}
                onRoleChange={(nextIsAdmin) => setRoleChange({ user, nextIsAdmin })}
              />
            ))}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={disabling !== null}
        danger
        busy={update.isPending}
        title={disabling ? t("admin_disable_title", { name: disabling.name }) : ""}
        body={t("admin_disable_body")}
        confirmLabel={t("admin_disable")}
        cancelLabel={t("common_cancel")}
        onConfirm={() => {
          if (disabling) update.mutate({ id: disabling.id, disabled: true });
        }}
        onCancel={() => setDisabling(null)}
      />

      <ConfirmDialog
        open={roleChange !== null}
        danger={roleChange?.nextIsAdmin === false}
        busy={update.isPending}
        title={
          roleChange === null
            ? ""
            : roleChange.nextIsAdmin
              ? t("admin_promote_title", { name: roleChange.user.name })
              : t("admin_demote_title", { name: roleChange.user.name })
        }
        body={roleChange?.nextIsAdmin === false ? t("admin_demote_body") : t("admin_promote_body")}
        confirmLabel={roleChange?.nextIsAdmin === false ? t("admin_demote") : t("admin_promote")}
        cancelLabel={t("common_cancel")}
        onConfirm={() => {
          if (roleChange) update.mutate({ id: roleChange.user.id, isAdmin: roleChange.nextIsAdmin });
        }}
        onCancel={() => setRoleChange(null)}
      />
    </div>
  );
}

function UserRow({
  user,
  busy,
  canDemote,
  onDisable,
  onRestore,
  onRoleChange,
}: {
  user: AdminUser;
  busy: boolean;
  canDemote: boolean;
  onDisable: (user: AdminUser) => void;
  onRestore: (id: string) => void;
  onRoleChange: (nextIsAdmin: boolean) => void;
}) {
  const t = useT();
  const formatDate = useFormatDate();
  return (
    <Card className={cn("p-5", user.disabled && "opacity-70")}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <b className="font-serif text-[15.5px]">{user.name}</b>
            {user.isAdmin && <Badge tone="ember">{t("admin_badge_admin")}</Badge>}
            {user.disabled && <Badge tone="flag">{t("admin_badge_disabled")}</Badge>}
          </div>
          <p className="mt-0.5 truncate text-xs text-ink-faint">
            <Truncate text={user.email ?? "—"} kind="body" />
          </p>
          <p className="text-[11.5px] text-ink-faint">{t("admin_created_at", { date: formatDate(user.createdAt) })}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {user.isAdmin ? (
            <Button
              variant="outline"
              size="sm"
              disabled={busy || !canDemote}
              title={canDemote ? undefined : t("admin_demote_sole")}
              aria-label={t("admin_demote_label", { name: user.name })}
              onClick={() => onRoleChange(false)}
            >
              {t("admin_demote")}
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              disabled={busy || user.disabled}
              title={user.disabled ? t("admin_promote_disabled") : undefined}
              aria-label={t("admin_promote_label", { name: user.name })}
              onClick={() => onRoleChange(true)}
            >
              {t("admin_promote")}
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            disabled={busy || user.isAdmin}
            onClick={() => (user.disabled ? onRestore(user.id) : onDisable(user))}
          >
            {user.disabled ? t("admin_enable") : t("admin_disable")}
          </Button>
        </div>
      </div>
    </Card>
  );
}

function Badge({ tone, children }: { tone: "ember" | "moss" | "flag" | "plain"; children: React.ReactNode }) {
  const tones = {
    ember: "bg-ember-wash text-ember",
    moss: "bg-moss-wash text-moss",
    flag: "bg-flag-wash text-flag",
    plain: "bg-paper-deep text-ink-faint",
  } as const;
  return <span className={cn("rounded-full px-2.5 py-0.5 text-[11.5px]", tones[tone])}>{children}</span>;
}
