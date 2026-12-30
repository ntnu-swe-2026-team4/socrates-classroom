import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type Ref } from "react";
import type { ActivitySelfStatus } from "@socrates/contract";
import { Keyboard, MessageCircleQuestionMark, Mic, Send, Square, TextSearch } from "lucide-react";
import { BtwPanel, type BtwPanelHandle } from "@/components/BtwPanel";
import { PhoneBack, type PhoneBackTarget, SidebarToggle, useSidebarOverlay } from "@/components/ChatLayout";
import { Diagram } from "@/components/Diagram";
import { DotMatrixLoader } from "@/components/DotMatrixLoader";
import { SocratesWindow } from "@/components/SocratesCompanion";
import { TermPanel, type TermPanelHandle } from "@/components/TermPanel";
import { StudentStatusBadge } from "@/components/StudentStatusBadge";
import { cn, Truncate } from "@/components/ui";
import { dialogueSegmentsOf, plainSegmentOf } from "@/lib/diagram";
import { textOf, useDialogue, type DialogueAgent } from "@/hooks/useDialogue";
import { selectionPopoverClass, useSelectionPopover } from "@/hooks/useSelectionPopover";
import { useElapsed } from "@/hooks/useSubscription";
import { useVoiceInput, type VoiceInput, type VoiceState } from "@/hooks/useVoiceInput";
import { useDialogueSound } from "@/hooks/useSound";
import { playSound } from "@/lib/sound";
import { studentStatusWithConclusion } from "@/lib/studentStatus";
import { useT, type MessageKey } from "@/i18n";

export const VOICE_HINT_KEY: Record<VoiceState, MessageKey> = {
  idle: "dlg_hold_to_talk",
  listening: "dlg_listening",
  processing: "dlg_transcribing",
};

export const VOICE_ERROR_KEY: Record<"denied" | "unsupported" | "failed", MessageKey> = {
  denied: "voice_denied",
  unsupported: "voice_unsupported",
  failed: "voice_failed",
};

const onAmplitudeNoop = () => {};

type DialogueSoundError = { kind: "dialogue"; error: unknown } | { kind: "tts" } | { kind: "voice" };

const BTW_COMMAND = /^\/btw(?:\s+([\s\S]*))?$/i;

type SidePanel = "term" | "btw" | null;

const VEIL_MASK = "linear-gradient(to bottom, transparent, black 5rem)";

export interface DialogueViewProps {
  threadId: string;
  userId: string;
  agent?: DialogueAgent;
  title: string;
  subtitle?: string;
  backTo?: PhoneBackTarget;
  intro?: DialogueIntro;
  prompts?: string[];
  autoSend?: string;
  autoSendOperationId?: string;
  onAutoSent?: (receipt?: { accepted: boolean }) => void;
  onSubmitReceipt?: () => void;
  onActivityFinished?: () => void;
  onFirstSend?: (text: string) => void;
  openTerm?: string;
  onTermOpened?: () => void;
  headerActions?: ReactNode;
  closedNotice?: ReactNode;
  initialVoiceMode?: boolean;
  studentStatus?: ActivitySelfStatus;
}

export type DialogueIntro =
  { readonly kind: "socrates"; readonly text: string } | { readonly kind: "topic"; readonly statement: string };

export function DialogueView({
  threadId,
  userId,
  agent,
  title,
  subtitle,
  backTo,
  intro,
  prompts = [],
  autoSend,
  autoSendOperationId,
  onAutoSent,
  onSubmitReceipt,
  onActivityFinished,
  onFirstSend,
  openTerm,
  onTermOpened,
  headerActions,
  closedNotice,
  initialVoiceMode = false,
  studentStatus,
}: DialogueViewProps) {
  const t = useT();
  const [openingIndex, setOpeningIndex] = useState(0);
  const openingIndexSafe = prompts.length === 0 ? 0 : openingIndex % prompts.length;
  const openingPrompt = prompts[openingIndexSafe];
  const {
    items,
    draft,
    phase,
    error,
    ttsFailed,
    ttsSkipped,
    ready,
    viewReady,
    canLoadEarlier,
    loadEarlier,
    fillGap,
    send,
    retryLast,
    replay,
    interrupt,
    conclusion,
    conclude,
  } = useDialogue(threadId, userId, {
    agent,
    openingPromptIndex: prompts.length > 0 ? openingIndexSafe : undefined,
    autoSend,
    autoSendOperationId,
    onAutoSent,
    onSubmitReceipt,
    onActivityFinished,
    onDisconnect: () => void voice.stop(),
  });

  const [sidePanel, setSidePanel] = useState<SidePanel>(null);
  const concluded = conclusion === "concluded";
  const resolvedStudentStatus = studentStatus ? studentStatusWithConclusion(studentStatus, conclusion) : undefined;
  const closed = closedNotice ?? (concluded ? t("dlg_concluded") : undefined);
  const focusClosedNext = useRef(false);
  const focusClosedNotice = useCallback((node: HTMLDivElement | null) => {
    if (!node || !focusClosedNext.current) return;
    focusClosedNext.current = false;
    node.focus();
  }, []);
  if (concluded && sidePanel !== null) setSidePanel(null);
  const panelOpen = sidePanel === "term";
  const setPanelOpen = (open: boolean) => setSidePanel(open ? "term" : null);
  const togglePanel = (panel: Exclude<SidePanel, null>) =>
    setSidePanel((current) => (current === panel ? null : panel));
  const btwRef = useRef<BtwPanelHandle>(null);
  const connectGraceOver = useElapsed(3000);
  const panelRef = useRef<TermPanelHandle>(null);

  const lastTerm = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (openTerm === null || openTerm === undefined) {
      lastTerm.current = null;
      return;
    }
    if (openTerm === lastTerm.current) return;
    lastTerm.current = openTerm;
    setSidePanel("term");
    panelRef.current?.openTerm(openTerm);
    onTermOpened?.();
  }, [openTerm, onTermOpened]);

  const hasEntries = items.some((item) => item.kind === "entry");
  const submit = useCallback(
    (value: string) => {
      const sent = send(value.slice(0, 2000));
      if (sent) playSound("send");
      if (sent && !hasEntries) onFirstSend?.(value);
      return sent;
    },
    [send, hasEntries, onFirstSend],
  );

  const [text, setText] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);

  function onVoiceFinal(transcript: string) {
    setText(transcript.slice(0, 2000));
    switchMode(false);
  }
  const voice = useVoiceInput(onVoiceFinal, onAmplitudeNoop);

  const [voiceMode, setVoiceMode] = useState(initialVoiceMode);
  const soundError: DialogueSoundError | null = error
    ? { kind: "dialogue", error }
    : ttsFailed
      ? { kind: "tts" }
      : voice.error
        ? { kind: "voice" }
        : null;
  useDialogueSound(phase, soundError);
  const sidebarOverlay = useSidebarOverlay();
  const modeSwitched = useRef(false);
  const attachHold = useCallback((node: HTMLButtonElement | null) => {
    if (!modeSwitched.current || !node) return;
    modeSwitched.current = false;
    node.focus();
  }, []);

  const voiceOverlay = voiceMode && ready && !closed;
  const footerRef = useRef<HTMLElement>(null);
  const [overlayHeight, setOverlayHeight] = useState(0);
  useLayoutEffect(() => {
    const element = footerRef.current;
    if (!voiceOverlay || !element) {
      setOverlayHeight(0);
      return;
    }
    const measure = () => setOverlayHeight(element.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [voiceOverlay]);

  function switchMode(next: boolean) {
    modeSwitched.current = true;
    if (next) voice.prepare();
    if (!next && voice.state === "listening") void voice.stop();
    setVoiceMode(next);
  }

  const attachInput = useCallback((node: HTMLTextAreaElement | null) => {
    inputRef.current = node;
    if (!modeSwitched.current || !node) return;
    modeSwitched.current = false;
    node.focus();
  }, []);
  const scrollRef = useRef<HTMLDivElement>(null);
  const pinnedRef = useRef(true);
  const { selection, clear: clearSelection } = useSelectionPopover(scrollRef);

  function lookupSelection() {
    if (!selection) return;
    setPanelOpen(true);
    panelRef.current?.openTerm(selection.text);
    clearSelection();
  }

  useLayoutEffect(() => {
    const element = scrollRef.current;
    if (!element || !pinnedRef.current) return;
    element.scrollTop = element.scrollHeight;
  });

  // biome-ignore lint/correctness/useExhaustiveDependencies: textarea height follows every text change
  useLayoutEffect(() => {
    const element = inputRef.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight, 160)}px`;
  }, [text]);

  function onScroll() {
    const element = scrollRef.current;
    if (!element) return;
    pinnedRef.current = element.scrollHeight - element.scrollTop - element.clientHeight < 48;
  }

  const streaming = phase === "streaming";
  const busy = phase !== "idle";
  const awaitingReply = phase === "thinking" || phase === "streaming";
  const status =
    voice.state !== "idle"
      ? t(VOICE_HINT_KEY[voice.state])
      : phase === "thinking"
        ? t("dlg_thinking")
        : phase === "streaming"
          ? t("dlg_streaming")
          : phase === "speaking"
            ? t("dlg_speaking")
            : "";

  function submitText() {
    const command = BTW_COMMAND.exec(text.trim());
    if (command) {
      setSidePanel("btw");
      const question = command[1]?.trim();
      if (question) btwRef.current?.ask(question);
      setText("");
      return;
    }
    if (!text.trim() || awaitingReply || !viewReady) return;
    if (submit(text)) setText("");
  }

  const showIntro = !hasEntries && !draft;
  const topicStatement = intro?.kind === "topic" ? intro.statement : undefined;

  return (
    <div className="@container/dialogue flex min-h-0 min-w-0 flex-1">
      <section
        className={cn(
          "@container/chat relative flex min-h-0 min-w-0 flex-1 flex-col",
          sidePanel && "@max-3xl/dialogue:hidden",
        )}
      >
        <header className="flex min-h-14 shrink-0 flex-wrap items-center gap-inline border-b border-line bg-paper py-1 pr-3 pl-stack">
          {backTo && <PhoneBack to={backTo} />}
          <SidebarToggle className="max-md:order-last" />
          <div className="min-w-0 flex-1 pl-1">
            <h1 className="truncate text-[14.5px] font-medium text-ink">
              <Truncate text={title} kind="title" />
            </h1>
            <div className="flex flex-wrap items-center gap-x-inline gap-y-0.5">
              {subtitle && (
                <p className="min-w-0 truncate text-[11.5px] text-ink-soft">
                  <Truncate text={subtitle} kind="body" />
                </p>
              )}
              {resolvedStudentStatus && <StudentStatusBadge status={resolvedStudentStatus} />}
            </div>
          </div>
          {status && <span className="state-shimmer hidden text-[12px] @2xl/chat:inline">{status}</span>}
          {busy && (
            <button
              type="button"
              onClick={interrupt}
              className="touch-target min-h-8 cursor-pointer rounded-full px-2.5 text-xs text-ink-soft hover:bg-paper-deep hover:text-ink"
            >
              {t("dlg_tap_to_interrupt")}
            </button>
          )}
          {headerActions}
          <button
            type="button"
            onClick={() => togglePanel("btw")}
            disabled={concluded}
            aria-label={t("btw_panel")}
            aria-pressed={sidePanel === "btw"}
            title={t("btw_slash_hint")}
            className={cn(
              "touch-target flex min-h-8 shrink-0 cursor-pointer items-center justify-center gap-inline rounded-full border px-2.5 text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-50",
              sidePanel === "btw"
                ? "border-ember bg-ember-wash text-ember"
                : "border-line-strong text-ink-soft hover:border-ember-deep hover:text-ink",
            )}
          >
            <MessageCircleQuestionMark className="size-3.5" />
            <span className="hidden @xl/chat:inline">{t("btw_panel")}</span>
          </button>
          <button
            type="button"
            onClick={() => togglePanel("term")}
            disabled={concluded}
            aria-label={t("term_panel")}
            aria-pressed={panelOpen}
            title={t("term_panel")}
            className={cn(
              "touch-target flex min-h-8 shrink-0 cursor-pointer items-center justify-center gap-inline rounded-full border px-2.5 text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-50",
              panelOpen
                ? "border-ember bg-ember-wash text-ember"
                : "border-line-strong text-ink-soft hover:border-ember-deep hover:text-ink",
            )}
          >
            <TextSearch className="size-3.5" />
            <span className="hidden @xl/chat:inline">{t("term_panel")}</span>
          </button>
        </header>

        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden @2xl/chat:flex-row-reverse">
          <SocratesWindow bottomInset={overlayHeight} />
          <div
            ref={scrollRef}
            onScroll={onScroll}
            className="stream-scroll min-h-0 min-w-0 flex-1 overflow-y-auto"
            style={overlayHeight ? { paddingBottom: overlayHeight } : undefined}
            aria-busy={busy}
          >
            <div className="mx-auto flex w-full max-w-page flex-col gap-stack px-gutter py-section wrap-anywhere">
              {showIntro && intro?.kind === "socrates" && <Turn speaker="assistant" text={intro.text} />}
              {showIntro && topicStatement && <Turn speaker="assistant" text={t("dlg_intro_guidance")} />}
              {topicStatement && (
                <div className="pl-[calc(--spacing(8)+var(--spacing-stack))]">
                  <p className="text-[11px] tracking-wider text-ink-faint">{t("dlg_intro_statement_label")}</p>
                  <p
                    data-intro-statement=""
                    className="mt-1 max-w-[56rem] border-l-2 border-ember-deep pl-4 font-serif text-[15px] leading-8 wrap-anywhere text-ink-soft"
                  >
                    {topicStatement}
                  </p>
                </div>
              )}
              {showIntro && openingPrompt && (
                <div className="flex max-w-[56rem] flex-wrap items-center gap-x-stack gap-y-inline">
                  <div aria-live="polite" className="min-w-0 flex-1" data-opening-question="">
                    <Turn speaker="assistant" text={openingPrompt} />
                  </div>
                  {prompts.length > 1 && (
                    <button
                      type="button"
                      disabled={Boolean(closed)}
                      onClick={() => setOpeningIndex((current) => (current + 1) % prompts.length)}
                      className="touch-target shrink-0 cursor-pointer rounded-full border border-line-strong px-3 py-1 text-[12.5px] text-ink-soft transition-colors hover:border-ember hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {t("dlg_another_question")}
                    </button>
                  )}
                </div>
              )}
              {canLoadEarlier && (
                <button
                  type="button"
                  onClick={loadEarlier}
                  className="touch-target mx-auto cursor-pointer rounded-full border border-line-strong px-3 py-1 text-[12.5px] text-ink-soft transition-colors hover:text-ink"
                >
                  {t("dlg_load_earlier")}
                </button>
              )}
              {items.map((item) => {
                if (item.kind === "gap") {
                  return (
                    <button
                      type="button"
                      key={`gap-${item.after}-${item.upTo}`}
                      onClick={() => void fillGap(item)}
                      className="touch-target mx-auto cursor-pointer rounded-full border border-line-strong px-3 py-1 text-[12.5px] text-ink-soft transition-colors hover:text-ink"
                    >
                      {t("dlg_load_missing")}
                    </button>
                  );
                }
                if (item.kind !== "entry") return null;
                const entry = item.entry;
                if (entry.kind !== "pi.user" && entry.kind !== "pi.assistant") return null;
                const content = textOf(entry.model?.[0]);
                if (content === "") return null;
                return (
                  <Turn key={`e${entry.id}`} speaker={entry.kind === "pi.user" ? "user" : "assistant"} text={content} />
                );
              })}
              <div aria-live="polite">
                {draft ? (
                  <Turn speaker="assistant" text={draft} caret={streaming} />
                ) : (
                  phase === "thinking" && <ThinkingTurn />
                )}
              </div>
            </div>
          </div>
        </div>

        {selection && !concluded && (
          <button
            type="button"
            onClick={lookupSelection}
            className={cn(
              "fixed z-50 -translate-x-1/2 cursor-pointer rounded-full bg-ink px-3 py-1.5 text-[12.5px] text-paper shadow-sm",
              selectionPopoverClass(selection),
            )}
            style={{ left: selection.x, top: selection.y }}
          >
            {t("term_lookup")}「
            <span className="inline-block max-w-52 truncate align-middle">
              <Truncate text={selection.text} kind="body" />
            </span>
            」
          </button>
        )}

        <footer
          ref={footerRef}
          className={cn(
            "pb-stack",
            voiceOverlay ? "absolute inset-x-0 bottom-0 pt-20" : "shrink-0 border-t border-line pt-stack",
          )}
        >
          {voiceOverlay && (
            <div
              aria-hidden
              className="absolute inset-0 bg-paper/70 backdrop-blur-xl"
              style={{ maskImage: VEIL_MASK, WebkitMaskImage: VEIL_MASK }}
            />
          )}
          <div className="relative mx-auto flex w-full max-w-page flex-col gap-inline px-gutter wrap-anywhere">
            <VoicePreview text={voice.preview} />
            {voice.error && (
              <p
                role="alert"
                className="wrap-anywhere rounded-full bg-flag-wash px-4 py-1.5 text-center text-[13px] text-flag"
              >
                <Truncate text={t(VOICE_ERROR_KEY[voice.error])} kind="body" />
              </p>
            )}
            {error && (
              <Notice
                tone="alert"
                text={t(
                  error.code === "protocol_version_mismatch"
                    ? "dlg_err_reload"
                    : error.code === "ActivityFinished"
                      ? "dlg_err_finished"
                      : "dlg_error",
                )}
                action={
                  error.code === "protocol_version_mismatch"
                    ? { label: t("dlg_reconnect"), onClick: () => location.reload() }
                    : error.code === "ActivityFinished"
                      ? undefined
                      : { label: t("dlg_retry"), onClick: retryLast }
                }
              />
            )}
            {ttsFailed && !error && (
              <Notice tone="alert" text={t("dlg_tts_failed")} action={{ label: t("dlg_replay"), onClick: replay }} />
            )}
            {ttsSkipped && !ttsFailed && !error && (
              <Notice text={t("dlg_tts_skipped")} action={{ label: t("dlg_replay"), onClick: replay }} />
            )}
            {text.trimStart().startsWith("/") && !closed && ready && (
              <p className="truncate px-4 text-[12.5px] text-ink-faint">
                <Truncate text={t("btw_slash_hint")} kind="body" />
              </p>
            )}
            {conclusion === "proposed" && !closed && ready && (
              <Notice
                text={t("dlg_conclude_hint")}
                action={{
                  label: t("dlg_conclude"),
                  onClick: () => {
                    if (conclude()) focusClosedNext.current = true;
                  },
                }}
              />
            )}
            {closed ? (
              <Notice text={closed} focusRef={focusClosedNotice} />
            ) : !ready ? (
              <Notice
                text={connectGraceOver ? t("dlg_offline") : t("dlg_connecting")}
                action={connectGraceOver ? { label: t("dlg_reconnect"), onClick: () => location.reload() } : undefined}
              />
            ) : voiceMode ? (
              <div className="flex flex-col items-center">
                <div
                  className={cn(
                    "relative grid w-full grid-cols-[1fr_auto_1fr] items-center gap-3 pt-2",
                    !sidebarOverlay && "z-[1]",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => switchMode(false)}
                    aria-label={t("dlg_text_mode")}
                    title={t("dlg_text_mode")}
                    className="touch-target flex size-10 shrink-0 cursor-pointer items-center justify-center justify-self-end rounded-full border border-line-strong bg-paper-deep text-ink-soft transition-colors hover:border-ember-deep hover:text-ink"
                  >
                    <Keyboard className="size-4" />
                  </button>
                  <HoldToTalkButton ref={attachHold} voice={voice} disabled={awaitingReply || !viewReady} />
                  {awaitingReply ? (
                    <button
                      type="button"
                      onClick={interrupt}
                      aria-label={t("dlg_tap_to_interrupt")}
                      title={t("dlg_tap_to_interrupt")}
                      className="touch-target flex size-10 shrink-0 cursor-pointer items-center justify-center justify-self-start rounded-full bg-ink text-paper"
                    >
                      <Square className="size-3.5" />
                    </button>
                  ) : (
                    <span />
                  )}
                </div>
                <p className={cn("relative pt-1 text-[12px] text-ink-faint", !sidebarOverlay && "z-[1]")}>
                  {t(VOICE_HINT_KEY[voice.state])}
                </p>
              </div>
            ) : (
              <div className="flex items-center gap-inline">
                <button
                  type="button"
                  onClick={() => switchMode(true)}
                  aria-label={t("dlg_voice_mode")}
                  title={t("dlg_voice_mode")}
                  disabled={!viewReady}
                  className="touch-target flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line-strong bg-paper-deep text-ink-soft transition-colors hover:border-ember-deep hover:text-ink disabled:opacity-50"
                >
                  <Mic className="size-4" />
                </button>
                <textarea
                  ref={attachInput}
                  rows={1}
                  value={text}
                  aria-label={t("dlg_input_placeholder")}
                  placeholder={t("dlg_input_placeholder")}
                  disabled={!viewReady}
                  maxLength={2000}
                  onChange={(event) => setText(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      submitText();
                    }
                  }}
                  className="touch-target block max-h-[160px] min-h-10 min-w-0 flex-1 resize-none rounded-[20px] border border-line-strong bg-paper-deep px-4 py-2 text-sm leading-6 text-ink outline-none placeholder:text-ink-faint focus:border-ink"
                />
                {awaitingReply ? (
                  <button
                    type="button"
                    onClick={interrupt}
                    aria-label={t("dlg_tap_to_interrupt")}
                    className="touch-target flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-ink text-paper"
                  >
                    <Square className="size-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={submitText}
                    disabled={!text.trim() || (!viewReady && !BTW_COMMAND.test(text.trim()))}
                    aria-label={t("common_send")}
                    className="touch-target flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-ink text-paper transition-colors hover:bg-ember hover:text-on-ember disabled:opacity-50"
                  >
                    <Send className="size-4" />
                  </button>
                )}
              </div>
            )}
          </div>
        </footer>
      </section>

      <TermPanel ref={panelRef} open={panelOpen} onClose={() => setPanelOpen(false)} />
      <BtwPanel
        ref={btwRef}
        open={sidePanel === "btw"}
        onClose={() => setSidePanel(null)}
        threadId={threadId}
        userId={userId}
        agent={agent}
      />
    </div>
  );
}

export function VoicePreview({ text }: { text: string }) {
  if (!text) return null;
  return (
    <div
      aria-live="polite"
      className="flex max-h-[4.5rem] flex-col justify-end overflow-hidden rounded-2xl bg-paper-deep px-4 py-1.5 text-[13px] leading-5 text-ink-faint"
    >
      <p>{text}</p>
    </div>
  );
}

export function HoldToTalkButton({
  ref,
  voice,
  disabled,
}: {
  ref?: Ref<HTMLButtonElement>;
  voice: VoiceInput;
  disabled?: boolean;
}) {
  const t = useT();
  const listening = voice.state === "listening";

  const beginHold = () => {
    playSound("transitionUp", 0.5);
    void voice.start();
  };

  const endHold = () => {
    playSound("transitionDown", 0.5);
    voice.stop();
  };

  return (
    <button
      ref={ref}
      type="button"
      aria-label={t("dlg_hold_to_talk")}
      title={t("dlg_hold_to_talk")}
      data-no-click-sound
      disabled={disabled}
      onPointerDown={(event) => {
        event.preventDefault();
        beginHold();
      }}
      onPointerUp={() => listening && endHold()}
      onPointerCancel={endHold}
      onPointerLeave={() => listening && endHold()}
      onKeyDown={(event) => {
        if (event.repeat) return;
        if (event.key === " " || event.key === "Enter") {
          event.preventDefault();
          beginHold();
        }
      }}
      onKeyUp={() => listening && endHold()}
      onBlur={() => listening && endHold()}
      style={{ touchAction: "none" }}
      className={cn(
        "flex size-14 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors disabled:opacity-50",
        listening
          ? "border-ember bg-ember text-on-ember"
          : "border-line-strong bg-paper-deep text-ink-soft hover:border-ember-deep hover:text-ink",
      )}
    >
      <Mic className="size-5" />
    </button>
  );
}

function Notice({
  text,
  tone,
  action,
  focusRef,
}: {
  text: ReactNode;
  tone?: "alert";
  action?: { label: string; onClick: () => void };
  focusRef?: Ref<HTMLDivElement>;
}) {
  return (
    <div
      ref={focusRef}
      tabIndex={focusRef ? -1 : undefined}
      role={tone === "alert" ? "alert" : "status"}
      className="flex items-center gap-inline rounded-xl border border-line bg-card px-3 py-2 text-[13px] text-ink-soft"
    >
      <span className="min-w-0 flex-1">{text}</span>
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="shrink-0 cursor-pointer rounded-full border border-line-strong px-2.5 py-1 text-[12.5px] text-ember transition-colors hover:border-ember"
        >
          {action.label}
        </button>
      )}
    </div>
  );
}

export function ThinkingTurn() {
  const t = useT();
  return (
    <div className="anim-rise flex items-start gap-stack">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-line-strong bg-paper-deep font-serif text-sm text-ember">
        {t("bubble_socrates")}
      </span>
      <p className="flex min-h-8 items-center gap-inline text-[13.5px] text-ink-soft">
        <DotMatrixLoader pattern="sparkle" size="sm" className="text-ember" />
        {t("dlg_thinking")}
      </p>
    </div>
  );
}

export function Turn({ speaker, text, caret }: { speaker: "user" | "assistant"; text: string; caret?: boolean }) {
  const t = useT();
  const idPrefix = useId();
  const mine = speaker === "user";
  const segments = useMemo(
    () => (mine ? plainSegmentOf(text) : dialogueSegmentsOf(text, idPrefix)),
    [mine, text, idPrefix],
  );
  return (
    <div className={cn("anim-rise flex items-start gap-stack", mine && "flex-row-reverse")}>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-line-strong bg-paper-deep font-serif text-sm text-ember">
        {mine ? t("bubble_me") : t("bubble_socrates")}
      </span>
      <div
        className={cn(
          "min-w-0 text-[14.5px] leading-7 wrap-anywhere text-ink",
          mine
            ? "font-serif max-w-[min(80%,56rem)] rounded-2xl border border-line bg-ember-wash px-4 py-2.5"
            : "font-comic-sans max-w-[56rem] flex-1 pt-0.5",
          caret && "caret",
        )}
      >
        {segments.map((segment) =>
          segment.kind === "text" ? (
            <p key={segment.at} className="whitespace-pre-wrap">
              {segment.text}
            </p>
          ) : (
            <Diagram key={segment.at} diagram={segment.diagram} />
          ),
        )}
      </div>
    </div>
  );
}
