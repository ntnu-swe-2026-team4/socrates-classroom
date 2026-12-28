import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { RoutingGroup, RoutingTrafficClass } from "@socrates/contract";
import { RoutingMemberInputSchema } from "@socrates/contract";
import { GripVertical, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { client } from "@/api";
import { apiErrorMessage } from "@/api/errors";
import { routingOptions, teacherKeysOptions } from "@/api/queries";
import { ProviderIcon } from "@/components/ProviderKeys";
import { Card, cn, ConfirmDialog, Truncate } from "@/components/ui";
import { useSortableOrder, type SortHandleProps } from "@/hooks/useSortableOrder";
import { useT } from "@/i18n";

const memberKey = (provider: string, model: string): string => JSON.stringify({ provider, model });

const memberOf = (key: string): { provider: string; model: string } => RoutingMemberInputSchema.parse(JSON.parse(key));

const TRAFFIC_CLASSES: readonly RoutingTrafficClass[] = ["interactive", "judgment", "batch"];

const bindingInputOf = (trafficClass: RoutingTrafficClass, value: string | null) =>
  trafficClass === "interactive"
    ? { interactive: value }
    : trafficClass === "judgment"
      ? { judgment: value }
      : { batch: value };

export function RoutingGroups() {
  const t = useT();
  const queryClient = useQueryClient();
  const settings = useQuery(routingOptions);
  const keys = useQuery(teacherKeysOptions);
  const [nameDraft, setNameDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<RoutingGroup | null>(null);

  const groups = settings.data?.groups ?? [];
  const bindings = settings.data?.bindings ?? { interactive: null, judgment: null, batch: null };
  const ownedModels = useMemo(
    () =>
      (keys.data ?? []).flatMap((entry) =>
        entry.models.map((modelRow) => ({ provider: entry.provider, model: modelRow.model })),
      ),
    [keys.data],
  );

  const refresh = () => queryClient.invalidateQueries({ queryKey: routingOptions.queryKey });

  const applyMembers = async (groupId: string, members: { provider: string; model: string }[]) => {
    const optimistic = members.map((member, sortOrder) => ({ ...member, sortOrder }));
    const previousMembers = queryClient
      .getQueryData(routingOptions.queryKey)
      ?.groups.find((group) => group.id === groupId)?.members;
    queryClient.setQueryData(routingOptions.queryKey, (current) =>
      current
        ? {
            ...current,
            groups: current.groups.map((group) => (group.id === groupId ? { ...group, members: optimistic } : group)),
          }
        : current,
    );
    try {
      await client.routing.groupMembers({ id: groupId, members });
    } catch (error) {
      queryClient.setQueryData(routingOptions.queryKey, (current) => {
        if (!current) return current;
        return {
          ...current,
          groups: current.groups.map((group) => {
            if (group.id !== groupId) return group;
            const stillOptimistic =
              group.members.length === optimistic.length &&
              optimistic.every(
                (member, index) =>
                  group.members[index]?.provider === member.provider && group.members[index]?.model === member.model,
              );
            return stillOptimistic && previousMembers ? { ...group, members: previousMembers } : group;
          }),
        };
      });
      await refresh().catch(() => undefined);
      throw error;
    }
  };

  const run = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      await action();
      await refresh();
    } catch (err) {
      setError(apiErrorMessage(t, err));
    }
  };

  const createGroup = (event: React.FormEvent) => {
    event.preventDefault();
    const name = nameDraft.trim();
    if (!name || busy) return;
    setBusy(true);
    void run(async () => {
      await client.routing.groupCreate({ name });
      setNameDraft("");
    }).finally(() => setBusy(false));
  };

  return (
    <Card id="routing-groups" className="flex flex-col gap-stack">
      <div className="flex flex-col gap-1">
        <h2 className="font-serif text-[17px] text-ink">{t("settings_routing_title")}</h2>
        <p className="text-[13px] leading-relaxed text-ink-soft">{t("settings_routing_desc")}</p>
      </div>

      {error ? (
        <p role="alert" className="text-[13px] text-flag">
          {error}
        </p>
      ) : null}

      <ul className="flex flex-col gap-stack">
        {groups.map((group) => (
          <GroupCard
            key={group.id}
            group={group}
            ownedModels={ownedModels}
            boundClasses={TRAFFIC_CLASSES.filter((tc) => bindings[tc] === group.id)}
            onRename={(name) => void run(() => client.routing.groupRename({ id: group.id, name }))}
            onDelete={() => setConfirmTarget(group)}
            onMembers={(members) => run(() => applyMembers(group.id, members))}
            onError={setError}
          />
        ))}
      </ul>

      {groups.length === 0 && !settings.isLoading ? (
        <p className="text-[13px] text-ink-faint">{t("settings_routing_empty")}</p>
      ) : null}

      <form onSubmit={createGroup} className="flex flex-wrap items-center gap-inline">
        <input
          type="text"
          value={nameDraft}
          maxLength={80}
          onChange={(event) => setNameDraft(event.target.value)}
          placeholder={t("settings_routing_group_name_placeholder")}
          aria-label={t("settings_routing_group_name")}
          className="touch-target min-w-0 flex-[1_1_10rem] rounded-lg border border-line-strong bg-paper px-3 py-1.5 text-[13px] text-ink"
        />
        <button
          type="submit"
          disabled={busy || nameDraft.trim() === ""}
          className="touch-target flex items-center gap-inline cursor-pointer rounded-full bg-ember px-4 py-1.5 text-[13px] font-semibold text-on-ember transition-opacity disabled:opacity-40"
        >
          <Plus className="size-4" aria-hidden />
          {t("settings_routing_add_group")}
        </button>
      </form>

      <section
        aria-label={t("settings_routing_bindings")}
        className="flex flex-col gap-inline border-t border-line pt-4"
      >
        <p className="font-serif text-[15.5px] text-ink">{t("settings_routing_bindings")}</p>
        <p className="text-[12.5px] leading-relaxed text-ink-soft">{t("settings_routing_bindings_desc")}</p>
        <div className="grid grid-cols-1 gap-inline sm:grid-cols-3">
          {TRAFFIC_CLASSES.map((trafficClass) => (
            <label key={trafficClass} className="flex flex-col gap-1">
              <span className="text-[12px] font-medium text-ink-soft">
                {t(`settings_routing_class_${trafficClass}` as const)}
              </span>
              <select
                value={bindings[trafficClass] ?? ""}
                onChange={(event) =>
                  void run(async () => {
                    const value = event.target.value === "" ? null : event.target.value;
                    await client.routing.bindings(bindingInputOf(trafficClass, value));
                  })
                }
                aria-label={t(`settings_routing_class_${trafficClass}` as const)}
                className="rounded-lg border border-line-strong bg-paper px-2.5 py-1.5 text-[13px] text-ink"
              >
                <option value="">{t("settings_routing_binding_fallback")}</option>
                {groups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </section>

      <ConfirmDialog
        open={confirmTarget !== null}
        title={confirmTarget ? t("settings_routing_confirm_delete_title", { name: confirmTarget.name }) : ""}
        body={confirmTarget ? t("settings_routing_confirm_delete_message") : null}
        confirmLabel={t("settings_keys_confirm_remove")}
        cancelLabel={t("settings_keys_cancel")}
        onConfirm={() => {
          const target = confirmTarget;
          setConfirmTarget(null);
          if (target) void run(() => client.routing.groupDelete({ id: target.id }));
        }}
        onCancel={() => setConfirmTarget(null)}
      />
    </Card>
  );
}

function GroupCard({
  group,
  ownedModels,
  boundClasses,
  onRename,
  onDelete,
  onMembers,
  onError,
}: {
  group: RoutingGroup;
  ownedModels: { provider: string; model: string }[];
  boundClasses: RoutingTrafficClass[];
  onRename: (name: string) => void;
  onDelete: () => void;
  onMembers: (members: { provider: string; model: string }[]) => Promise<void>;
  onError: (message: string) => void;
}) {
  const t = useT();
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(group.name);
  const [provider, setProvider] = useState("");
  const [model, setModel] = useState("");
  const focusName = (element: HTMLInputElement | null): void => {
    element?.focus();
  };

  const inGroup = new Set(group.members.map((member) => memberKey(member.provider, member.model)));
  const sort = useSortableOrder({
    ids: group.members.map((member) => memberKey(member.provider, member.model)),
    save: (keys) => onMembers(keys.map(memberOf)),
    onError: (error) => onError(apiErrorMessage(t, error)),
  });

  const providers = [...new Set(ownedModels.map((entry) => entry.provider))];
  const modelChoices = ownedModels.filter(
    (entry) => entry.provider === provider && !inGroup.has(memberKey(entry.provider, entry.model)),
  );

  const startRename = () => {
    setNameDraft(group.name);
    setEditingName(true);
  };

  const saveRename = () => {
    const name = nameDraft.trim();
    setEditingName(false);
    if (name === "" || name === group.name) return;
    onRename(name);
  };

  const addMember = () => {
    if (provider === "" || model === "") return;
    void onMembers([...sort.order.map(memberOf), { provider, model }]);
    setModel("");
  };

  return (
    <li className="flex flex-col gap-stack rounded-xl border border-line bg-paper px-3 py-3">
      <div className="flex flex-wrap items-center gap-inline">
        {editingName ? (
          <span className="flex items-center gap-1">
            <input
              type="text"
              ref={focusName}
              value={nameDraft}
              maxLength={80}
              onChange={(event) => setNameDraft(event.target.value)}
              aria-label={t("settings_routing_group_name")}
              className="w-40 rounded-md border border-line-strong bg-paper px-2 py-1 text-[14px] text-ink"
            />
            <button
              type="button"
              onClick={saveRename}
              aria-label={t("settings_routing_save")}
              className="touch-target cursor-pointer rounded-full bg-ember px-2.5 py-1 text-[12px] font-semibold text-on-ember"
            >
              ✓
            </button>
            <button
              type="button"
              onClick={() => setEditingName(false)}
              aria-label={t("settings_keys_cancel")}
              className="touch-target cursor-pointer rounded-md px-1.5 py-1 text-[12px] text-ink-faint hover:text-ink"
            >
              ✕
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={startRename}
            aria-label={`${t("settings_routing_rename")} ${group.name}`}
            title={t("settings_routing_rename")}
            className="touch-target cursor-pointer rounded-md px-1 text-left text-[14.5px] font-medium text-ink hover:underline"
          >
            <Truncate text={group.name} kind="title" />
          </button>
        )}
        <span className="rounded-full border border-line bg-paper-deep px-2.5 py-0.5 text-[11.5px] text-ink-soft">
          {t("settings_routing_strategy_order")}
        </span>
        {boundClasses.map((trafficClass) => (
          <span
            key={trafficClass}
            className="rounded-full border border-moss/40 bg-moss/10 px-2.5 py-0.5 text-[11.5px] text-moss"
          >
            {t(`settings_routing_class_${trafficClass}` as const)}
          </span>
        ))}
        <button
          type="button"
          onClick={onDelete}
          aria-label={`${t("settings_routing_delete")} ${group.name}`}
          className="touch-target ml-auto cursor-pointer rounded-md px-1.5 py-1 text-[12.5px] text-ink-faint hover:text-flag"
        >
          {t("settings_routing_delete")}
        </button>
      </div>

      {group.members.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {sort.order.map((key) => {
            const member = memberOf(key);
            return (
              <li
                key={key}
                data-sort-id={key}
                className="flex items-center gap-inline rounded-lg border border-line bg-card px-2.5 py-1.5"
              >
                <SortHandle handleProps={sort.handleProps} label={t("settings_keys_drag")} model={member.model} />
                <ProviderIcon id={member.provider} className="h-5 w-5 shrink-0" />
                <span className="min-w-0 flex-1 truncate font-mono text-[13px] text-ink">
                  <Truncate text={member.model} kind="title" />
                </span>
                <span className="hidden font-mono text-[11.5px] text-ink-faint sm:inline">{member.provider}</span>
                <button
                  type="button"
                  onClick={() => void onMembers(sort.order.filter((entry) => entry !== key).map(memberOf))}
                  aria-label={`${t("settings_routing_remove_member")} ${member.model}`}
                  className="touch-target cursor-pointer rounded-md px-1.5 py-1 text-ink-faint hover:text-flag"
                >
                  ✕
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-[12.5px] text-ink-faint">{t("settings_routing_no_members")}</p>
      )}

      <div className="flex flex-wrap items-center gap-inline">
        <select
          value={provider}
          onChange={(event) => {
            setProvider(event.target.value);
            setModel("");
          }}
          aria-label={t("settings_routing_member_provider")}
          className={cn(
            "rounded-lg border border-line-strong bg-paper px-2.5 py-1.5 text-[13px] text-ink",
            provider === "" && "text-ink-faint",
          )}
        >
          <option value="">{t("settings_routing_member_provider")}</option>
          {providers.map((id) => (
            <option key={id} value={id}>
              {id}
            </option>
          ))}
        </select>
        <select
          value={model}
          onChange={(event) => setModel(event.target.value)}
          aria-label={t("settings_routing_member_model")}
          disabled={provider === ""}
          className={cn(
            "min-w-0 flex-1 rounded-lg border border-line-strong bg-paper px-2.5 py-1.5 text-[13px] text-ink disabled:opacity-40",
            model === "" && "text-ink-faint",
          )}
        >
          <option value="">{t("settings_routing_member_model")}</option>
          {modelChoices.map((entry) => (
            <option key={entry.model} value={entry.model}>
              {entry.model}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={addMember}
          disabled={provider === "" || model === ""}
          className="touch-target cursor-pointer rounded-full border border-line-strong px-3 py-1.5 text-[12.5px] font-medium text-ink transition-opacity hover:bg-paper-deep disabled:opacity-40"
        >
          {t("settings_routing_add_member")}
        </button>
      </div>
      {ownedModels.length === 0 ? (
        <p className="text-[12px] text-ink-faint">{t("settings_routing_no_models")}</p>
      ) : null}
    </li>
  );
}

function SortHandle({ handleProps, label, model }: { handleProps: SortHandleProps; label: string; model: string }) {
  return (
    <button
      type="button"
      {...handleProps}
      aria-label={`${label} ${model}`}
      title={label}
      className="cursor-grab touch-none rounded-md p-1 text-ink-faint hover:text-ink active:cursor-grabbing"
    >
      <GripVertical className="size-4" aria-hidden />
    </button>
  );
}
