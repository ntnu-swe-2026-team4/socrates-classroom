import { useId, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DialogueGuidanceSchema, type DialogueGuidance } from "@socrates/contract";
import { client } from "@/api";
import { preferencesQueryOptions } from "@/api/me";
import { Button, Card, Pending, cn } from "@/components/ui";
import { useT } from "@/i18n";

export function GuidanceChoice({ userId, onboarding = false }: { userId: string; onboarding?: boolean }) {
  const t = useT();
  const queryClient = useQueryClient();
  const name = useId();
  const hint = useId();
  const preferences = useQuery(preferencesQueryOptions(userId));
  const current = preferences.data?.dialogueGuidance;
  const [draft, setDraft] = useState<DialogueGuidance>();
  const selected = draft ?? current;
  const save = useMutation({
    mutationFn: async (dialogueGuidance: DialogueGuidance) => {
      const updated = await client.me.preferences.update({ dialogueGuidance });
      if (updated.dialogueGuidance !== dialogueGuidance) throw new Error("guidance_not_saved");
      queryClient.setQueryData(preferencesQueryOptions(userId).queryKey, updated);
    },
    onSuccess: () => setDraft(undefined),
  });
  if (preferences.isPending) return <Pending label={t("common_loading")} />;
  if (preferences.isError && !preferences.data) {
    return (
      <Card className="m-auto space-y-stack p-5">
        <p role="alert">{t("common_error")}</p>
        <Button type="button" onClick={() => void preferences.refetch()}>
          {t("dlg_retry")}
        </Button>
      </Card>
    );
  }

  return (
    <Card className="w-full p-card">
      <form
        className="space-y-stack"
        onSubmit={(event) => {
          event.preventDefault();
          if (selected && selected !== current && !save.isPending) save.mutate(selected);
        }}
      >
        <fieldset disabled={save.isPending} aria-describedby={hint} className="min-w-0">
          <legend className="text-lg font-semibold text-ink">{t("guidance_title")}</legend>
          <p className="mt-1 text-sm text-ink-soft" id={hint}>
            {t("guidance_intro")}
          </p>
          <div className="mt-4 grid gap-2">
            {DialogueGuidanceSchema.options.map((level) => (
              <label
                key={level}
                className={cn(
                  "flex cursor-pointer items-start gap-inline rounded-lg border p-3 text-sm text-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ember-deep",
                  selected === level
                    ? "border-ember-deep bg-ember-wash"
                    : "border-line-strong bg-paper hover:border-ember-deep",
                )}
              >
                <input
                  type="radio"
                  className="mt-1 size-4 shrink-0 accent-ember-deep"
                  name={name}
                  required
                  value={level}
                  checked={selected === level}
                  onChange={() => {
                    save.reset();
                    setDraft(level);
                  }}
                />
                <span>
                  <span className="block font-semibold">{t(`guidance_${level}_label`)}</span>
                  <span className="block pt-0.5 text-ink-soft">{t(`guidance_${level}`)}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <p className="text-sm text-ink-soft">{t("guidance_account")}</p>
        {save.isError && (
          <p role="alert" className="text-sm text-ink">
            {t("guidance_error")}
          </p>
        )}
        <div className="flex items-center gap-inline">
          <Button type="submit" disabled={!selected || selected === current || save.isPending}>
            {t(save.isPending ? "settings_keys_saving" : onboarding ? "guidance_continue" : "common_save")}
          </Button>
          {save.isSuccess && !onboarding && (
            <span role="status" className="text-sm text-ink-soft">
              {t("settings_profile_saved")}
            </span>
          )}
        </div>
      </form>
    </Card>
  );
}
