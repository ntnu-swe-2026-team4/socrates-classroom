import { useState } from "react";
import { PASSWORD_RESET_TTL_MINUTES } from "@socrates/contract";
import { createFileRoute } from "@tanstack/react-router";
import { client } from "@/api";
import { AUTH_INPUT, AUTH_PRIMARY, AuthPage } from "@/components/AuthPage";
import { useT } from "@/i18n";

export const Route = createFileRoute("/forgot-password")({
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const t = useT();
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent" | "error">("idle");

  async function submit() {
    if (state === "busy") return;
    setState("busy");
    try {
      await client.auth.passwordForgot({ email: email.trim() });
      setState("sent");
    } catch {
      setState("error");
    }
  }

  return (
    <AuthPage>
      <h1 className="font-serif text-[28px] leading-tight font-black">{t("forgot_title")}</h1>
      {state === "sent" ? (
        <p role="status" className="mt-3 text-[13px] leading-relaxed text-comic-soft">
          {t("forgot_sent", { minutes: PASSWORD_RESET_TTL_MINUTES })}
        </p>
      ) : (
        <form
          className="mt-stack flex flex-col gap-stack"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <p className="text-[13px] leading-relaxed text-comic-soft">{t("forgot_hint")}</p>
          <label className="flex flex-col gap-1.5 text-[12.5px] font-medium">
            {t("login_email")}
            <input
              type="email"
              autoComplete="email"
              className={AUTH_INPUT}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
          {state === "error" && (
            <p role="alert" className="text-[13px] text-ember">
              {t("common_error")}
            </p>
          )}
          <button type="submit" disabled={state === "busy"} aria-busy={state === "busy"} className={AUTH_PRIMARY}>
            {state === "busy" ? t("dlg_thinking") : t("forgot_submit")}
          </button>
        </form>
      )}
    </AuthPage>
  );
}
