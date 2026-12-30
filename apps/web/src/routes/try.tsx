import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LogIn, RotateCcw } from "lucide-react";
import { client } from "@/api";
import { meOf } from "@/api/me";
import { guestSoloOptions } from "@/api/queries";
import { ChatLayout } from "@/components/ChatLayout";
import { DialogueView } from "@/components/DialogueView";
import { Button, Pending } from "@/components/ui";
import { useT } from "@/i18n";

export const Route = createFileRoute("/try")({
  beforeLoad: async ({ context }) => {
    const me = await meOf(context.queryClient);
    if (me) throw redirect({ to: "/chat", replace: true });
  },
  component: GuestTrialPage,
});

function GuestTrialPage() {
  const t = useT();
  const queryClient = useQueryClient();
  const session = useQuery(guestSoloOptions);
  const restart = useMutation({
    mutationFn: () => client.solo.guest.start({ fresh: true }),
    onSuccess: (next) => {
      queryClient.setQueryData(guestSoloOptions.queryKey, next);
    },
  });

  if (session.isPending) {
    return (
      <ChatLayout>
        <Pending className="flex-1" label={t("common_loading")} />
      </ChatLayout>
    );
  }

  if (session.isError || !session.data) {
    return (
      <ChatLayout>
        <div className="flex flex-1 flex-col items-center justify-center gap-stack px-gutter text-center">
          <p role="alert" className="text-[14px] text-ink-soft">
            {t("guest_trial_error")}
          </p>
          <Button variant="outline" size="sm" onClick={() => void session.refetch()}>
            {t("dlg_retry")}
          </Button>
        </div>
      </ChatLayout>
    );
  }

  const current = session.data;
  const owner = current.guestId;

  return (
    <ChatLayout>
      <div
        role="status"
        className="flex shrink-0 flex-wrap items-center justify-between gap-inline border-b border-line bg-ember-wash pr-gutter py-2 pl-gutter text-[12.5px] wrap-anywhere text-ink"
      >
        <div className="flex min-w-0 items-center gap-inline">
          <span className="shrink-0 border border-line-strong bg-paper px-2 py-0.5 text-[11px] font-bold tracking-wider text-ink">
            {t("guest_mode_badge")}
          </span>
          <span className="min-w-0 text-ink-soft">{t("guest_trial_banner")}</span>
        </div>
        <Link
          to="/settings"
          search={{ section: "account" }}
          className="touch-target inline-flex max-w-full items-center gap-inline border border-line-strong bg-paper px-2.5 py-1 text-[12px] font-semibold text-ink transition-colors hover:bg-ink hover:text-paper"
        >
          <LogIn className="size-3.5" aria-hidden />
          {t("guest_trial_login")}
        </Link>
      </div>
      <DialogueView
        backTo="/"
        key={`${owner}:${current.threadId}`}
        threadId={current.threadId}
        userId={owner}
        agent="solo-chat"
        title={t("guest_trial_title")}
        subtitle={t("guest_mode_badge")}
        intro={{ kind: "socrates", text: t("guest_trial_statement") }}
        prompts={[t("chat_suggest_1"), t("chat_suggest_2"), t("chat_suggest_3")]}
        headerActions={
          <button
            type="button"
            disabled={restart.isPending}
            onClick={() => restart.mutate()}
            aria-label={t("guest_trial_new")}
            title={t("guest_trial_new")}
            className="touch-target flex min-h-8 shrink-0 cursor-pointer items-center justify-center gap-inline rounded-full border border-line-strong px-2.5 text-xs text-ink-soft transition-colors hover:border-ember-deep hover:text-ink disabled:opacity-50"
          >
            <RotateCcw className="size-3.5" aria-hidden />
            <span className="hidden @xl/chat:inline">{t("guest_trial_new")}</span>
          </button>
        }
      />
    </ChatLayout>
  );
}
