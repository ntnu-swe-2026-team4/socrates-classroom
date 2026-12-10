import { useMemo, useRef, useState } from "react";
import { useAgent } from "agents/react";
import { useI18n } from "@/i18n";
import { applyImmutable } from "@earendil-works/chord/delta";
import type { ConversationView } from "@earendil-works/pi-durable";
import {
  SOCRATES_WS_PROTOCOL,
  WS_PROTOCOL_MISMATCH_CLOSE,
  WS_PROTOCOL_MISMATCH_REASON,
  WsCallError,
  WsPendingCalls,
  initialWsClientState,
  parseServerMessage,
  transitionWsClient,
  wsCloseReasonOf,
  wsCursorOf,
  type WsClientEvent,
  type WsClientState,
  type WsClientTransition,
  type WsOpsApplier,
} from "@socrates/contract";
import { WS_MAX_RETRIES } from "@/hooks/useSubscription";
import {
  answered,
  dialogueName,
  intermediateAssistant,
  liveTextOf,
  textOf,
  type DialogueAgent,
  type DialogueMessage,
} from "@/hooks/useDialogue";

export type BtwPhase = "idle" | "thinking" | "streaming";

function canSend(value: unknown): value is { send: (data: string) => void } {
  return typeof value === "object" && value !== null && typeof Reflect.get(value, "send") === "function";
}

interface StoredSession {
  session: string;
  forkHead: number;
}

function readStored(key: string): StoredSession | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return null;
    const session = Reflect.get(parsed, "session");
    const forkHead = Reflect.get(parsed, "forkHead");
    return typeof session === "string" && typeof forkHead === "number" ? { session, forkHead } : null;
  } catch {
    return null;
  }
}

function writeStored(key: string, value: StoredSession | null): void {
  try {
    if (value) sessionStorage.setItem(key, JSON.stringify(value));
    else sessionStorage.removeItem(key);
  } catch {
    /* storage unavailable: the side session simply restarts on the next open */
  }
}

export function useBtw(
  threadId: string,
  userId: string,
  enabled: boolean,
  agent: DialogueAgent = "chat",
  onMuted?: (expiresAt: string) => void,
) {
  const { locale } = useI18n();
  const name = dialogueName(agent, threadId, userId);
  const key = agent === "solo-chat" ? `btw:solo-chat:${name}` : `btw:${name}`;
  const [view, setView] = useState<ConversationView | null>(null);
  const [phase, setPhase] = useState<BtwPhase>("idle");
  const [error, setError] = useState<{ code: string } | null>(null);
  const [bound, setBound] = useState(false);
  const [forkHead, setForkHead] = useState<number | null>(() => readStored(key)?.forkHead ?? null);
  const viewRef = useRef<ConversationView | null>(null);
  const sessionRef = useRef<string | null>(readStored(key)?.session ?? null);
  const forkHeadRef = useRef<number | null>(forkHead);
  const [pendingCalls] = useState(() => new WsPendingCalls());
  const fsmRef = useRef<WsClientState>(initialWsClientState);
  const applyOps: WsOpsApplier = (base, ops) => applyImmutable(base, [...ops]);
  function dispatch(event: WsClientEvent, runCommands: boolean): WsClientTransition {
    const next = transitionWsClient(fsmRef.current, event, applyOps);
    fsmRef.current = next.state;
    if (runCommands) {
      for (const command of next.commands) {
        void pendingCalls
          .call("watch", command.from === undefined ? {} : { from: command.from }, transmit)
          .catch(() => {});
      }
    }
    return next;
  }
  const bindingRef = useRef(false);
  const freshRef = useRef(false);
  const pendingRef = useRef<string | null>(null);
  const baselineRef = useRef<number | null>(null);
  const failedInputRef = useRef<string | null>(null);
  const queuedRef = useRef<string | null>(null);

  function bind(fresh: boolean, target?: unknown) {
    const existing = sessionRef.current;
    freshRef.current = fresh || existing === null;
    bindingRef.current = true;
    setBound(false);
    void pendingCalls
      .call("btw", existing === null ? {} : { session: existing }, (frame) => {
        // The open event's target is the only sender that exists before the first
        // layout effect; later rebinding (UnknownSession fallback) rides the live socket.
        const destination = target ?? socket;
        if (!canSend(destination)) return false;
        destination.send(frame);
        return true;
      })
      .then((value) => {
        sessionRef.current = value.session;
        fsmRef.current = transitionWsClient(fsmRef.current, { type: "bound", session: value.session }, applyOps).state;
        bindingRef.current = false;
        freshRef.current = false;
        writeStored(key, { session: value.session, forkHead: forkHeadRef.current ?? 0 });
        setError(null);
        setBound(true);
        const queued = queuedRef.current;
        queuedRef.current = null;
        if (queued) submit(queued);
      })
      .catch((error: unknown) => {
        bindingRef.current = false;
        if (!(error instanceof WsCallError)) return;
        if (error.code === "UnknownSession") {
          sessionRef.current = null;
          writeStored(key, null);
          bind(false);
          return;
        }
        if (error.code === "ClassroomMuted") onMuted?.(error.message);
        setError({ code: error.code });
      });
  }

  function transmit(frame: string): boolean {
    if (socket.readyState !== WebSocket.OPEN) return false;
    socket.send(frame);
    return true;
  }

  function finishPending(failure?: string) {
    pendingRef.current = null;
    baselineRef.current = null;
    setPhase("idle");
    if (failure) {
      setError({ code: failure });
    } else {
      failedInputRef.current = null;
    }
  }

  function arbitrate(next: ConversationView) {
    if (pendingRef.current === null) return;
    const baseline = baselineRef.current ?? -1;
    if (answered(next.entries.filter((entry) => entry.id > baseline))) {
      finishPending();
      return;
    }
    const live = next.docs["pi.live"];
    if (typeof live === "object" && live !== null && !Array.isArray(live) && Reflect.get(live, "runFailure")) {
      finishPending("llm_unavailable");
    }
  }

  function adopt(next: ConversationView) {
    viewRef.current = next;
    setView(next);
    arbitrate(next);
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
        dispatch({ type: "hello", protocol: frame.protocol, tools: frame.tools }, false);
        return;
      }
      case "view": {
        if (freshRef.current && bindingRef.current) {
          const head = wsCursorOf(frame.view);
          forkHeadRef.current = head;
          setForkHead(head);
        }
        const next = dispatch({ type: "view", seq: frame.seq, cursor: frame.cursor, view: frame.view }, true);
        if (next.state.kind === "synced") adopt(next.state.view);
        return;
      }
      case "ops": {
        const next = dispatch(
          { type: "ops", from: frame.from, to: frame.to, cursor: frame.cursor, ops: frame.ops },
          true,
        );
        if (next.state.kind !== "synced") return;
        adopt(next.state.view);
        if (pendingRef.current && liveTextOf(next.state.view)) {
          setPhase((current) => (current === "thinking" ? "streaming" : current));
        }
        return;
      }
      case "run_failed": {
        if (pendingRef.current !== null) finishPending("llm_unavailable");
        return;
      }
      case "settled": {
        if (frame.operationId !== pendingRef.current) return;
        if (frame.outcome.status === "unanswered") {
          finishPending("llm_unavailable");
        } else {
          finishPending();
        }
        return;
      }
    }
  }

  const socket = useAgent({
    agent,
    name,
    query: { lang: locale },
    protocols: SOCRATES_WS_PROTOCOL,
    enabled,
    maxRetries: WS_MAX_RETRIES,
    onOpen: (event) => {
      // A rebind rides the btw call, whose response follows a fresh full view: never resume the old
      // session's window, so the FSM restarts from connecting and the commands stay unexercised.
      dispatch({ type: "opened", resume: false }, false);
      bind(false, event.target);
    },
    onMessage: (event) => onFrame(event.data),
    onClose: (event) => {
      if (event.code === WS_PROTOCOL_MISMATCH_CLOSE) setError({ code: WS_PROTOCOL_MISMATCH_REASON });
      dispatch({ type: "closed", reason: wsCloseReasonOf(event.code) }, false);
      setBound(false);
      if (pendingRef.current) finishPending("llm_unavailable");
    },
  });

  function submit(text: string) {
    const trimmed = text.trim().slice(0, 2000);
    if (!trimmed || pendingRef.current || !viewRef.current) return false;
    if (socket.readyState !== WebSocket.OPEN || sessionRef.current === null || bindingRef.current) {
      return false;
    }
    const opId = crypto.randomUUID();
    pendingRef.current = opId;
    baselineRef.current = viewRef.current.entries.at(-1)?.id ?? null;
    failedInputRef.current = trimmed;
    setError(null);
    setPhase("thinking");
    void pendingCalls.call("submit", { input: trimmed, operationId: opId }, transmit).catch((error: unknown) => {
      if (socket.readyState !== WebSocket.OPEN || pendingRef.current !== opId) return;
      if (error instanceof WsCallError && error.code === "ClassroomMuted") onMuted?.(error.message);
      finishPending(error instanceof WsCallError ? error.code : "llm_unavailable");
    });
    return true;
  }

  function ask(text: string) {
    if (submit(text)) return true;
    if (pendingRef.current || !text.trim()) return false;
    queuedRef.current = text;
    return true;
  }

  function retryLast() {
    const text = failedInputRef.current;
    if (text) submit(text);
  }

  function interrupt() {
    if (!pendingRef.current) return;
    void pendingCalls.call("abort", {}, transmit).catch(() => {});
    finishPending();
  }

  function newTopic() {
    if (pendingRef.current || socket.readyState !== WebSocket.OPEN) return;
    setError(null);
    bind(true);
  }

  const messages = useMemo(() => {
    const out: DialogueMessage[] = [];
    if (!view || forkHead === null) return out;
    for (const entry of view.entries) {
      if (entry.id <= forkHead) continue;
      if (entry.kind !== "pi.user" && entry.kind !== "pi.assistant") continue;
      if (entry.kind === "pi.assistant" && intermediateAssistant(entry)) continue;
      const text = textOf(entry.model?.[0]);
      if (!text) continue;
      out.push({ id: `e${entry.id}`, role: entry.kind === "pi.user" ? "user" : "assistant", text });
    }
    return out;
  }, [view, forkHead]);

  const draft = phase === "idle" ? "" : liveTextOf(view);

  return { messages, draft, phase, error, ready: bound, ask, retryLast, interrupt, newTopic };
}
