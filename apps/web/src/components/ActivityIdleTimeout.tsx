import { ACTIVITY_IDLE_TIMEOUT_MAX_MINUTES, ACTIVITY_IDLE_TIMEOUT_MIN_MINUTES } from "@socrates/contract";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { client } from "@/api";
import { apiErrorMessage } from "@/api/errors";
import { activityLiveOptions, activityScopeOptions, classroomsScopeOptions } from "@/api/queries";
import { Button, Field, Input, Spinner } from "@/components/ui";
import { useT } from "@/i18n";

export function parseIdleTimeoutMinutes(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  if (
    !Number.isSafeInteger(parsed) ||
    parsed < ACTIVITY_IDLE_TIMEOUT_MIN_MINUTES ||
    parsed > ACTIVITY_IDLE_TIMEOUT_MAX_MINUTES
  ) {
    return null;
  }
  return parsed;
}

export function IdleTimeoutField({
  value,
  onChange,
  onBadInputChange,
  disabled,
  invalid,
}: {
  value: string;
  onChange: (value: string) => void;
  onBadInputChange?: (bad: boolean) => void;
  disabled?: boolean;
  invalid?: boolean;
}) {
  const t = useT();
  return (
    <Field
      label={t("activity_idle_timeout_label")}
      hint={invalid ? t("activity_idle_timeout_invalid") : t("activity_idle_timeout_hint")}
    >
      <Input
        type="number"
        inputMode="numeric"
        min={ACTIVITY_IDLE_TIMEOUT_MIN_MINUTES}
        max={ACTIVITY_IDLE_TIMEOUT_MAX_MINUTES}
        step={1}
        value={value}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        onInput={(event) => {
          onBadInputChange?.(event.currentTarget.validity.badInput);
        }}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
}

export function ActivityIdleTimeoutSettings({ activityId, current }: { activityId: string; current: number }) {
  const t = useT();
  const queryClient = useQueryClient();
  const [value, setValue] = useState(String(current));
  const [badInput, setBadInput] = useState(false);
  const [saved, setSaved] = useState(false);
  const update = useMutation({
    mutationFn: (idleTimeoutMinutes: number) => client.activity.setIdleTimeout({ id: activityId, idleTimeoutMinutes }),
    onSuccess: (data) => {
      setValue(String(data.idleTimeoutMinutes));
      setBadInput(false);
      setSaved(true);
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: classroomsScopeOptions.queryKey }),
        queryClient.invalidateQueries({ queryKey: activityScopeOptions(activityId).queryKey }),
        queryClient.invalidateQueries({ queryKey: activityLiveOptions(activityId).queryKey }),
      ]);
    },
  });
  const parsed = parseIdleTimeoutMinutes(value);
  const invalid = badInput || parsed === null;
  const dirty = parsed !== null && parsed !== current;

  return (
    <form
      noValidate
      className="flex flex-col gap-stack sm:flex-row sm:flex-wrap sm:items-end"
      onSubmit={(event) => {
        event.preventDefault();
        if (parsed === null || update.isPending) return;
        setSaved(false);
        update.mutate(parsed);
      }}
    >
      <div className="w-full sm:w-48">
        <IdleTimeoutField
          value={value}
          onChange={(next) => {
            setSaved(false);
            if (update.isError) update.reset();
            setValue(next);
          }}
          onBadInputChange={setBadInput}
          disabled={update.isPending}
          invalid={invalid}
        />
      </div>
      <Button type="submit" variant="outline" size="sm" disabled={parsed === null || !dirty || update.isPending}>
        {update.isPending ? <Spinner /> : t("activity_idle_timeout_save")}
      </Button>
      {update.isError && (
        <p role="alert" className="text-[12.5px] text-flag">
          {apiErrorMessage(t, update.error)}
        </p>
      )}
      {saved && (
        <p role="status" className="text-[12.5px] text-moss">
          {t("activity_idle_timeout_saved")}
        </p>
      )}
    </form>
  );
}
