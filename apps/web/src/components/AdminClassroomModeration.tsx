import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { classroomMuteTargetsOptions } from "@/api/queries";
import { PanelState } from "@/components/ClassroomCommunity";
import { ClassroomMuteStatus } from "@/components/ClassroomMuteStatus";
import { MuteHistory } from "@/components/MuteHistory";
import { useModerationLabels } from "@/components/useModerationLabels";
import { Button, Card, Field, Input } from "@/components/ui";
import { useT } from "@/i18n";

function classroomIdFrom(input: string) {
  const raw = input.trim();
  if (/^[a-zA-Z0-9_-]+$/.test(raw)) return raw;
  try {
    const url = new URL(raw, window.location.origin);
    if (url.origin !== window.location.origin) return;
    return /^\/classrooms\/([a-zA-Z0-9_-]+)\/?$/.exec(url.pathname)?.[1];
  } catch {
    return;
  }
}

export function AdminClassroomModeration() {
  const t = useT();
  const [value, setValue] = useState("");
  const [selected, setSelected] = useState<string>();
  const id = classroomIdFrom(value);
  return (
    <Card className="min-w-0 space-y-4 p-6">
      <h2 className="font-serif text-lg">{t("admin_classroom_moderation")}</h2>
      <form
        className="grid items-end gap-3 sm:grid-cols-[1fr_auto]"
        onSubmit={(event) => {
          event.preventDefault();
          if (id) setSelected(id);
        }}
      >
        <Field label={t("admin_classroom_id")}>
          <Input
            required
            value={value}
            onChange={(event) => {
              setSelected(undefined);
              setValue(event.target.value);
            }}
          />
        </Field>
        <Button type="submit" disabled={!id || selected === id}>
          {t("admin_classroom_load")}
        </Button>
      </form>
      {value.trim() && !id && (
        <p className="text-sm text-flag" role="alert">
          {t("admin_classroom_invalid")}
        </p>
      )}
      {selected && <ClassroomTargets key={selected} id={selected} />}
    </Card>
  );
}

function ClassroomTargets({ id }: { id: string }) {
  const t = useT();
  const targets = useQuery(classroomMuteTargetsOptions(id));
  const label = useModerationLabels(targets.data?.items ?? []);
  if (targets.isPending || targets.isError) {
    return <PanelState pending={targets.isPending} error={targets.isError} retry={() => void targets.refetch()} />;
  }
  const { classroomName, items: accounts } = targets.data;
  return (
    <>
      <h3 className="font-medium text-ink wrap-anywhere">{classroomName}</h3>
      <MuteHistory kind="classroom" classroomId={id} targets={accounts} />
      {accounts.length === 0 && (
        <p role="status" className="text-sm text-ink-soft">
          {t("room_members_empty")}
        </p>
      )}
      <ul className="divide-y divide-line">
        {accounts.map((account) => (
          <li key={account.id} className="flex min-w-0 flex-wrap items-center justify-between gap-2 py-3">
            <p className="min-w-0 wrap-anywhere font-medium text-ink">{label(account.id)}</p>
            <ClassroomMuteStatus
              classroomId={id}
              classroomName={classroomName}
              name={label(account.id)}
              target={account}
            />
          </li>
        ))}
      </ul>
    </>
  );
}
