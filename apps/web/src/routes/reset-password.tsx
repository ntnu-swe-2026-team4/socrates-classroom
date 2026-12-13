import { useState } from "react";
import { createFileRoute, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { PASSWORD_MAX, PASSWORD_MIN } from "@socrates/contract";
import { ApiError, client } from "@/api";
import type { MessageKey } from "@/i18n";
import { Button, buttonStyles, Field, Input } from "@/components/ui";
import { useT } from "@/i18n";

export const Route = createFileRoute("/reset-password")({
  component: ResetPasswordPage,
});

function tokenOf(hash: string): string {
  return new URLSearchParams(hash.replace(/^#/, "")).get("token") ?? "";
}

function ResetPasswordPage() {
  const t = useT();
  const navigate = useNavigate();
  const token = useRouterState({ select: (state) => tokenOf(state.location.hash) });
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [state, setState] = useState<{ kind: "idle" | "busy" | "done" | "invalid" | "error"; message?: MessageKey }>({
    kind: "idle",
  });

  async function submit() {
    if (state.kind === "busy") return;
    setState({ kind: "busy" });
    try {
      await client.auth.passwordReset({ token, password });
      setState({ kind: "done" });
      void navigate({ to: "/reset-password", hash: "", replace: true });
    } catch (error) {
      if (error instanceof ApiError && error.code === "reset_token_invalid") {
        setState({ kind: "invalid" });
      } else if (error instanceof ApiError && (error.code === "weak_password" || error.code === "common_password")) {
        setState({
          kind: "error",
          message: error.code === "weak_password" ? "api_err_weak_password" : "api_err_common_password",
        });
      } else {
        setState({ kind: "error" });
      }
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6">
      <div className="w-full max-w-sm">
        <h1 className="text-[22px] leading-tight font-semibold tracking-tight text-ink">{t("reset_title")}</h1>
        {state.kind === "done" ? (
          <div className="mt-3 flex flex-col items-start gap-4">
            <p role="status" className="text-sm leading-relaxed text-ink-soft">
              {t("reset_done")}
            </p>
            <Link to="/login" className={buttonStyles({ variant: "primary" })}>
              {t("login_title")}
            </Link>
          </div>
        ) : !token || state.kind === "invalid" ? (
          <div className="mt-3 flex flex-col items-start gap-4">
            <p role="alert" className="text-sm leading-relaxed text-flag">
              {t("reset_invalid")}
            </p>
            <Link to="/forgot-password" className={buttonStyles({ variant: "outline" })}>
              {t("reset_request_again")}
            </Link>
          </div>
        ) : (
          <form
            className="mt-3 flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              void submit();
            }}
          >
            <Field
              label={t("reset_new_password")}
              hint={t("password_length_hint", { min: PASSWORD_MIN, max: PASSWORD_MAX })}
            >
              <Input
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                minLength={PASSWORD_MIN}
                maxLength={PASSWORD_MAX}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </Field>
            <Button
              variant="ghost"
              size="sm"
              className="self-start"
              aria-pressed={showPassword}
              onClick={() => setShowPassword((shown) => !shown)}
            >
              {showPassword ? t("password_hide") : t("password_show")}
            </Button>
            {state.kind === "error" && (
              <p role="alert" className="text-[13px] text-flag">
                {state.message ? t(state.message) : t("common_error")}
              </p>
            )}
            <Button type="submit" disabled={state.kind === "busy"} aria-busy={state.kind === "busy"}>
              {state.kind === "busy" ? t("dlg_thinking") : t("reset_submit")}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
