import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { GripVertical, ShieldCheck } from "lucide-react";
import type { AdminKeyStatus, AdminTeacherKeyStatus } from "@socrates/contract";
import { ApiError, client } from "@/api";
import { apiErrorMessage } from "@/api/errors";
import {
  adminKeyProviderModelsOptions,
  adminKeysOptions,
  adminPlatformChainOptions,
  adminTeacherKeysOptions,
  keyProvidersOptions,
} from "@/api/queries";
import { ProviderIcon } from "@/components/ProviderKeys";
import {
  Button,
  Card,
  ConfirmDialog,
  Field,
  FormDialog,
  Input,
  SectionTitle,
  Spinner,
  cn,
  Truncate,
} from "@/components/ui";
import { useSortableOrder, type SortHandleProps } from "@/hooks/useSortableOrder";
import { useFormatDate, useT, type Translate } from "@/i18n";
import { focusNextIn, focusRestoreOnUnmount } from "@/lib/focus";
import { providerKind, type ProviderKind } from "@/lib/providers";

type ConfirmTarget = { kind: "provider" } | { kind: "model"; model: string };
type LimitEdit = { model: string; draft: string };
type QuotaEdit = { draft: string };

const parseLimitDraft = (draft: string): number | null | "invalid" => {
  const trimmed = draft.trim();
  if (trimmed === "") return null;
  const value = Number(trimmed);
  return Number.isInteger(value) && value >= 1 && value <= 100 ? value : "invalid";
};

const parseQuotaDraft = (draft: string): number | null | "invalid" => {
  const trimmed = draft.trim();
  if (trimmed === "") return null;
  const value = Number(trimmed);
  return Number.isFinite(value) && value > 0 && value <= 100000 ? value : "invalid";
};

function errorText(t: Translate, error: unknown): string {
  return error instanceof ApiError && error.code === "conflict" ? t("admin_providers_conflict") : t("common_error");
}

export function AdminProviderKeys() {
  const t = useT();
  return (
    <div className="space-y-8">
      <AdminKeysSection />
      <TeacherKeysSurvey />
      <PlatformChain />
      <p className="flex items-center gap-2 text-[12.5px] text-ink-faint">
        <ShieldCheck className="size-4 shrink-0" aria-hidden />
        {t("admin_providers_zdr_note")}
      </p>
    </div>
  );
}

function AdminKeysSection() {
  const t = useT();
  const queryClient = useQueryClient();
  const keys = useQuery(adminKeysOptions);
  const invalidate = () => queryClient.invalidateQueries({ queryKey: adminKeysOptions.queryKey });

  const [expanded, setExpanded] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [zdr, setZdr] = useState<{ target: AdminKeyStatus; draft: string } | null>(null);
  const verifiedToday = new Date().toISOString().slice(0, 10);

  const approveZdr = useMutation({
    mutationFn: (input: { id: string; retentionSource: string; verifiedAt: string }) =>
      client.platform.keys.zdr({
        id: input.id,
        retentionSource: input.retentionSource,
        verifiedAt: input.verifiedAt,
      }),
    onSuccess: async () => {
      setZdr(null);
      setError(null);
      await invalidate();
    },
  });

  const list = keys.data ?? [];

  const sort = useSortableOrder({
    ids: list.map((entry) => entry.id),
    save: async (ids) => {
      await client.platform.keys.order({ keys: ids });
      setError(null);
      await invalidate();
    },
    onError: (error: unknown) => setError(apiErrorMessage(t, error)),
  });
  const byId = useMemo(() => new Map(list.map((entry) => [entry.id, entry])), [list]);

  return (
    <section>
      <SectionTitle>{t("admin_providers_pool_title")}</SectionTitle>
      <Card className="flex flex-col gap-4 p-5">
        <div className="flex items-center gap-3">
          <p className="min-w-0 flex-1 text-[13px] leading-relaxed text-ink-soft">{t("admin_providers_pool_desc")}</p>
          <Button
            size="sm"
            onClick={() => {
              setError(null);
              setSheetOpen(true);
            }}
          >
            {t("admin_providers_add")}
          </Button>
        </div>

        {error ? (
          <p role="alert" className="text-[13px] text-flag">
            {error}
          </p>
        ) : null}

        {keys.isPending ? (
          <div className="flex justify-center py-6">
            <Spinner className="h-6 w-6" />
          </div>
        ) : keys.isError ? (
          <p role="alert" className="text-[13px] text-flag">
            {t("common_error")}
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {sort.order.map((id) => {
              const entry = byId.get(id);
              if (!entry) return null;
              return (
                <AdminKeyRow
                  key={entry.id}
                  entry={entry}
                  expanded={expanded === entry.id}
                  handleProps={sort.handleProps}
                  onToggle={() => setExpanded(expanded === entry.id ? null : entry.id)}
                  onZdr={(target) => {
                    approveZdr.reset();
                    setZdr({ target, draft: target.zdr.status === "approved" ? target.zdr.retentionSource : "" });
                  }}
                  onError={(error: unknown) => setError(apiErrorMessage(t, error))}
                />
              );
            })}
          </ul>
        )}
        {keys.data && keys.data.length === 0 ? (
          <p className="text-[13px] text-ink-faint">{t("admin_providers_pool_empty")}</p>
        ) : null}

        {sheetOpen ? (
          <AdminKeySheet
            owned={new Set(list.map((entry) => entry.provider))}
            onClose={() => setSheetOpen(false)}
            onSaved={(id) => {
              void invalidate();
              setSheetOpen(false);
              setExpanded(id);
            }}
          />
        ) : null}

        <FormDialog
          open={zdr !== null}
          title={zdr ? t("admin_providers_zdr_title", { provider: zdr.target.provider }) : ""}
          description={t("admin_providers_zdr_desc")}
          submitLabel={t("admin_providers_zdr_approve")}
          cancelLabel={t("settings_keys_cancel")}
          canSubmit={Boolean(zdr?.draft.trim())}
          submitting={approveZdr.isPending}
          onSubmit={() => {
            if (zdr)
              approveZdr.mutate({
                id: zdr.target.id,
                retentionSource: zdr.draft.trim(),
                verifiedAt: new Date().toISOString().slice(0, 10),
              });
          }}
          onCancel={() => setZdr(null)}
        >
          <Field label={t("admin_providers_zdr_source")}>
            <Input
              type="url"
              value={zdr?.draft ?? ""}
              placeholder="https://…"
              required
              onChange={(event) => setZdr((current) => current && { ...current, draft: event.target.value })}
            />
          </Field>
          <p className="text-[12px] leading-relaxed text-ink-faint">
            {t("admin_providers_zdr_verified", { date: verifiedToday })}
          </p>
          {approveZdr.isError && (
            <p role="alert" className="text-[13px] text-flag">
              {errorText(t, approveZdr.error)}
            </p>
          )}
        </FormDialog>
      </Card>
    </section>
  );
}

function AdminKeyRow({
  entry,
  expanded,
  handleProps,
  onToggle,
  onZdr,
  onError,
}: {
  entry: AdminKeyStatus;
  expanded: boolean;
  handleProps: SortHandleProps;
  onToggle: () => void;
  onZdr: (entry: AdminKeyStatus) => void;
  onError: (error: unknown) => void;
}) {
  const t = useT();
  return (
    <li
      data-provider={entry.provider}
      data-sort-id={entry.id}
      className="flex flex-col overflow-hidden rounded-xl border border-line bg-paper"
    >
      <div className="flex items-center gap-3 px-3 py-2">
        <button
          type="button"
          {...handleProps}
          aria-label={`${t("settings_keys_drag")} ${entry.provider}`}
          title={t("settings_keys_drag")}
          className="cursor-grab touch-none rounded-md p-1 text-ink-faint hover:text-ink active:cursor-grabbing"
        >
          <ProviderIcon id={entry.provider} className="h-6 w-6" />
        </button>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          className="flex min-w-0 flex-1 cursor-pointer flex-col items-start gap-0.5 rounded-md text-left"
        >
          <span className="flex items-center gap-2">
            <span className="text-[14.5px] font-medium text-ink">{entry.provider}</span>
            <span className="rounded-full border border-line bg-paper-deep px-2 py-0.5 text-[11.5px] text-ink-soft">
              {entry.models.length === 1
                ? t("settings_keys_one_model")
                : t("settings_keys_models", { n: entry.models.length })}
            </span>
            {entry.zdr.status === "approved" ? (
              entry.zdr.stale ? (
                <Badge tone="flag">{t("admin_providers_zdr_stale")}</Badge>
              ) : (
                <Badge tone="moss">{t("admin_providers_zdr_approved")}</Badge>
              )
            ) : (
              <Badge tone="flag">{t("admin_providers_zdr_unverified")}</Badge>
            )}
          </span>
          <span className="font-mono text-[12px] text-ink-faint">
            <span>····{entry.last4}</span>
            {entry.monthlyQuotaUsd !== null ? (
              <span> · {t("admin_providers_quota", { n: entry.monthlyQuotaUsd })}</span>
            ) : null}
          </span>
        </button>
        {(entry.zdr.status !== "approved" || entry.zdr.stale) && (
          <Button variant="outline" size="sm" onClick={() => onZdr(entry)}>
            {t("admin_providers_zdr_approve")}
          </Button>
        )}
        <span aria-hidden className={cn("pr-1 text-ink-faint transition-transform", expanded && "rotate-90")}>
          ▸
        </span>
      </div>
      {expanded ? <AdminKeyEditor entry={entry} onError={onError} onZdr={onZdr} /> : null}
    </li>
  );
}

function AdminKeyEditor({
  entry,
  onError,
  onZdr,
}: {
  entry: AdminKeyStatus;
  onError: (error: unknown) => void;
  onZdr: (entry: AdminKeyStatus) => void;
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const models = useQuery(adminKeyProviderModelsOptions(entry.provider));
  const [search, setSearch] = useState("");
  const [limitEdit, setLimitEdit] = useState<LimitEdit | null>(null);
  const [quotaEdit, setQuotaEdit] = useState<QuotaEdit | null>(null);
  const [keyDraft, setKeyDraft] = useState("");
  const [confirmTarget, setConfirmTarget] = useState<ConfirmTarget | null>(null);
  const limitInvalid = limitEdit !== null && parseLimitDraft(limitEdit.draft) === "invalid";
  const quotaInvalid = quotaEdit !== null && parseQuotaDraft(quotaEdit.draft) === "invalid";

  const refresh = () => queryClient.invalidateQueries({ queryKey: adminKeysOptions.queryKey });

  const sort = useSortableOrder({
    ids: entry.models.map((modelRow) => modelRow.model),
    save: async (models) => {
      await client.platform.keys.modelsOrder({ id: entry.id, models });
      await refresh();
    },
    onError,
  });
  const byModel = useMemo(() => new Map(entry.models.map((modelRow) => [modelRow.model, modelRow])), [entry.models]);

  const catalog = models.data ?? [];
  const owned = new Set(entry.models.map((modelRow) => modelRow.model));
  const results =
    search === ""
      ? []
      : catalog
          .filter(
            (model) =>
              !owned.has(model.id) &&
              (model.id.toLowerCase().includes(search.toLowerCase()) ||
                model.name.toLowerCase().includes(search.toLowerCase())),
          )
          .slice(0, 24);

  const run = async (action: () => Promise<void>) => {
    try {
      await action();
      await refresh();
    } catch (err) {
      onError(err);
    }
  };

  const addModel = (model: string) =>
    run(async () => {
      await client.platform.keys.modelUpsert({ id: entry.id, model });
      setSearch("");
    });

  const saveLimit = () => {
    const session = limitEdit;
    if (!session) return;
    const parsed = parseLimitDraft(session.draft);
    if (parsed === "invalid") return;
    run(async () => {
      await client.platform.keys.modelUpsert({ id: entry.id, model: session.model, maxConcurrency: parsed });
      setLimitEdit(null);
    });
  };

  const saveQuota = () => {
    const session = quotaEdit;
    if (!session) return;
    const parsed = parseQuotaDraft(session.draft);
    if (parsed === "invalid") return;
    run(async () => {
      await client.platform.keys.update({ id: entry.id, monthlyQuotaUsd: parsed });
      setQuotaEdit(null);
    });
  };

  const replaceKey = () =>
    run(async () => {
      if (!keyDraft) return;
      await client.platform.keys.update({ id: entry.id, key: keyDraft });
      setKeyDraft("");
    });

  const confirmedRemoval = () =>
    run(async () => {
      const target = confirmTarget;
      setConfirmTarget(null);
      if (target?.kind === "provider") await client.platform.keys.remove({ id: entry.id });
      else if (target?.kind === "model") await client.platform.keys.modelRemove({ id: entry.id, model: target.model });
    });

  return (
    <div className="flex flex-col gap-3 border-t border-line bg-card px-3 py-3">
      {entry.zdr.status !== "approved" || entry.zdr.stale ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => onZdr(entry)}>
            {t("admin_providers_zdr_approve")}
          </Button>
          <span className="text-[12px] text-ink-faint">{t("admin_providers_zdr_desc")}</span>
        </div>
      ) : null}

      <ul className="flex flex-col gap-1">
        {sort.order.map((model) => {
          const modelRow = byModel.get(model);
          if (!modelRow) return null;
          return (
            <li
              key={modelRow.model}
              data-sort-id={modelRow.model}
              className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-paper px-2.5 py-1.5"
            >
              <button
                type="button"
                {...sort.handleProps}
                aria-label={`${t("settings_keys_drag")} ${modelRow.model}`}
                title={t("settings_keys_drag")}
                className="cursor-grab touch-none rounded-md p-1 text-ink-faint hover:text-ink active:cursor-grabbing"
              >
                <GripVertical className="size-4" aria-hidden />
              </button>
              <span className="min-w-0 flex-1 truncate font-mono text-[13px] text-ink">
                <Truncate text={modelRow.model} kind="title" />
              </span>
              {limitEdit?.model === modelRow.model ? (
                <span className="flex items-center gap-1">
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={limitEdit.draft}
                    onChange={(event) => setLimitEdit({ model: modelRow.model, draft: event.target.value })}
                    placeholder={t("settings_keys_concurrency_default")}
                    aria-label={t("settings_keys_edit_concurrency")}
                    className="w-20 rounded-md border border-line-strong bg-paper px-2 py-1 text-[13px] text-ink"
                  />
                  <button
                    type="button"
                    onClick={saveLimit}
                    aria-label={t("settings_keys_concurrency_save")}
                    className="cursor-pointer rounded-full bg-ember px-2.5 py-1 text-[12px] font-semibold text-on-ember"
                  >
                    ✓
                  </button>
                  <button
                    type="button"
                    onClick={() => setLimitEdit(null)}
                    aria-label={t("settings_keys_cancel")}
                    className="cursor-pointer rounded-md px-1.5 py-1 text-[12px] text-ink-faint hover:text-ink"
                  >
                    ✕
                  </button>
                  {limitInvalid ? (
                    <span role="alert" className="text-[11px] text-flag">
                      {t("settings_keys_limit_invalid")}
                    </span>
                  ) : null}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    setLimitEdit({
                      model: modelRow.model,
                      draft: modelRow.maxConcurrency === null ? "" : String(modelRow.maxConcurrency),
                    })
                  }
                  aria-label={`${t("settings_keys_edit_concurrency")} ${modelRow.model}`}
                  title={t("settings_keys_edit_concurrency")}
                  className="cursor-pointer rounded-full border border-line bg-paper-deep px-2.5 py-0.5 text-[12px] text-ink-soft hover:text-ink"
                >
                  {modelRow.maxConcurrency === null
                    ? t("settings_keys_concurrency_default")
                    : t("settings_keys_concurrency", { n: modelRow.maxConcurrency })}
                </button>
              )}
              <button
                type="button"
                onClick={() => setConfirmTarget({ kind: "model", model: modelRow.model })}
                aria-label={`${t("settings_keys_remove_model")} ${modelRow.model}`}
                className="cursor-pointer rounded-md px-1.5 py-1 text-ink-faint hover:text-flag"
              >
                ✕
              </button>
            </li>
          );
        })}
      </ul>

      <div className="flex flex-col gap-1.5">
        <span className="text-[12px] font-medium text-ink-soft">{t("settings_keys_add_model")}</span>
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t("settings_keys_search_model")}
          aria-label={t("settings_keys_search_model")}
          className="rounded-lg border border-line-strong bg-paper px-3 py-1.5 text-[13px] text-ink"
        />
        {search !== "" && results.length === 0 ? (
          <p className="text-[12.5px] text-ink-faint">{t("settings_keys_no_model")}</p>
        ) : null}
        {results.length > 0 ? (
          <ul className="max-h-56 overflow-y-auto rounded-lg border border-line bg-paper">
            {results.map((model) => (
              <li key={model.id}>
                <button
                  type="button"
                  onClick={() => addModel(model.id)}
                  className="flex w-full cursor-pointer flex-col items-start gap-0.5 border-b border-line px-3 py-1.5 text-left last:border-b-0 hover:bg-paper-deep"
                >
                  <span className="font-mono text-[13px] text-ink">{model.id}</span>
                  <span className="text-[11.5px] text-ink-faint">{model.name}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-44 flex-1 flex-col gap-1">
          <span className="text-[12px] font-medium text-ink-soft">{t("settings_keys_replace_key")}</span>
          <input
            type="password"
            value={keyDraft}
            onChange={(event) => setKeyDraft(event.target.value)}
            autoComplete="off"
            placeholder={t("settings_keys_placeholder")}
            aria-label={t("settings_keys_replace_key")}
            className="rounded-lg border border-line-strong bg-paper px-3 py-1.5 text-[13px] text-ink"
          />
        </label>
        <button
          type="button"
          onClick={replaceKey}
          disabled={!keyDraft}
          className="rounded-full border border-line-strong px-4 py-1.5 text-[13px] font-medium text-ink transition-opacity disabled:opacity-40"
        >
          {t("settings_keys_save")}
        </button>
        {quotaEdit !== null ? (
          <span className="flex items-center gap-1">
            <input
              type="number"
              min={0.01}
              step="0.5"
              value={quotaEdit.draft}
              onChange={(event) => setQuotaEdit({ draft: event.target.value })}
              placeholder={t("settings_keys_quota_none")}
              aria-label={t("admin_providers_quota_optional")}
              className="w-24 rounded-md border border-line-strong bg-paper px-2 py-1 text-[13px] text-ink"
            />
            <button
              type="button"
              onClick={saveQuota}
              aria-label={t("settings_keys_quota_save")}
              className="cursor-pointer rounded-full bg-ember px-2.5 py-1 text-[12px] font-semibold text-on-ember"
            >
              ✓
            </button>
            <button
              type="button"
              onClick={() => setQuotaEdit(null)}
              aria-label={t("settings_keys_cancel")}
              className="cursor-pointer rounded-md px-1.5 py-1 text-[12px] text-ink-faint hover:text-ink"
            >
              ✕
            </button>
            {quotaInvalid ? (
              <span role="alert" className="text-[11px] text-flag">
                {t("settings_keys_quota_invalid")}
              </span>
            ) : null}
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setQuotaEdit({ draft: entry.monthlyQuotaUsd === null ? "" : String(entry.monthlyQuotaUsd) })}
            aria-label={t("admin_providers_quota_optional")}
            title={t("admin_providers_quota_optional")}
            className="cursor-pointer rounded-full border border-line bg-paper-deep px-2.5 py-1.5 text-[12px] text-ink-soft hover:text-ink"
          >
            {entry.monthlyQuotaUsd === null
              ? t("settings_keys_quota_none")
              : t("admin_providers_quota", { n: entry.monthlyQuotaUsd })}
          </button>
        )}
        <span className="text-[11px] text-ink-faint">
          {t("admin_providers_month_usage", {
            cost: entry.monthCostUsd.toFixed(2),
            tokens: entry.monthTokens,
          })}
        </span>
        <button
          type="button"
          onClick={() => setConfirmTarget({ kind: "provider" })}
          aria-label={t("admin_providers_delete")}
          className="ml-auto cursor-pointer rounded-md px-2 py-1.5 text-[13px] text-ink-faint hover:text-flag"
        >
          {t("admin_providers_delete")}
        </button>
      </div>
      <ConfirmDialog
        open={confirmTarget !== null}
        danger
        title={
          confirmTarget
            ? confirmTarget.kind === "provider"
              ? t("admin_providers_delete_title", { provider: entry.provider })
              : t("settings_keys_confirm_remove_model_title", { model: confirmTarget.model })
            : ""
        }
        body={
          confirmTarget
            ? confirmTarget.kind === "provider"
              ? t("admin_providers_delete_body")
              : t("settings_keys_confirm_remove_model_message")
            : null
        }
        confirmLabel={t("admin_providers_delete")}
        cancelLabel={t("settings_keys_cancel")}
        onConfirm={confirmedRemoval}
        onCancel={() => setConfirmTarget(null)}
      />
    </div>
  );
}

const kindOrder: ProviderKind[] = ["vendor", "relay", "platform"];

function AdminKeySheet({
  owned,
  onClose,
  onSaved,
}: {
  owned: Set<string>;
  onClose: () => void;
  onSaved: (id: string) => void;
}) {
  const t = useT();
  const providers = useQuery(keyProvidersOptions);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [key, setKey] = useState("");
  const [quota, setQuota] = useState("");
  const createKey = useMutation({
    mutationFn: (input: { provider: string; key: string; monthlyQuotaUsd: number | null }) =>
      client.platform.keys.create(input),
    onSuccess: (echo) => onSaved(echo.id),
  });

  const focusInput = (element: HTMLElement | null) => {
    element?.focus();
  };

  const restoreFocus = (node: HTMLElement | null) => {
    if (!node) return;
    const restore = focusRestoreOnUnmount();
    return () => restore();
  };

  const f = query.trim().toLowerCase();
  const data = providers.data ?? [];
  const sections = kindOrder.map((kind) => ({
    kind,
    entries: data.filter(
      (entry) =>
        providerKind(entry.id) === kind && (f === "" || entry.name.toLowerCase().includes(f) || entry.id.includes(f)),
    ),
  }));
  const anyTile = sections.some((section) => section.entries.length > 0);

  const back = () => {
    setPicked(null);
    setKey("");
    setQuota("");
    createKey.reset();
  };

  const parsedQuota = parseQuotaDraft(quota);

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    if (!picked || !key || parsedQuota === "invalid") return;
    createKey.mutate({
      provider: picked,
      key,
      monthlyQuotaUsd: parsedQuota ?? null,
    });
  };

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: pointer-only backdrop by design — the keyboard path is the sheet's Escape handling and cancel button
    // biome-ignore lint/a11y/noStaticElementInteractions: pointer-only backdrop by design — the keyboard path is the sheet's Escape handling and cancel button
    <div
      ref={restoreFocus}
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/50 p-4 sm:items-center sm:p-8"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("admin_providers_add")}
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (event.key === "Tab") {
            event.preventDefault();
            focusNextIn(event.currentTarget);
            return;
          }
          if (event.key !== "Escape") return;
          event.stopPropagation();
          if (picked) back();
          else if (query) setQuery("");
          else onClose();
        }}
        className="flex max-h-full w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-lg"
      >
        <div className="flex items-center gap-3 border-b border-line px-4 py-3">
          {picked ? (
            <>
              <button
                type="button"
                onClick={back}
                aria-label={t("settings_keys_back")}
                className="cursor-pointer rounded-md px-1 text-[15px] text-ink-faint hover:text-ink"
              >
                ←
              </button>
              <ProviderIcon id={picked} className="h-6 w-6" />
              <h3 className="min-w-0 truncate font-serif text-[15px] text-ink">
                <Truncate text={picked} kind="title" />
              </h3>
            </>
          ) : (
            <h3 className="min-w-0 font-serif text-[15px] text-ink">{t("admin_providers_add")}</h3>
          )}
          {!picked ? (
            <input
              type="search"
              ref={focusInput}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("settings_keys_find")}
              aria-label={t("settings_keys_find")}
              className="ml-auto w-44 rounded-lg border border-line-strong bg-paper px-3 py-1.5 text-[13px] text-ink"
            />
          ) : null}
          <button
            type="button"
            onClick={onClose}
            className={cn(
              "cursor-pointer rounded-md px-1.5 py-1 text-[13px] text-ink-faint hover:text-ink",
              !picked && "ml-auto",
            )}
          >
            {t("settings_keys_close")}
          </button>
        </div>

        {picked ? (
          <form onSubmit={save} className="flex flex-col gap-2 px-4 py-4">
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium text-ink-soft">{t("admin_providers_key")}</span>
              <input
                type="password"
                ref={focusInput}
                value={key}
                onChange={(event) => setKey(event.target.value)}
                autoComplete="off"
                placeholder={t("settings_keys_placeholder")}
                aria-label={t("admin_providers_key")}
                className="rounded-lg border border-line-strong bg-paper px-3 py-2 text-[14px] text-ink"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium text-ink-soft">{t("admin_providers_quota_optional")}</span>
              <input
                type="number"
                min={0.01}
                step="0.01"
                value={quota}
                onChange={(event) => setQuota(event.target.value)}
                placeholder="—"
                aria-label={t("admin_providers_quota_optional")}
                className="rounded-lg border border-line-strong bg-paper px-3 py-2 text-[14px] text-ink"
              />
            </label>
            {parsedQuota === "invalid" ? (
              <p role="alert" className="text-[12px] text-flag">
                {t("settings_keys_quota_invalid")}
              </p>
            ) : null}
            {createKey.isError ? (
              <p role="alert" className="text-[13px] text-flag">
                {errorText(t, createKey.error)}
              </p>
            ) : null}
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={createKey.isPending || !key}
                className="rounded-full bg-ember px-5 py-2 text-[14px] font-semibold text-on-ember transition-opacity disabled:opacity-40"
              >
                {createKey.isPending ? t("settings_keys_saving") : t("admin_providers_add")}
              </button>
              <button
                type="button"
                onClick={back}
                className="cursor-pointer rounded-full border border-line-strong px-4 py-2 text-[13px] font-medium text-ink"
              >
                {t("settings_keys_cancel")}
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-col gap-4 overflow-y-auto px-4 py-3">
            {sections.map((section) => {
              if (section.entries.length === 0) return null;
              return (
                <section key={section.kind} className="flex flex-col gap-2">
                  <b className="text-[12.5px] font-semibold text-ink-soft">
                    {t(`settings_keys_kind_${section.kind}` as const)}
                  </b>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {section.entries.map((entry) => {
                      const added = owned.has(entry.id);
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => setPicked(entry.id)}
                          title={added ? t("admin_providers_conflict") : entry.id}
                          className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-paper px-3 py-2.5 text-left transition-colors hover:border-line-strong"
                        >
                          <ProviderIcon id={entry.id} className="h-6 w-6 shrink-0" />
                          <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-ink">
                            <Truncate text={entry.name} kind="title" />
                          </span>
                          {added ? (
                            <span title={t("admin_providers_conflict")} className="text-[14px] text-moss" aria-hidden>
                              ✓
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })}
            {anyTile ? null : (
              <p className="text-[13px] text-ink-faint">{t("settings_keys_no_provider", { q: query.trim() })}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function TeacherKeysSurvey() {
  const t = useT();
  const queryClient = useQueryClient();
  const survey = useQuery(adminTeacherKeysOptions);
  const [target, setTarget] = useState<AdminTeacherKeyStatus | null>(null);
  const toggle = useMutation({
    mutationFn: (target: AdminTeacherKeyStatus) =>
      client.platform.teacherKeys.setDisabled({
        userId: target.userId,
        provider: target.provider,
        disabled: !target.disabled,
      }),
    onSuccess: async () => {
      setTarget(null);
      await queryClient.invalidateQueries({ queryKey: adminTeacherKeysOptions.queryKey });
    },
  });
  const formatDate = useFormatDate();
  const rows = useMemo(() => survey.data ?? [], [survey.data]);

  return (
    <section>
      <SectionTitle>{t("admin_providers_teacher_title")}</SectionTitle>
      <Card className="flex flex-col gap-4 p-5">
        <p className="text-[13px] leading-relaxed text-ink-soft">{t("admin_providers_teacher_desc")}</p>
        {survey.isPending ? (
          <div className="flex justify-center py-6">
            <Spinner className="h-6 w-6" />
          </div>
        ) : survey.isError ? (
          <p role="alert" className="text-[13px] text-flag">
            {t("common_error")}
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {rows.map((row) => (
              <li
                key={`${row.userId}/${row.provider}`}
                data-teacher={row.userId}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-line bg-paper px-3 py-2"
              >
                <ProviderIcon id={row.provider} className="h-6 w-6 shrink-0" />
                <button
                  type="button"
                  className="flex min-w-0 flex-1 cursor-default flex-col items-start gap-0.5 text-left"
                >
                  <span className="flex items-center gap-2">
                    <span className="text-[14.5px] font-medium text-ink">{row.userName}</span>
                    {row.disabled ? <Badge tone="flag">{t("admin_providers_teacher_disabled")}</Badge> : null}
                  </span>
                  <span className="font-mono text-[12px] text-ink-faint">
                    <span>{row.provider} · </span>
                    <span>····{row.last4}</span>
                  </span>
                </button>
                <span className="text-[11.5px] text-ink-faint">
                  {t("admin_providers_month_usage", { cost: row.monthCostUsd.toFixed(2), tokens: row.monthTokens })}
                </span>
                <span className="text-[11.5px] text-ink-faint">{formatDate(row.updatedAt)}</span>
                <Button
                  variant="outline"
                  size="sm"
                  className={cn(!row.disabled && "hover:bg-flag-wash hover:text-flag")}
                  onClick={() => setTarget(row)}
                >
                  {row.disabled ? t("admin_providers_teacher_enable") : t("admin_providers_teacher_disable")}
                </Button>
              </li>
            ))}
          </ul>
        )}
        {survey.data && survey.data.length === 0 ? (
          <p className="text-[13px] text-ink-faint">{t("admin_providers_teacher_empty")}</p>
        ) : null}
        {toggle.isError && (
          <p role="alert" className="text-[13px] text-flag">
            {t("common_error")}
          </p>
        )}
      </Card>
      <ConfirmDialog
        open={target !== null}
        danger={!target?.disabled}
        title={
          target
            ? t(target.disabled ? "admin_providers_teacher_enable_title" : "admin_providers_teacher_disable_title", {
                name: target.userName,
                provider: target.provider,
              })
            : ""
        }
        body={t(target?.disabled ? "admin_providers_teacher_enable_body" : "admin_providers_teacher_disable_body")}
        confirmLabel={t(target?.disabled ? "admin_providers_teacher_enable" : "admin_providers_teacher_disable")}
        cancelLabel={t("settings_keys_cancel")}
        onConfirm={() => {
          if (target) toggle.mutate(target);
        }}
        onCancel={() => setTarget(null)}
      />
    </section>
  );
}

function PlatformChain() {
  const t = useT();
  const chain = useQuery(adminPlatformChainOptions);
  return (
    <section>
      <SectionTitle>{t("admin_providers_chain_title")}</SectionTitle>
      <Card className="flex flex-col gap-4 p-5">
        <p className="text-[13px] leading-relaxed text-ink-soft">{t("admin_providers_chain_desc")}</p>
        {chain.isPending ? (
          <div className="flex justify-center py-6">
            <Spinner className="h-6 w-6" />
          </div>
        ) : chain.isError ? (
          <p role="alert" className="text-[13px] text-flag">
            {t("common_error")}
          </p>
        ) : (
          <ol className="flex flex-col gap-2">
            {chain.data.members.map((modelRow, index) => (
              <li
                key={`${modelRow.provider}/${modelRow.model}/${modelRow.priority}`}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-line bg-paper px-3 py-2"
              >
                <span className="text-[11.5px] text-ink-faint tabular-nums">{index + 1}</span>
                <ProviderIcon id={modelRow.provider} className="h-6 w-6 shrink-0" />
                <button
                  type="button"
                  className="flex min-w-0 flex-1 cursor-default flex-col items-start gap-0.5 text-left"
                >
                  <span className="text-[14.5px] font-medium text-ink">{modelRow.provider}</span>
                  <span className="font-mono text-[12px] text-ink-faint">{modelRow.model}</span>
                </button>
                <span className="text-[11.5px] text-ink-faint">
                  {t("admin_providers_chain_member", {
                    concurrency: modelRow.maxConcurrency,
                    priority: modelRow.priority,
                  })}
                </span>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </section>
  );
}

function Badge({ tone, children }: { tone: "moss" | "flag"; children: React.ReactNode }) {
  const tones = {
    moss: "bg-moss-wash text-moss",
    flag: "bg-flag-wash text-flag",
  } as const;
  return <span className={cn("rounded-full px-2.5 py-0.5 text-[11.5px]", tones[tone])}>{children}</span>;
}
