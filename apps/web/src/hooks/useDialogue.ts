import { useCallback, useMemo, useRef, useState, useSyncExternalStore, useLayoutEffect } from "react";
import { useAgent } from "agents/react";
import { useI18n } from "@/i18n";
import { SentenceSplitter } from "@/lib/sentenceSplitter";
import { markIntent, speakStream, stopSpeech, type SpeechOutcome, type SpeechStream } from "@/lib/speech";
import { applyImmutable } from "@earendil-works/chord/delta";
import { BACKGROUND_CONTEXT } from "@earendil-works/chord/context";
import type { Message } from "@earendil-works/pi-ai";
import { companion } from "@/lib/companion";
import { WS_MAX_RETRIES, useOnUnmount } from "@/hooks/useSubscription";
import {
  ConversationTranscript,
  type ConversationView,
  type EntryId,
  type EntryRecord,
  type TranscriptItem,
  type TranscriptView,
} from "@earendil-works/pi-durable";
import {
  SOCRATES_WS_PROTOCOL,
  WS_PROTOCOL_MISMATCH_CLOSE,
  WS_PROTOCOL_MISMATCH_REASON,
  WsCallError,
  WsPendingCalls,
  type ConclusionKind,
  stripDiagramBlocksForSpeech,
  initialWsClientState,
  parseServerMessage,
  transitionWsClient,
  wsCloseReasonOf,
  type WsClientEvent,
  type WsClientState,
  type WsClientTransition,
  type WsOpsApplier,
} from "@socrates/contract";
import { conclusionOf } from "@socrates/contract";

export type DialoguePhase = "idle" | "thinking" | "streaming" | "speaking";
export type DialogueAgent = "chat" | "solo-chat";

export function dialogueName(agent: DialogueAgent, threadId: string, userId: string): string {
  return agent === "solo-chat" ? `${userId}:${threadId}` : `${threadId}:${userId}`;
}
export type DialogueError = { code: string } | null;

const CONCLUSION_RANK: Record<ConclusionKind, number> = { open: 0, proposed: 1, concluded: 2 };

export function laterConclusion(a: ConclusionKind, b: ConclusionKind): ConclusionKind {
  return CONCLUSION_RANK[a] >= CONCLUSION_RANK[b] ? a : b;
}
export type DialogueEmotion = {
  emotion: string;
  confidence: number;
  probabilities: Record<string, number>;
} | null;

export interface DialogueMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
}

export function textOf(message: Message | undefined): string {
  if (!message) return "";
  if (typeof message.content === "string") return message.content;
  return message.content
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("");
}

function lastAssistantText(view: ConversationView | null): string {
  if (!view) return "";
  for (const entry of [...view.entries].reverse()) {
    if (entry.kind !== "pi.assistant" || intermediateAssistant(entry)) continue;
    const text = textOf(entry.model?.[0]);
    return text;
  }
  return "";
}

export type WindowedEntry = Pick<EntryRecord, "id" | "kind" | "model">;

const ANSWER_STOP_REASONS = new Set(["stop", "length"]);

function canSend(value: unknown): value is { send: (data: string) => void } {
  return typeof value === "object" && value !== null && typeof Reflect.get(value, "send") === "function";
}

export function intermediateAssistant(entry: WindowedEntry): boolean {
  const message = entry.model?.[0];
  if (message?.role !== "assistant") return false;
  if (message.stopReason === undefined) return false;
  if (ANSWER_STOP_REASONS.has(message.stopReason)) return false;
  if (message.stopReason === "toolUse" && !message.content.some((part) => part.type === "toolCall")) {
    return false;
  }
  return true;
}

export function answered(entries: readonly WindowedEntry[]): boolean {
  return entries.some(
    (entry) => entry.kind === "pi.assistant" && !intermediateAssistant(entry) && textOf(entry.model?.[0]).trim() !== "",
  );
}

export function runFailureOf(view: ConversationView | null): unknown {
  const live = view?.docs["pi.live"];
  if (typeof live !== "object" || live === null || Array.isArray(live)) return undefined;
  return Reflect.get(live, "runFailure");
}

function latestEmotionOf(view: ConversationView | null): { id: EntryId; data: DialogueEmotion } | null {
  if (!view) return null;
  for (const entry of [...view.entries].reverse()) {
    if (entry.kind !== "app.emotion") continue;
    return { id: entry.id, data: readEmotion(entry.data) };
  }
  return null;
}

export function readEmotion(data: unknown): DialogueEmotion {
  if (typeof data !== "object" || data === null || Array.isArray(data)) return null;
  const emotion = Reflect.get(data, "emotion");
  const confidence = Reflect.get(data, "confidence");
  const probabilities = Reflect.get(data, "probabilities");
  if (typeof emotion !== "string" || typeof confidence !== "number") return null;
  if (typeof probabilities !== "object" || probabilities === null || Array.isArray(probabilities)) return null;
  const record: Record<string, number> = {};
  for (const [key, value] of Object.entries(probabilities)) {
    if (typeof value === "number") record[key] = value;
  }
  return { emotion, confidence, probabilities: record };
}

export interface DialogueOptions {
  agent?: DialogueAgent;
  openingPromptIndex?: number;
  autoSend?: string;
  autoSendOperationId?: string;
  onAutoSent?: (receipt?: { accepted: boolean }) => void;
  onSubmitReceipt?: () => void;
  onActivityFinished?: () => void;
  onDisconnect?: () => void;
}

const EXPRESSIONS: Record<string, "Happy" | "Angry" | "Confused"> = {
  happy: "Happy",
  angry: "Angry",
  confused: "Confused",
};

export function textOfContent(content: string | readonly unknown[]): string {
  if (typeof content === "string") return content;
  const parts: string[] = [];
  for (const part of content) {
    if (typeof part !== "object" || part === null) continue;
    const text = Reflect.get(part, "text");
    if (Reflect.get(part, "type") === "text" && typeof text === "string") {
      parts.push(text);
    }
  }
  return parts.join("");
}

export function liveTextOf(view: ConversationView | null): string {
  if (!view) return "";
  const live = view.docs["pi.live"];
  if (typeof live !== "object" || live === null || Array.isArray(live)) return "";
  const generation = Reflect.get(live, "generation");
  if (typeof generation !== "object" || generation === null || Array.isArray(generation)) return "";
  const message = Reflect.get(generation, "message");
  if (typeof message !== "object" || message === null || Array.isArray(message)) return "";
  const content = Reflect.get(message, "content");
  if (typeof content === "string" || Array.isArray(content)) return textOfContent(content);
  return "";
}

export function useDialogue(threadId: string, userId: string, options?: DialogueOptions) {
  const { locale } = useI18n();
  const [view, setView] = useState<ConversationView | null>(null);
  const [phase, setPhase] = useState<DialoguePhase>("idle");
  const [error, setError] = useState<DialogueError>(null);
  const [ttsFailed, setTtsFailed] = useState(false);
  const [ttsSkipped, setTtsSkipped] = useState(false);
  const [knownConclusion, setKnownConclusion] = useState<ConclusionKind>("open");
  const concludeRef = useRef(false);
  const viewRef = useRef<ConversationView | null>(null);
  const socketRef = useRef<{ send: (data: string) => void; readyState: number; OPEN: number } | null>(null);
  const pendingRef = useRef<string | null>(null);
  const pendingAutoSend = useRef<string | null>(null);
  const [pendingView, setPendingView] = useState(false);
  const [baseline, setBaseline] = useState<number | null>(null);
  const failedInputRef = useRef<string | null>(null);
  const speechToken = useRef(0);
  const streamRef = useRef<{ token: number; splitter: SentenceSplitter; stream: SpeechStream } | null>(null);
  const phaseRef = useRef<DialoguePhase>("idle");
  const sentOnceRef = useRef(false);
  const playedEmotionRef = useRef<EntryId | null>(null);
  const [sentAutoSend, setSentAutoSend] = useState<string | null>(null);
  if (sentAutoSend !== null && !options?.autoSend) setSentAutoSend(null);
  const [pendingCalls] = useState(() => new WsPendingCalls());
  const fsmRef = useRef<WsClientState>(initialWsClientState);
  const applyOps: WsOpsApplier = useCallback((base, ops) => applyImmutable(base, [...ops]), []);
  const dispatch = useCallback(
    (event: WsClientEvent, send: (frame: string) => boolean): WsClientTransition => {
      const next = transitionWsClient(fsmRef.current, event, applyOps);
      fsmRef.current = next.state;
      for (const command of next.commands) {
        void pendingCalls.call("watch", command.from === undefined ? {} : { from: command.from }, send).catch(() => {});
      }
      return next;
    },
    [applyOps, pendingCalls],
  );
  const transmit = useCallback((frame: string): boolean => {
    const target = socketRef.current;
    if (target === null || target.readyState !== target.OPEN) return false;
    target.send(frame);
    return true;
  }, []);
  const loader = useCallback(
    (query: { minEntryId?: EntryId; maxEntryId?: EntryId; order?: "ascending" | "descending" }, limit: number) =>
      pendingCalls.call("entries", { query, limit }, transmit),
    [pendingCalls, transmit],
  );
  const transcriptRef = useRef<ConversationTranscript | null>(null);
  const [transcriptView, setTranscriptView] = useState<TranscriptView | null>(null);
  useLayoutEffect(() => {
    transcriptRef.current = new ConversationTranscript(loader);
    return () => {
      transcriptRef.current = null;
    };
  }, [loader]);

  useOnUnmount(() => {
    speechToken.current += 1;
    streamRef.current = null;
    stopSpeech("dialogue");
    pendingRef.current = null;
    setBaseline(null);
  });

  function syncEmotion() {
    const latest = latestEmotionOf(viewRef.current);
    if (!latest?.data || latest.id === playedEmotionRef.current) return;
    if (!sentOnceRef.current) {
      playedEmotionRef.current = latest.id;
      return;
    }
    if (phaseRef.current === "thinking" || phaseRef.current === "streaming") return;
    playedEmotionRef.current = latest.id;
    const name = EXPRESSIONS[latest.data.emotion];
    if (name) companion.playExpression(name);
  }

  function adopt(next: ConversationView) {
    viewRef.current = next;
    setView(next);
    const transcript = transcriptRef.current;
    if (transcript) setTranscriptView(transcript.merge(next));
    syncEmotion();
  }

  function trackSpeech(promise: Promise<SpeechOutcome>, token: number) {
    promise
      .then((outcome) => {
        if (token === speechToken.current && outcome === "skipped") setTtsSkipped(true);
      })
      .catch(() => {
        if (token === speechToken.current) setTtsFailed(true);
      })
      .finally(() => {
        if (token === speechToken.current) {
          phaseRef.current = "idle";
          setPhase("idle");
          syncEmotion();
          tryAutoSend();
        }
      });
  }

  function speakAnswer(text: string, userInitiated = false) {
    const spoken = stripDiagramBlocksForSpeech(text);
    if (!spoken) {
      phaseRef.current = "idle";
      setPhase("idle");
      return;
    }
    streamRef.current = null;
    if (userInitiated) markIntent("dialogue");
    speechToken.current += 1;
    const token = speechToken.current;
    phaseRef.current = "speaking";
    setPhase("speaking");
    setTtsFailed(false);
    setTtsSkipped(false);
    const splitter = new SentenceSplitter();
    const stream = speakStream("dialogue");
    for (const sentence of splitter.push(spoken)) stream.push(sentence);
    for (const sentence of splitter.flush()) stream.push(sentence);
    trackSpeech(stream.finish(), token);
  }

  function feedStream() {
    if (!pendingRef.current) return;
    const live = liveTextOf(viewRef.current);
    if (!live) return;
    const spoken = stripDiagramBlocksForSpeech(live);
    if (!spoken) return;
    if (!streamRef.current) {
      speechToken.current += 1;
      streamRef.current = {
        token: speechToken.current,
        splitter: new SentenceSplitter(),
        stream: speakStream("dialogue"),
      };
    }
    const entry = streamRef.current;
    for (const sentence of entry.splitter.push(spoken)) entry.stream.push(sentence);
  }

  function completePending(finalText?: string) {
    pendingRef.current = null;
    setPendingView(false);
    setBaseline(null);
    failedInputRef.current = null;
    const entry = streamRef.current;
    streamRef.current = null;
    if (entry && entry.token === speechToken.current) {
      const spoken = stripDiagramBlocksForSpeech(finalText ?? lastAssistantText(viewRef.current));
      for (const sentence of entry.splitter.flush(spoken)) {
        entry.stream.push(sentence);
      }
      phaseRef.current = "speaking";
      setPhase("speaking");
      setTtsFailed(false);
      setTtsSkipped(false);
      trackSpeech(entry.stream.finish(), entry.token);
      return;
    }
    const text = finalText ?? lastAssistantText(viewRef.current);
    if (text) {
      speakAnswer(text);
    } else {
      phaseRef.current = "idle";
      setPhase("idle");
      syncEmotion();
    }
  }

  function failPending(code: string) {
    streamRef.current = null;
    stopSpeech("dialogue");
    pendingRef.current = null;
    setPendingView(false);
    setBaseline(null);
    phaseRef.current = "idle";
    setPhase("idle");
    if (code === "ActivityFinished") options?.onActivityFinished?.();
    if (code === "DialogueConcluded") {
      setKnownConclusion("concluded");
      syncEmotion();
      return;
    }
    setError({ code });
    syncEmotion();
  }

  function arbitrate(entries: readonly WindowedEntry[], full: boolean, windowBefore?: number) {
    if (pendingRef.current === null) return;
    if (baseline !== null && !entries.some((entry) => entry.id === baseline)) {
      const ours = entries.find((entry) => entry.kind === "pi.user" && entry.id > baseline);
      if (ours) {
        setBaseline(ours.id);
        if (answered(entries.slice(entries.indexOf(ours) + 1))) completePending();
        return;
      }
      if (full) {
        if (windowBefore !== undefined && windowBefore > baseline) {
          if (answered(entries)) completePending();
          return;
        }
        if (runFailureOf(viewRef.current)) failPending("llm_unavailable");
      }
      return;
    }
    const index = baseline === null ? -1 : entries.findIndex((entry) => entry.id === baseline);
    const tail = index === -1 ? entries : entries.slice(index + 1);
    if (answered(tail)) {
      completePending();
    } else if (full) {
      if (tail.some((entry) => entry.kind === "pi.assistant" && !intermediateAssistant(entry))) {
        completePending();
      } else {
        if (runFailureOf(viewRef.current)) failPending("llm_unavailable");
      }
    }
  }

  function onFrame(raw: unknown) {
    if (typeof raw !== "string") return;
    const frame = parseServerMessage(raw);
    if (frame === null) return;
    if (frame.type === "response") {
      pendingCalls.settle(frame);
      return;
    }
    switch (frame.event) {
      case "hello": {
        setKnownConclusion(frame.conclusion);
        dispatch({ type: "hello", protocol: frame.protocol, tools: frame.tools }, transmit);
        return;
      }
      case "view": {
        const next = dispatch({ type: "view", seq: frame.seq, cursor: frame.cursor, view: frame.view }, transmit);
        if (next.state.kind !== "synced") return;
        adopt(next.state.view);
        arbitrate(next.state.view.entries, true, next.state.view.before);
        tryAutoSend();
        return;
      }
      case "ops": {
        const next = dispatch(
          { type: "ops", from: frame.from, to: frame.to, cursor: frame.cursor, ops: frame.ops },
          transmit,
        );
        if (next.state.kind !== "synced") return;
        const nextView = next.state.view;
        adopt(nextView);
        feedStream();
        arbitrate(nextView.entries, false);
        if (frame.ops.length > 0 && pendingRef.current && liveTextOf(nextView)) {
          phaseRef.current = "streaming";
          setPhase((current) => (current === "thinking" ? "streaming" : current));
        }
        tryAutoSend();
        return;
      }
      case "run_failed": {
        if (pendingRef.current !== null) failPending("llm_unavailable");
        return;
      }
      case "settled": {
        if (frame.operationId !== pendingRef.current) return;
        if (frame.outcome.status === "done") {
          completePending(frame.outcome.text.trim() || undefined);
        } else if (frame.outcome.status === "unanswered") {
          failPending("llm_unavailable");
        } else {
          streamRef.current = null;
          stopSpeech("dialogue");
          pendingRef.current = null;
          setPendingView(false);
          setBaseline(null);
          phaseRef.current = "idle";
          setPhase("idle");
          syncEmotion();
        }
        return;
      }
    }
  }

  const agent = options?.agent ?? "chat";
  const socket = useAgent({
    agent,
    name: dialogueName(agent, threadId, userId),
    query: { lang: locale },
    protocols: SOCRATES_WS_PROTOCOL,
    maxRetries: WS_MAX_RETRIES,
    onOpen: (event) => {
      const target = event.target;
      dispatch({ type: "opened", resume: viewRef.current !== null }, (frame) => {
        if (!canSend(target)) return false;
        target.send(frame);
        return true;
      });
      queueMicrotask(() => tryAutoSend());
    },
    onMessage: (event) => onFrame(event.data),
    onConnectionError: () => {
      speechToken.current += 1;
      streamRef.current = null;
      stopSpeech("dialogue");
    },
    onClose: (event) => {
      if (event.code === WS_PROTOCOL_MISMATCH_CLOSE) setError({ code: WS_PROTOCOL_MISMATCH_REASON });
      concludeRef.current = false;
      dispatch({ type: "closed", reason: wsCloseReasonOf(event.code) }, transmit);
      if (pendingAutoSend.current !== null && pendingRef.current !== null) {
        pendingAutoSend.current = null;
        pendingRef.current = null;
        viewRef.current = null;
        setPendingView(false);
        setBaseline(null);
        setSentAutoSend(null);
        phaseRef.current = "idle";
        setPhase("idle");
      }
      pendingCalls.failAll("socket closed");
      options?.onDisconnect?.();
    },
  });
  useLayoutEffect(() => {
    socketRef.current = socket;
    return () => {
      socketRef.current = null;
    };
  }, [socket]);

  const subscribe = (notify: () => void) => {
    socket.addEventListener("open", notify);
    socket.addEventListener("close", notify);
    return () => {
      socket.removeEventListener("open", notify);
      socket.removeEventListener("close", notify);
    };
  };

  const socketReady = useSyncExternalStore(
    subscribe,
    () => socket.readyState === socket.OPEN,
    () => false,
  );

  function send(text: string, operationId?: string) {
    const trimmed = text.trim();
    if (!trimmed || pendingRef.current || !viewRef.current) return false;
    if (socket.readyState !== WebSocket.OPEN) return false;
    markIntent("dialogue");
    speechToken.current += 1;
    streamRef.current = null;
    stopSpeech("dialogue");
    const opId = operationId ?? crypto.randomUUID();
    pendingRef.current = opId;
    pendingAutoSend.current = operationId ?? null;
    sentOnceRef.current = true;
    setPendingView(true);
    setBaseline(viewRef.current.entries.at(-1)?.id ?? null);
    failedInputRef.current = trimmed;
    setError(null);
    setTtsFailed(false);
    setTtsSkipped(false);
    phaseRef.current = "thinking";
    setPhase("thinking");
    const hasEntries = (transcriptView?.items ?? []).some((item) => item.kind === "entry");
    const params = {
      input: trimmed,
      operationId: opId,
      ...(hasEntries || options?.openingPromptIndex === undefined
        ? {}
        : { openingPromptIndex: options.openingPromptIndex }),
    };
    pendingCalls
      .call("submit", params, transmit)
      .then(() => {
        if (pendingAutoSend.current === opId) {
          pendingAutoSend.current = null;
          options?.onAutoSent?.({ accepted: true });
        }
        options?.onSubmitReceipt?.();
      })
      .catch((error: unknown) => {
        if (socket.readyState !== WebSocket.OPEN || pendingRef.current !== opId) return;
        if (pendingAutoSend.current === opId) {
          pendingAutoSend.current = null;
          setSentAutoSend(null);
        }
        failPending(error instanceof WsCallError ? error.code : "llm_unavailable");
      });
    return true;
  }

  function conclude(): boolean {
    const socket = socketRef.current;
    if (!socket || socket.readyState !== socket.OPEN || concludeRef.current) return false;
    concludeRef.current = true;
    setError(null);
    pendingCalls
      .call("conclude", {}, transmit)
      .then(() => {
        concludeRef.current = false;
        setKnownConclusion("concluded");
      })
      .catch((error: unknown) => {
        concludeRef.current = false;
        if (socket.readyState !== WebSocket.OPEN) return;
        const code = error instanceof WsCallError ? error.code : "llm_unavailable";
        if (code === "DialogueConcluded") setKnownConclusion("concluded");
        else setError({ code });
      });
    return true;
  }

  function tryAutoSend() {
    const autoSend = options?.autoSend;
    if (!autoSend || sentAutoSend === autoSend) return;
    if (phaseRef.current === "speaking") return;
    if (send(autoSend.slice(0, 2000), options.autoSendOperationId)) {
      setSentAutoSend(autoSend);
      if (!options.autoSendOperationId) options.onAutoSent?.({ accepted: true });
    }
  }

  function retryLast() {
    if (pendingRef.current) return;
    const text = failedInputRef.current;
    if (!text) return;
    send(text, pendingAutoSend.current ?? undefined);
  }

  function replay() {
    if (pendingRef.current) return;
    const last = lastAssistantText(viewRef.current);
    if (!last) return;
    speakAnswer(last, true);
  }

  function interrupt() {
    if (pendingAutoSend.current !== null) {
      pendingAutoSend.current = null;
      options?.onAutoSent?.({ accepted: true });
    }
    if (pendingRef.current) {
      void pendingCalls.call("abort", {}, transmit).catch(() => {});
      pendingRef.current = null;
      setPendingView(false);
      setBaseline(null);
    }
    speechToken.current += 1;
    streamRef.current = null;
    stopSpeech("dialogue");
    phaseRef.current = "idle";
    setPhase("idle");
    syncEmotion();
  }

  async function loadEarlier() {
    if (socket.readyState !== WebSocket.OPEN) return;
    const transcript = transcriptRef.current;
    if (!transcript) return;
    try {
      setTranscriptView(await transcript.loadEarlier(BACKGROUND_CONTEXT));
    } catch {}
  }

  async function fillGap(gap: Extract<TranscriptItem, { kind: "gap" }>) {
    const transcript = transcriptRef.current;
    if (!transcript) return;
    try {
      setTranscriptView(await transcript.fillGap(gap, BACKGROUND_CONTEXT));
    } catch {}
  }

  const messages = useMemo(() => {
    const out: DialogueMessage[] = [];
    for (const item of transcriptView?.items ?? []) {
      if (item.kind !== "entry") continue;
      const entry: WindowedEntry = item.entry;
      if (entry.kind !== "pi.user" && entry.kind !== "pi.assistant") continue;
      out.push({
        id: `e${entry.id}`,
        role: entry.kind === "pi.user" ? "user" : "assistant",
        text: textOf(entry.model?.[0]),
      });
    }
    return out;
  }, [transcriptView]);

  const draft = useMemo(() => {
    if (!view || phase === "speaking" || phase === "idle") return liveTextOf(view) || "";
    const live = liveTextOf(view);
    if (live) return live;
    const tail = view.entries.at(-1);
    if (
      tail &&
      tail.kind === "pi.assistant" &&
      !intermediateAssistant(tail) &&
      tail.id > (baseline ?? Number.MAX_SAFE_INTEGER)
    ) {
      return textOf(tail.model?.[0]);
    }
    return "";
  }, [view, phase, baseline]);

  const emotion = useMemo(() => {
    for (const item of [...(transcriptView?.items ?? [])].reverse()) {
      if (item.kind !== "entry") continue;
      const entry = item.entry;
      if (entry.kind !== "app.emotion") continue;
      return readEmotion(entry.data);
    }
    return null;
  }, [transcriptView]);

  const gaps = useMemo(
    () =>
      (transcriptView?.items ?? []).filter(
        (item): item is Extract<TranscriptItem, { kind: "gap" }> => item.kind === "gap",
      ),
    [transcriptView],
  );

  const conclusion = useMemo(
    () => laterConclusion(knownConclusion, conclusionOf(view?.entries ?? []).kind),
    [knownConclusion, view],
  );

  return {
    messages,
    items: transcriptView?.items ?? [],
    draft,
    phase,
    error,
    emotion,
    ttsFailed,
    ttsSkipped,
    pending: pendingView,
    viewReady: view !== null,
    canLoadEarlier: transcriptView?.items[0]?.kind === "earlier",
    gaps,
    fillGap,
    loadEarlier,
    send,
    retryLast,
    replay,
    interrupt,
    conclusion,
    conclude,
    ready: socketReady,
  };
}
