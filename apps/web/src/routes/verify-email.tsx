import { useState } from "react";
import { createFileRoute, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, client } from "@/api";
import { emailVerifyInfoOptions, meQueryOptions, profileQueryOptions } from "@/api/me";
import { identitiesOptions } from "@/api/queries";
import { AUTH_BOX, AUTH_PRIMARY, AUTH_SECONDARY, AuthPage } from "@/components/AuthPage";
import { cn } from "@/components/ui";
import { type MessageKey, useT } from "@/i18n";

export const Route = createFileRoute("/verify-email")({
  component: VerifyEmailPage,
});

type VerifyMode = "verify" | "change" | "bind" | "cancel";

const FRAGMENT_MODES: readonly (readonly [string, VerifyMode])[] = [
  ["token", "verify"],
  ["change", "change"],
  ["bind", "bind"],
  ["cancel", "cancel"],
];

const MODE_COPY: Record<VerifyMode, Record<"title" | "hint" | "submit" | "done", MessageKey>> = {
  verify: { title: "verify_title", hint: "verify_hint", submit: "verify_submit", done: "verify_done" },
  change: {
    title: "verify_change_title",
    hint: "verify_change_hint",
    submit: "verify_change_submit",
    done: "verify_change_done",
  },
  bind: {
    title: "verify_bind_title",
    hint: "verify_bind_hint",
    submit: "verify_bind_submit",
    done: "verify_bind_done",
  },
  cancel: {
    title: "verify_cancel_title",
    hint: "verify_cancel_hint",
    submit: "verify_cancel_submit",
    done: "verify_cancel_done",
  },
};

function fragmentOf(hash: string): { mode: VerifyMode | null; token: string } {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const found = FRAGMENT_MODES.find(([key]) => params.has(key));
  return found ? { mode: found[1], token: params.get(found[0]) ?? "" } : { mode: null, token: "" };
}

function VerifyEmailPage() {
  const t = useT();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { mode, token } = useRouterState({ select: (state) => fragmentOf(state.location.hash) });
  const [state, setState] = useState<"idle" | "busy" | "done" | "invalid" | "taken" | "error">(
    mode && token ? "idle" : "invalid",
  );
  const [finished, setFinished] = useState<VerifyMode | null>(null);
  const info = useQuery({ ...emailVerifyInfoOptions(token), enabled: mode === "verify" && token !== "" });

  const copy = MODE_COPY[finished ?? mode ?? "verify"];
  const heading = t(copy.title);
  const hint = t(copy.hint);
  const submitLabel = t(copy.submit);
  const doneLabel = t(copy.done);

  async function submit() {
    if (!mode || !token || state === "busy") return;
    setState("busy");
    try {
      if (mode === "change" || mode === "bind") await client.auth.emailChangeVerify({ token });
      else if (mode === "cancel") await client.me.emailChangeCancel({ token });
      else {
        await client.auth.emailVerify({ token });
        await queryClient.invalidateQueries({ queryKey: meQueryOptions.queryKey });
        await queryClient.invalidateQueries({ queryKey: profileQueryOptions.queryKey });
      }
      await queryClient.invalidateQueries({ queryKey: identitiesOptions.queryKey });
      setFinished(mode);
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
          <Link to="/classrooms" className={AUTH_PRIMARY}>
            {t("verify_continue")}
          </Link>
        </div>
      )}
      {(state === "invalid" || state === "taken" || state === "error") && (
        <div className="mt-stack flex flex-col items-start gap-stack">
          <p role="alert" className="text-[13px] leading-relaxed text-ember">
            {state === "taken" ? t("verify_taken") : state === "invalid" ? t("verify_invalid") : t("common_error")}
          </p>
          <Link to="/classrooms" className={AUTH_SECONDARY}>
            {t("verify_continue")}
          </Link>
        </div>
      )}
    </AuthPage>
  );
}
