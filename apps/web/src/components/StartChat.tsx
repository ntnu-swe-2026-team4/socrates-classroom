import { useCallback, useRef, useState } from "react";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowUp, Keyboard, Mic } from "lucide-react";
import { client } from "@/api";
import { soloThreadOptions, soloThreadsOptions } from "@/api/queries";
import { HoldToTalkButton, VOICE_ERROR_KEY, VOICE_HINT_KEY, VoicePreview } from "@/components/DialogueView";
import { Spinner, Truncate } from "@/components/ui";
import { useVoiceInput } from "@/hooks/useVoiceInput";
import { useT, type MessageKey } from "@/i18n";
import type { SoloThread } from "@socrates/contract";

const SUGGESTIONS: MessageKey[] = ["chat_suggest_1", "chat_suggest_2", "chat_suggest_3"];

const onAmplitudeNoop = () => {};

export function StartChat({ userId }: { userId: string }) {
  const t = useT();
  const navigate = useNavigate();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [voiceMode, setVoiceMode] = useState(false);
  const start = useMutation({
    mutationFn: ({ question }: { question: string; voiceMode: boolean }) =>
      client.solo.threads.create({ title: question.replace(/\s+/g, " ").slice(0, 120) }),
    onSuccess: async (chat, { question, voiceMode }) => {
      const list = soloThreadsOptions(userId);
      await queryClient.cancelQueries({ queryKey: list.queryKey, exact: true });
      queryClient.setQueryData(list.queryKey, (previous: SoloThread[] | undefined) => [
        chat,
        ...(previous?.filter((thread) => thread.id !== chat.id) ?? []),
      ]);
      queryClient.setQueryData(soloThreadOptions(userId, chat.id).queryKey, chat);
      void queryClient.invalidateQueries({ queryKey: list.queryKey, exact: true });
      if (!router.state.matches.some((match) => match.routeId === "/chat/")) return;
      await navigate({
        to: "/chat/$chatId",
        params: { chatId: chat.id },
        state: { soloQuestion: { text: question, operationId: crypto.randomUUID(), voiceMode } },
      });
    },
  });

  function submit(value: string) {
    const question = value.trim();
    if (!question || start.isPending) return;
    start.mutate({ question: question.slice(0, 2000), voiceMode });
  }

  function onVoiceFinal(transcript: string) {
    setText(transcript.slice(0, 2000));
    switchMode(false);
  }

  const voice = useVoiceInput(onVoiceFinal, onAmplitudeNoop);

  const modeSwitched = useRef(false);
  const focusAfterSwitch = useCallback((node: HTMLElement | null) => {
    if (!modeSwitched.current || !node) return;
    modeSwitched.current = false;
    node.focus();
  }, []);

  function switchMode(next: boolean) {
    modeSwitched.current = true;
    if (next) voice.prepare();
    if (!next && voice.state === "listening") voice.stop();
    setVoiceMode(next);
  }

  return (
    <div className="flex flex-col gap-inline">
      <form
        aria-busy={start.isPending}
        className="rounded-2xl border border-line-strong bg-paper focus-within:border-ink"
        onSubmit={(event) => {
          event.preventDefault();
          submit(text);
        }}
      >
        {voiceMode ? (
          <div className="flex flex-col items-center px-3 pt-4 pb-3">
            <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-3">
              <button
                type="button"
                onClick={() => switchMode(false)}
                aria-label={t("dlg_text_mode")}
                title={t("dlg_text_mode")}
                className="touch-target flex size-10 shrink-0 cursor-pointer items-center justify-center justify-self-end rounded-full border border-line-strong bg-paper-deep text-ink-soft transition-colors hover:border-ember-deep hover:text-ink"
              >
                <Keyboard className="size-4" />
              </button>
              <HoldToTalkButton ref={focusAfterSwitch} voice={voice} disabled={start.isPending} />
              {start.isPending ? <Spinner className="justify-self-start" /> : <span />}
            </div>
            <p className="pt-1 text-[12px] text-ink-faint">{t(VOICE_HINT_KEY[voice.state])}</p>
          </div>
        ) : (
          <>
            <textarea
              ref={focusAfterSwitch}
              rows={2}
              value={text}
              maxLength={2000}
              aria-label={t("chat_start_placeholder")}
              placeholder={t("chat_start_placeholder")}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing || event.keyCode === 229) return;
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  submit(text);
                }
              }}
              className="block w-full resize-none bg-transparent px-3 pt-3 text-[15px] leading-6 text-ink outline-none placeholder:text-ink-soft"
            />
            <div className="flex items-center justify-between gap-inline px-2 pb-2">
              <span className="truncate pl-1 text-[11.5px] text-ink-soft">
                <Truncate text={t("chat_start_hint")} kind="body" />
              </span>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => switchMode(true)}
                  disabled={start.isPending}
                  aria-label={t("dlg_voice_mode")}
                  title={t("dlg_voice_mode")}
                  className="touch-target flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line-strong text-ink-soft transition-colors hover:border-ember-deep hover:text-ink disabled:opacity-40"
                >
                  <Mic className="size-4" />
                </button>
                <button
                  type="submit"
                  disabled={!text.trim() || start.isPending}
                  aria-label={t("common_send")}
                  className="touch-target flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-ink text-paper transition-colors hover:bg-ember hover:text-on-ember disabled:opacity-40"
                >
                  {start.isPending ? (
                    <Spinner className="border-paper/30 border-t-paper" />
                  ) : (
                    <ArrowUp className="size-4" />
                  )}
                </button>
              </div>
            </div>
          </>
        )}
      </form>
      <VoicePreview text={voice.preview} />
      {voice.error && (
        <p
          role="alert"
          className="wrap-anywhere rounded-full bg-flag-wash px-4 py-1.5 text-center text-[13px] text-flag"
        >
          <Truncate text={t(VOICE_ERROR_KEY[voice.error])} kind="body" />
        </p>
      )}
      {start.isError && (
        <p role="alert" className="text-[12.5px] text-flag">
          {t("common_error")}
        </p>
      )}
      <div className="flex flex-wrap gap-inline">
        {SUGGESTIONS.map((key) => (
          <button
            key={key}
            type="button"
            disabled={start.isPending}
            onClick={() => submit(t(key))}
            className="touch-target max-w-full cursor-pointer rounded-full border border-line px-2.5 py-1 text-[12.5px] text-ink-soft transition-colors hover:border-ember hover:text-ink disabled:opacity-50"
          >
            {t(key)}
          </button>
        ))}
      </div>
    </div>
  );
}
