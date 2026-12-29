import { useState } from "react";
import { ClassroomDispositionPanel } from "@/components/ClassroomDispositionPanel";
import { Button, Card, Field, Input } from "@/components/ui";
import { useT } from "@/i18n";

function classroomIdFrom(input: string) {
  const raw = input.trim();
  if (/^[a-zA-Z0-9_-]+$/.test(raw)) return raw;
  try {
    const url = new URL(raw, window.location.origin);
    if (url.origin !== window.location.origin) return undefined;
    return /^\/classrooms\/([a-zA-Z0-9_-]+)\/?$/.exec(url.pathname)?.[1];
  } catch {
    return undefined;
  }
}

export function AdminClassroomDispositions() {
  const t = useT();
  const [value, setValue] = useState("");
  const [selected, setSelected] = useState<string>();
  const classroomId = classroomIdFrom(value);
  return (
    <Card className="flex min-w-0 flex-col gap-4 p-6">
      <h2 className="font-serif text-lg">{t("admin_classroom_dispositions")}</h2>
      <form
        className="grid items-end gap-3 sm:grid-cols-[1fr_auto]"
        onSubmit={(event) => {
          event.preventDefault();
          if (classroomId) setSelected(classroomId);
        }}
      >
        <Field label={t("admin_classroom_id")}>
          <Input
            required
            value={value}
            onChange={(event) => {
              setSelected(undefined);
              setValue(event.currentTarget.value);
            }}
          />
        </Field>
        <Button type="submit" disabled={!classroomId || selected === classroomId}>
          {t("admin_classroom_load")}
        </Button>
      </form>
      {value.trim() && !classroomId && (
        <p role="alert" className="text-sm text-flag">
          {t("admin_classroom_invalid")}
        </p>
      )}
      {selected && <ClassroomDispositionPanel classroomId={selected} />}
    </Card>
  );
}
