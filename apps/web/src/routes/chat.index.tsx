import { createFileRoute } from "@tanstack/react-router";
import { SidebarToggle } from "@/components/ChatLayout";
import { SocratesWindow } from "@/components/SocratesCompanion";
import { StartChat } from "@/components/StartChat";
import { Truncate } from "@/components/ui";
import { useT } from "@/i18n";

export const Route = createFileRoute("/chat/")({
  component: NewChatPage,
});

function NewChatPage() {
  const t = useT();
  const { soloUserId } = Route.useRouteContext();
  return (
    <div className="@container/chat flex min-h-0 flex-1 flex-col">
      <header className="flex min-h-14 shrink-0 flex-wrap items-center gap-inline border-b border-line bg-paper py-1 pr-3 pl-stack">
        <SidebarToggle className="max-md:order-last" />
        <h1 className="min-w-0 flex-1 truncate pl-1 text-[14.5px] font-medium text-ink">
          <Truncate text={t("chat_new")} kind="title" />
        </h1>
      </header>
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden @2xl/chat:flex-row-reverse">
        <SocratesWindow />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col items-center overflow-y-auto px-gutter py-section wrap-anywhere">
          <div className="my-auto w-full max-w-2xl">
            <p className="text-[12.5px] text-ember">{t("dlg_socrates")}</p>
            <h2 className="mt-1 mb-stack font-serif text-[28px] leading-snug text-ink">{t("home_question")}</h2>
            <StartChat userId={soloUserId} />
          </div>
        </div>
      </div>
    </div>
  );
}
