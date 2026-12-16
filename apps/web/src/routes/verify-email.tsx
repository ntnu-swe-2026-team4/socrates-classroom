import { useState } from "react";
import { createFileRoute, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError, client } from "@/api";
import { meQueryOptions, profileQueryOptions } from "@/api/me";
import { identitiesOptions } from "@/api/queries";
import { Button, buttonStyles } from "@/components/ui";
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
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6">
      <div className="w-full max-w-sm">
        <h1 className="text-[22px] leading-tight font-semibold tracking-tight text-ink">{heading}</h1>
        {(state === "idle" || state === "busy") && (
          <form
            className="mt-3 flex flex-col items-start gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              void submit();
            }}
          >
            <p className="text-sm leading-relaxed text-ink-soft">{hint}</p>
            <Button type="submit" disabled={state === "busy"} aria-busy={state === "busy"}>
              {state === "busy" ? t("verify_busy") : submitLabel}
            </Button>
          </form>
        )}
        {state === "done" && (
          <div className="mt-3 flex flex-col items-start gap-4">
            <p role="status" className="text-sm leading-relaxed text-ink-soft">
              {doneLabel}
            </p>
            <Link to="/home" className={buttonStyles({ variant: "primary" })}>
              {t("verify_continue")}
            </Link>
          </div>
        )}
        {(state === "invalid" || state === "taken" || state === "error") && (
          <div className="mt-3 flex flex-col items-start gap-4">
            <p role="alert" className="text-sm leading-relaxed text-flag">
              {state === "taken" ? t("verify_taken") : state === "invalid" ? t("verify_invalid") : t("common_error")}
            </p>
            <Link to="/home" className={buttonStyles({ variant: "outline" })}>
              {t("verify_continue")}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
