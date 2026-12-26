import { useId, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DialogueGuidanceSchema, type DialogueGuidance } from "@socrates/contract";
import { client } from "@/api";
import { preferencesQueryOptions } from "@/api/me";
import { Button, Card, Pending, cn } from "@/components/ui";
import { useT } from "@/i18n";
import { useLocalSetting, writeLocalSetting } from "@/lib/preferences";

const GUEST_GUIDANCE = "socrates:guest-guidance";

type GuidanceChoiceProps = {
  userId: string | null;
  children?: (guestGuidance?: DialogueGuidance) => ReactNode;
};

export function GuidanceChoice({ userId, children }: GuidanceChoiceProps) {
  const t = useT();
  const queryClient = useQueryClient();
  const name = useId();
  const hint = useId();
  const preferences = useQuery({ ...preferencesQueryOptions(userId ?? ""), enabled: userId !== null });
  const guest = DialogueGuidanceSchema.safeParse(useLocalSetting(GUEST_GUIDANCE));
  const current = userId === null ? guest.data : preferences.data?.dialogueGuidance;
  const [draft, setDraft] = useState<DialogueGuidance>();
  const selected = draft ?? current;
  const save = useMutation({
    mutationFn: async (dialogueGuidance: DialogueGuidance) => {
      if (userId === null) {
        writeLocalSetting(GUEST_GUIDANCE, dialogueGuidance);
        return;
      }
      const updated = await client.me.preferences.update({ dialogueGuidance });
      if (updated.dialogueGuidance !== dialogueGuidance) throw new Error("guidance_not_saved");
      queryClient.setQueryData(preferencesQueryOptions(userId).queryKey, updated);
    },
    onSuccess: () => setDraft(undefined),
  });
  if (userId !== null && preferences.isPending) return <Pending label={t("common_loading")} />;
  if (userId !== null && preferences.isError && !preferences.data) {
    return (
      <Card className="m-auto space-y-4 p-5">
        <p role="alert">{t("common_error")}</p>
        <Button type="button" onClick={() => void preferences.refetch()}>
          {t("dlg_retry")}
        </Button>
      </Card>
    );
  }
  if (children && current) return children(userId === null ? current : undefined);

  const form = (
    <Card className="w-full p-5 sm:p-6">
      <form
        className="space-y-4"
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
                  "flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm text-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ember-deep",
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
        <p className="text-sm text-ink-soft">{t(userId === null ? "guidance_guest" : "guidance_account")}</p>
        {save.isError && (
          <p role="alert" className="text-sm text-ink">
            {t("guidance_error")}
          </p>
        )}
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={!selected || selected === current || save.isPending}>
            {t(save.isPending ? "settings_keys_saving" : children ? "guidance_start" : "common_save")}
          </Button>
          {save.isSuccess && !children && (
            <span role="status" className="text-sm text-ink-soft">
              {t("settings_profile_saved")}
            </span>
          )}
        </div>
      </form>
    </Card>
  );
  return children ? (
    <div className="min-h-0 flex-1 overflow-y-auto px-4 py-8">
      <div className="mx-auto flex min-h-full max-w-lg items-center">{form}</div>
    </div>
  ) : (
    form
  );
}
