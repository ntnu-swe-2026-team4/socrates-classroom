import { useState } from "react";
import { createFileRoute, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { PASSWORD_MAX, PASSWORD_MIN } from "@socrates/contract";
import { ApiError, client } from "@/api";
import { AUTH_FOCUS, AUTH_INPUT, AUTH_PRIMARY, AUTH_SECONDARY, AuthPage } from "@/components/AuthPage";
import { cn } from "@/components/ui";
import type { MessageKey } from "@/i18n";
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
  const [state, setState] = useState<{
    kind: "idle" | "busy" | "done" | "invalid" | "error";
    message?: MessageKey;
  }>({ kind: "idle" });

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
    <AuthPage>
      <h1 className="font-serif text-[28px] leading-tight font-black">{t("reset_title")}</h1>
      {state.kind === "done" ? (
        <div className="mt-3 flex flex-col items-start gap-4">
          <p role="status" className="text-[13px] leading-relaxed text-comic-soft">
            {t("reset_done")}
          </p>
          <Link to="/login" className={AUTH_PRIMARY}>
            {t("login_title")}
          </Link>
        </div>
      ) : !token || state.kind === "invalid" ? (
        <div className="mt-3 flex flex-col items-start gap-4">
          <p role="alert" className="text-[13px] leading-relaxed text-vermilion">
            {t("reset_invalid")}
          </p>
          <Link to="/forgot-password" className={AUTH_SECONDARY}>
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
          <label className="flex flex-col gap-1.5 text-[12.5px] font-medium">
            {t("reset_new_password")}
            <input
              id="reset-password-input"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              className={AUTH_INPUT}
              aria-describedby="reset-password-hint"
              minLength={PASSWORD_MIN}
              maxLength={PASSWORD_MAX}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>
          <p id="reset-password-hint" className="text-[12px] text-comic-soft">
            {t("password_length_hint", { min: PASSWORD_MIN, max: PASSWORD_MAX })}
          </p>
          <button
            type="button"
            aria-pressed={showPassword}
            onClick={() => setShowPassword((shown) => !shown)}
            className={cn(AUTH_FOCUS, "cursor-pointer text-[12.5px] underline underline-offset-4 hover:text-comic-ink")}
          >
<<<<<<< HEAD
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
=======
            {showPassword ? t("password_hide") : t("password_show")}
          </button>
          {state.kind === "error" && (
            <p role="alert" className="text-[13px] text-vermilion">
              {state.message ? t(state.message) : t("common_error")}
            </p>
          )}
          <button
            type="submit"
            disabled={state.kind === "busy"}
            aria-busy={state.kind === "busy"}
            className={AUTH_PRIMARY}
          >
            {state.kind === "busy" ? t("dlg_thinking") : t("reset_submit")}
          </button>
        </form>
      )}
    </AuthPage>
>>>>>>> origin/feat/684-stacked
  );
}
