import { useState } from "react";
import { createFileRoute, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, client } from "@/api";
import { emailVerifyInfoOptions, meQueryOptions, profileQueryOptions } from "@/api/me";
import { identitiesOptions } from "@/api/queries";
import { AUTH_BOX, AUTH_PRIMARY, AUTH_SECONDARY, AuthPage } from "@/components/AuthPage";
import { cn } from "@/components/ui";
import { useT } from "@/i18n";

export const Route = createFileRoute("/verify-email")({
  component: VerifyEmailPage,
});

type VerifyMode = "verify" | "change" | "cancel" | null;

function fragmentOf(hash: string): { mode: VerifyMode; token: string } {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const token = params.get("token") ?? params.get("change") ?? params.get("cancel") ?? "";
  const mode = params.has("token")
    ? "verify"
    : params.has("change")
      ? "change"
      : params.has("cancel")
        ? "cancel"
        : null;
  return { mode, token };
}

function VerifyEmailPage() {
  const t = useT();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { mode, token } = useRouterState({ select: (state) => fragmentOf(state.location.hash) });
  const [state, setState] = useState<"idle" | "busy" | "done" | "invalid" | "taken" | "error">(
    mode && token ? "idle" : "invalid",
  );
  const info = useQuery({ ...emailVerifyInfoOptions(token), enabled: mode === "verify" && token !== "" });

  const heading =
    mode === "change" ? t("verify_change_title") : mode === "cancel" ? t("verify_cancel_title") : t("verify_title");
  const hint =
    mode === "change" ? t("verify_change_hint") : mode === "cancel" ? t("verify_cancel_hint") : t("verify_hint");
  const submitLabel =
    mode === "change" ? t("verify_change_submit") : mode === "cancel" ? t("verify_cancel_submit") : t("verify_submit");
  const doneLabel =
    mode === "change" ? t("verify_change_done") : mode === "cancel" ? t("verify_cancel_done") : t("verify_done");

  async function submit() {
    if (!mode || !token || state === "busy") return;
    setState("busy");
    try {
      if (mode === "change") await client.auth.emailChangeVerify({ token });
      else if (mode === "cancel") await client.me.emailChangeCancel({ token });
      else {
        await client.auth.emailVerify({ token });
        await queryClient.invalidateQueries({ queryKey: meQueryOptions.queryKey });
        await queryClient.invalidateQueries({ queryKey: profileQueryOptions.queryKey });
      }
      await queryClient.invalidateQueries({ queryKey: identitiesOptions.queryKey });
      setState("done");
      await navigate({ to: "/verify-email", hash: "", replace: true });
    } catch (error) {
      if (error instanceof ApiError && error.code === "email_taken") setState("taken");
      else setState(error instanceof ApiError ? "invalid" : "error");
    }
  }

  return (
    <AuthPage>
      <h1 className="font-serif text-[28px] leading-tight font-black">{heading}</h1>
      {(state === "idle" || state === "busy") && (
        <form
          className="mt-stack flex flex-col items-start gap-stack"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <p className="text-[13px] leading-relaxed text-comic-soft">{hint}</p>
          {info.isSuccess && (
            <div className={cn(AUTH_BOX, "w-full bg-comic-ground px-3.5 py-2.5")}>
              <p className="text-[12px] text-comic-soft">{t("verify_account_caption")}</p>
              <p className="mt-1 text-[14px] font-bold">
                <span className="block wrap-anywhere">{info.data.name}</span>
                <span className="block font-dot text-[13px] wrap-anywhere">{info.data.email}</span>
              </p>
              <p className="mt-1.5 text-[12px] leading-relaxed text-comic-soft">{t("verify_account_warning")}</p>
            </div>
          )}
          <button
            type="submit"
            disabled={state === "busy"}
            aria-busy={state === "busy"}
            className={cn(AUTH_PRIMARY, "mt-1")}
          >
            {state === "busy" ? t("verify_busy") : submitLabel}
          </button>
        </form>
      )}
      {state === "done" && (
        <div className="mt-stack flex flex-col items-start gap-stack">
          <p role="status" className="text-[13px] leading-relaxed text-comic-soft">
            {doneLabel}
          </p>
          <Link to="/home" className={AUTH_PRIMARY}>
            {t("verify_continue")}
          </Link>
        </div>
      )}
      {(state === "invalid" || state === "taken" || state === "error") && (
        <div className="mt-stack flex flex-col items-start gap-stack">
          <p role="alert" className="text-[13px] leading-relaxed text-ember">
            {state === "taken" ? t("verify_taken") : state === "invalid" ? t("verify_invalid") : t("common_error")}
          </p>
          <Link to="/home" className={AUTH_SECONDARY}>
            {t("verify_continue")}
          </Link>
        </div>
      )}
    </AuthPage>
  );
}
