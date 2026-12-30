import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PASSWORD_MAX, PASSWORD_MIN } from "@socrates/contract";
import { ApiError, client } from "@/api";
import { apiErrorMessage } from "@/api/errors";
import { identitiesOptions } from "@/api/queries";
import { Button, Card, Field, Input } from "@/components/ui";
import { usePasswordHint } from "@/hooks/usePasswordHint";
import { useT } from "@/i18n";

export function PasswordCard() {
  const t = useT();
  const identities = useQuery(identitiesOptions);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [changed, setChanged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const newPasswordHint = usePasswordHint(newPassword);
  if (identities.data?.email === null) return null;
  const ready = currentPassword.length > 0 && newPassword.length >= PASSWORD_MIN;
  const dirty = currentPassword.length > 0 || newPassword.length > 0;

  const save = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      await client.me.password({ currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setChanged(true);
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === "invalid_credentials") {
        setError(t("password_err_current"));
      } else if (caught instanceof ApiError && caught.code === "weak_password") {
        setError(t("password_err_weak"));
      } else if (caught instanceof ApiError && caught.code === "common_password") {
        setError(t("password_err_pwned"));
      } else if (caught instanceof ApiError && caught.code === "password_too_short") {
        setError(apiErrorMessage(t, caught));
      } else {
        setError(t("identity_err_generic"));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="flex flex-col gap-stack">
      <div className="flex flex-col gap-1">
        <h3 className="font-serif text-[17px] font-semibold text-ink">{t("password_title")}</h3>
        <p className="text-[13px] leading-relaxed text-ink-soft">{t("password_desc")}</p>
      </div>
      <form
        className="flex flex-col gap-section"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <Field label={t("password_current")}>
          <Input
            type="password"
            value={currentPassword}
            required
            autoComplete="current-password"
            onChange={(event) => {
              setCurrentPassword(event.target.value);
              setChanged(false);
              setError(null);
            }}
          />
        </Field>
        <Field label={t("password_new")} hint={newPasswordHint.hint} error={newPasswordHint.shortMessage}>
          <Input
            type="password"
            value={newPassword}
            required
            minLength={PASSWORD_MIN}
            maxLength={PASSWORD_MAX}
            autoComplete="new-password"
            onChange={(event) => {
              setNewPassword(event.target.value);
              setChanged(false);
              setError(null);
            }}
          />
        </Field>
        <div className="flex items-center gap-stack">
          <Button type="submit" disabled={!ready || busy} aria-busy={busy}>
            {busy ? t("common_busy") : t("common_save")}
          </Button>
          {changed && !dirty && (
            <p role="status" className="text-[13px] text-ink-soft">
              {t("password_changed")}
            </p>
          )}
          {error && (
            <p role="alert" className="text-[13px] text-flag">
              {error}
            </p>
          )}
        </div>
      </form>
    </Card>
  );
}
