import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Link2, ShieldCheck } from "lucide-react";
import {
  EMAIL_CHANGE_TTL_MINUTES,
  OAUTH_PROVIDERS,
  PASSWORD_MAX,
  PASSWORD_MIN,
  type LoginMethod,
  type OAuthProvider,
} from "@socrates/contract";
import { ApiError, client } from "@/api";
import { apiErrorMessage } from "@/api/errors";
import { meQueryOptions } from "@/api/me";
import { authProvidersOptions, identitiesOptions } from "@/api/queries";
import { Button, Card, cn, ConfirmDialog, Field, Input, Truncate } from "@/components/ui";
import { usePasswordHint } from "@/hooks/usePasswordHint";
import { useFormatDate, useT, type MessageKey, type Translate } from "@/i18n";

const RETURN_TO = "/settings?section=account";

const PROVIDER_LABELS: Record<OAuthProvider, MessageKey> = {
  google: "login_google",
  facebook: "login_facebook",
};

export function providerLabel(t: Translate, provider: string): string {
  const known = OAUTH_PROVIDERS.find((entry) => entry === provider);
  return known === undefined ? provider : t(PROVIDER_LABELS[known]);
}

export function LoginMethods() {
  const t = useT();
  const formatDate = useFormatDate();
  const queryClient = useQueryClient();
  const identities = useQuery(identitiesOptions);
  const me = useQuery(meQueryOptions);
  const providers = useQuery(authProvidersOptions);

  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [bindEmail, setBindEmail] = useState("");
  const [bindPassword, setBindPassword] = useState("");
  const [bindConfirm, setBindConfirm] = useState("");
  const [confirmUnbind, setConfirmUnbind] = useState<LoginMethod | null>(null);
  const [resent, setResent] = useState(false);
  const [changeOpen, setChangeOpen] = useState(false);
  const [changeEmail, setChangeEmail] = useState("");
  const [changeRequested, setChangeRequested] = useState(false);
  const bindPasswordHint = usePasswordHint(bindPassword);
  const bindConfirmHint = usePasswordHint(bindConfirm);

  const data = identities.data;
  const email = data?.email ?? null;
  const oauth = data?.oauth ?? {};
  const linkedProviders = OAUTH_PROVIDERS.filter((provider) => oauth[provider] !== undefined);
  const pendingEmail = data?.pendingEmail ?? null;
  const bindPending = pendingEmail !== null && email === null;
  const reauthActive = data?.reauthExpiresAt != null;
  const anonymous = me.data?.isAnonymous === true;
  const canClaim = anonymous || reauthActive;
  const methodCount = data?.methods.length ?? 0;
  const lastVerifiedProvider = email !== null && !email.verified && linkedProviders.length === 1;

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: identitiesOptions.queryKey });
    await queryClient.invalidateQueries({ queryKey: meQueryOptions.queryKey });
  };

  const run = async (key: string, action: () => Promise<void>) => {
    if (busy !== null) return;
    setBusy(key);
    setError(null);
    try {
      await action();
    } catch (caught) {
      setError(apiErrorMessage(t, caught, "identity_err_generic"));
      if (caught instanceof ApiError && caught.code === "reauth_required") {
        await queryClient.invalidateQueries({ queryKey: identitiesOptions.queryKey });
      }
    } finally {
      setBusy(null);
    }
  };

  const redirectTo = async (start: () => Promise<{ url: string }>) => {
    const { url } = await start();
    window.location.assign(url);
  };

  const reauthWithPassword = () =>
    run("reauth-password", async () => {
      await client.auth.reauthPassword({ password });
      setPassword("");
      await refresh();
    });

  const reauthWithProvider = (provider: OAuthProvider) =>
    run(`reauth-${provider}`, () => redirectTo(() => client.auth.reauthOauthStart({ provider, returnTo: RETURN_TO })));

  const startBind = (provider: OAuthProvider) =>
    run(`bind-${provider}`, () => redirectTo(() => client.me.identities.oauthStart({ provider, returnTo: RETURN_TO })));

  const submitBindEmail = () =>
    run("bind-email", async () => {
      if (bindPassword !== bindConfirm) {
        setError(t("identity_password_mismatch"));
        return;
      }
      await client.me.identities.bindEmail({ email: bindEmail.trim(), password: bindPassword });
      setBindEmail("");
      setBindPassword("");
      setBindConfirm("");
      await refresh();
    });

  const submitUnbind = () =>
    run("unbind", async () => {
      if (confirmUnbind === null) return;
      await client.me.identities.unbind({ method: confirmUnbind });
      setConfirmUnbind(null);
      await refresh();
    });

  const resendVerification = () =>
    run("resend", async () => {
      await client.auth.emailVerifyResend();
      setResent(true);
    });

  const submitChangeEmail = () =>
    run("change-email", async () => {
      await client.me.emailChange({ email: changeEmail.trim() });
      setChangeEmail("");
      setChangeOpen(false);
      setChangeRequested(true);
      await refresh();
    });

  const cancelPendingEmail = () =>
    run("cancel-email", async () => {
      await client.me.emailChangeCancel({});
      setChangeRequested(false);
      await refresh();
    });

  const methodName = (method: LoginMethod): string =>
    method === "email" ? t("identity_email") : t(PROVIDER_LABELS[method]);

  return (
    <Card className="flex flex-col gap-stack">
      <div className="flex flex-col gap-1">
        <h3 className="font-serif text-[17px] font-semibold text-ink">{t("identity_title")}</h3>
        <p className="text-[13px] leading-relaxed text-ink-soft">{t("identity_desc")}</p>
      </div>

      {identities.isPending ? (
        <p className="text-[13px] text-ink-faint">{t("identity_loading")}</p>
      ) : identities.isError ? (
        <p role="alert" className="text-[13px] text-flag">
          {apiErrorMessage(t, identities.error, "identity_err_generic")}
        </p>
      ) : (
        <>
          {anonymous && (
            <section
              aria-label={t("identity_claim_title")}
              className="flex flex-col gap-stack rounded-lg border border-line-strong bg-paper-deep/60 p-card"
            >
              <p className="text-[13.5px] font-semibold text-ink">{t("identity_claim_title")}</p>
              <p className="text-[12.5px] leading-relaxed text-ink-soft">{t("identity_claim_desc")}</p>
              <p className="text-[12.5px] leading-relaxed text-ink-soft">{t("identity_claim_sso_hint")}</p>
            </section>
          )}

          {!anonymous && (
            <section
              aria-label={t("identity_reauth_title")}
              className={cn(
                "flex flex-col gap-stack rounded-lg border p-3.5",
                reauthActive ? "border-line-strong bg-paper-deep/60" : "border-dashed border-line-strong",
              )}
            >
              <div className="flex items-start gap-2.5">
                <ShieldCheck
                  aria-hidden
                  className={cn("mt-0.5 size-4 shrink-0", reauthActive ? "text-ember" : "text-ink-faint")}
                />
                <div className="flex flex-col gap-1">
                  <p className="text-[13.5px] font-semibold text-ink">{t("identity_reauth_title")}</p>
                  <p className="text-[12.5px] leading-relaxed text-ink-soft">
                    {reauthActive
                      ? t("identity_reauth_until", {
                          time: formatDate(data?.reauthExpiresAt ?? ""),
                        })
                      : t("identity_reauth_desc")}
                  </p>
                </div>
              </div>
              {!reauthActive && (
                <div className="flex flex-col gap-2.5">
                  {email && (
                    <form
                      className="flex flex-wrap items-end gap-inline"
                      onSubmit={(event) => {
                        event.preventDefault();
                        if (password.length > 0) void reauthWithPassword();
                      }}
                    >
                      <Field label={t("identity_reauth_password")}>
                        <Input
                          className="w-48 max-w-full"
                          type="password"
                          autoComplete="current-password"
                          maxLength={128}
                          value={password}
                          onChange={(event) => setPassword(event.target.value)}
                        />
                      </Field>
                      <Button
                        type="submit"
                        disabled={password.length === 0 || busy !== null}
                        aria-busy={busy === "reauth-password"}
                      >
                        {t("identity_reauth_submit")}
                      </Button>
                    </form>
                  )}
                  {linkedProviders.length > 0 && (
                    <div className="flex flex-wrap gap-inline">
                      {linkedProviders.map((provider) => (
                        <Button
                          key={provider}
                          variant="outline"
                          disabled={busy !== null}
                          onClick={() => void reauthWithProvider(provider)}
                        >
                          {t("identity_reauth_sso", { name: t(PROVIDER_LABELS[provider]) })}
                        </Button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {pendingEmail && (
            <div className="flex flex-col gap-2.5 rounded-lg border border-line-strong bg-paper-deep/60 p-3.5">
              <div className="flex flex-col gap-1">
                <p className="text-[13.5px] font-semibold text-ink">
                  {t(bindPending ? "identity_bind_pending_title" : "identity_pending_title")}
                </p>
                <p className="text-[12.5px] leading-relaxed text-ink-soft">
                  {t(bindPending ? "identity_bind_pending_hint" : "identity_pending_hint", {
                    email: pendingEmail,
                    minutes: EMAIL_CHANGE_TTL_MINUTES,
                  })}
                </p>
              </div>
              <div className="flex flex-wrap gap-inline">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy !== null || !canClaim}
                  aria-busy={busy === "cancel-email"}
                  onClick={() => void cancelPendingEmail()}
                >
                  {t(bindPending ? "identity_bind_pending_cancel" : "identity_pending_cancel")}
                </Button>
              </div>
            </div>
          )}

          {changeOpen && email !== null && (
            <form
              aria-label={t("identity_change_title")}
              className="flex flex-col gap-2.5 rounded-lg border border-line-strong bg-paper-deep/60 p-3.5"
              onSubmit={(event) => {
                event.preventDefault();
                if (changeEmail.trim().length > 0 && busy === null) void submitChangeEmail();
              }}
            >
              <div className="flex flex-col gap-1">
                <p className="text-[13.5px] font-semibold text-ink">{t("identity_change_title")}</p>
                <p className="text-[12.5px] leading-relaxed text-ink-soft">{t("identity_change_hint")}</p>
              </div>
              <Field label={t("identity_email_label")}>
                <Input
                  type="email"
                  autoComplete="email"
                  maxLength={320}
                  value={changeEmail}
                  onChange={(event) => setChangeEmail(event.target.value)}
                />
              </Field>
              <div className="flex flex-wrap items-center gap-inline">
                <Button
                  type="submit"
                  disabled={changeEmail.trim().length === 0 || busy !== null || !reauthActive}
                  aria-busy={busy === "change-email"}
                >
                  {t("identity_change_submit")}
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setChangeOpen(false)}>
                  {t("common_cancel")}
                </Button>
              </div>
            </form>
          )}

          {changeRequested && !pendingEmail && (
            <p role="status" className="text-[13px] text-ink-soft">
              {t("identity_change_sent")}
            </p>
          )}

          <ul className="flex flex-col divide-y divide-line">
            <li className="flex flex-wrap items-center gap-stack py-3 first:pt-0">
              <span
                aria-hidden
                className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-paper-deep text-ink-soft"
              >
                <Link2 className="size-4" />
              </span>
              <div className="flex min-w-0 flex-[1_1_10rem] flex-col">
                <span className="text-[13.5px] font-semibold text-ink">{t("identity_email")}</span>
                <span className="wrap-anywhere text-[12.5px] text-ink-soft">
                  <Truncate text={email ? email.email : t("identity_not_linked")} kind="body" />
                </span>
              </div>
              {email && (
                <span className="inline-flex items-center gap-1 rounded-full border border-line-strong px-2 py-0.5 text-[11.5px] text-ink-soft">
                  {email.verified ? (
                    <>
                      <BadgeCheck aria-hidden className="size-3.5 text-ember" />
                      {t("identity_verified")}
                    </>
                  ) : (
                    t("identity_unverified")
                  )}
                </span>
              )}
              {email && !email.verified && (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy !== null}
                  aria-busy={busy === "resend"}
                  onClick={() => void resendVerification()}
                >
                  {resent ? t("verify_gate_sent") : t("verify_gate_resend")}
                </Button>
              )}
              {email && (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy !== null || methodCount === 1 || !reauthActive}
                  onClick={() => setConfirmUnbind("email")}
                >
                  {t("identity_unbind")}
                </Button>
              )}
              {email && !pendingEmail && (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy !== null}
                  onClick={() => setChangeOpen((open) => !open)}
                >
                  {t("identity_change")}
                </Button>
              )}
            </li>
            {OAUTH_PROVIDERS.map((provider) => {
              const identity = oauth[provider];
              const enabled = providers.data?.providers.includes(provider) ?? false;
              return (
                <li key={provider} className="flex flex-wrap items-center gap-stack py-3 last:pb-0">
                  <span
                    aria-hidden
                    className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-paper-deep text-ink-soft"
                  >
                    <span className="size-2 rounded-full bg-current" />
                  </span>
                  <div className="flex min-w-0 flex-[1_1_10rem] flex-col">
                    <span className="text-[13.5px] font-semibold text-ink">{t(PROVIDER_LABELS[provider])}</span>
                    <span className="wrap-anywhere text-[12.5px] text-ink-soft">
                      <Truncate
                        text={
                          identity
                            ? (identity.email ?? t("identity_linked_at", { date: formatDate(identity.linkedAt) }))
                            : t("identity_not_linked")
                        }
                        kind="body"
                      />
                    </span>
                  </div>
                  {identity ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busy !== null || methodCount === 1 || lastVerifiedProvider || !reauthActive}
                      onClick={() => setConfirmUnbind(provider)}
                    >
                      {t("identity_unbind")}
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy !== null || !enabled || !canClaim}
                      title={enabled ? undefined : t("login_provider_off")}
                      onClick={() => void startBind(provider)}
                    >
                      {t("identity_bind")}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>

          {email === null && pendingEmail === null && (
            <form
              aria-label={t("identity_bind_email_title")}
              className="flex flex-col gap-2.5 rounded-lg border border-line-strong bg-paper-deep/60 p-3.5"
              onSubmit={(event) => {
                event.preventDefault();
                if (bindEmail.trim().length > 0 && bindPassword.length >= PASSWORD_MIN && busy === null)
                  void submitBindEmail();
              }}
            >
              <div className="flex flex-col gap-1">
                <p className="text-[13.5px] font-semibold text-ink">{t("identity_bind_email_title")}</p>
                <p className="text-[12.5px] leading-relaxed text-ink-soft">
                  {anonymous
                    ? t("identity_claim_email_hint")
                    : t("identity_bind_email_hint", { minutes: EMAIL_CHANGE_TTL_MINUTES })}
                </p>
              </div>
              <Field label={t("identity_email_label")}>
                <Input
                  type="email"
                  autoComplete="email"
                  required
                  value={bindEmail}
                  onChange={(event) => setBindEmail(event.target.value)}
                />
              </Field>
              <div className="flex flex-wrap gap-2.5">
                <Field
                  label={t("identity_password_label")}
                  hint={bindPasswordHint.hint}
                  error={bindPasswordHint.shortMessage}
                >
                  <Input
                    type="password"
                    autoComplete="new-password"
                    minLength={PASSWORD_MIN}
                    maxLength={PASSWORD_MAX}
                    required
                    value={bindPassword}
                    onChange={(event) => setBindPassword(event.target.value)}
                  />
                </Field>
                <Field label={t("identity_password_confirm")} error={bindConfirmHint.shortMessage}>
                  <Input
                    type="password"
                    autoComplete="new-password"
                    minLength={PASSWORD_MIN}
                    maxLength={PASSWORD_MAX}
                    required
                    value={bindConfirm}
                    onChange={(event) => setBindConfirm(event.target.value)}
                  />
                </Field>
              </div>
              <div className="flex items-center gap-inline">
                <Button
                  type="submit"
                  size="sm"
                  disabled={
                    busy !== null || !canClaim || bindEmail.trim().length === 0 || bindPassword.length < PASSWORD_MIN
                  }
                  aria-busy={busy === "bind-email"}
                >
                  {t("identity_bind_email_submit")}
                </Button>
                {!canClaim && <span className="text-[12px] text-ink-faint">{t("identity_reauth_first")}</span>}
              </div>
            </form>
          )}

          {methodCount === 1 && !anonymous && (
            <p className="text-[12px] text-ink-faint">{t("identity_last_method_hint")}</p>
          )}
        </>
      )}

      {error && (
        <p role="alert" className="text-[13px] text-flag">
          {error}
        </p>
      )}

      <ConfirmDialog
        open={confirmUnbind !== null}
        title={t("identity_unbind_confirm_title", { name: confirmUnbind ? methodName(confirmUnbind) : "" })}
        body={t("identity_unbind_confirm_message")}
        confirmLabel={t("identity_unbind")}
        cancelLabel={t("identity_cancel")}
        danger
        onConfirm={() => void submitUnbind()}
        onCancel={() => setConfirmUnbind(null)}
      />
    </Card>
  );
}
