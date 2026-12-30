import { francAll } from "franc-min";
import type {
  Api,
  AssistantMessage,
  AssistantMessageEvent,
  AssistantMessageEventStream,
  Message,
  Model,
  SimpleStreamOptions,
  ToolCall,
  TranscriptContext,
  Usage,
} from "@earendil-works/pi-ai";
import type { Models } from "@earendil-works/pi-ai/models";
import { createAssistantMessageEventStream } from "@earendil-works/pi-ai/utils/event-stream";
import type { Lang } from "@socrates/contract";
import { SIMPLIFIED_HANZI } from "./language-guard-chars";

export const MIN_UNITS = 4;
const MIN_DECIDE_UNITS = 16;
const MIN_LATIN_DETECT_CHARS = 24;
const MIN_TAIL_FOREIGN_UNITS = 2;
const DETECTION_MARGIN = 0.2;
const SIMPLIFIED = new Set(SIMPLIFIED_HANZI);

export interface GuardSettings {
  readonly windowUnits: number;
  readonly maxForeignShare: number;
  readonly maxRetries: number;
}

export const DEFAULT_GUARD_SETTINGS: GuardSettings = { windowUnits: 40, maxForeignShare: 0.3, maxRetries: 2 };

export function parseGuardSettings(source: object): GuardSettings | null {
  const read = (name: string): unknown => Reflect.get(source, name);
  const settings = {
    windowUnits: numberSetting(read("LANGUAGE_GUARD_WINDOW_UNITS"), DEFAULT_GUARD_SETTINGS.windowUnits),
    maxForeignShare: numberSetting(read("LANGUAGE_GUARD_MAX_FOREIGN_SHARE"), DEFAULT_GUARD_SETTINGS.maxForeignShare),
    maxRetries: numberSetting(read("LANGUAGE_GUARD_MAX_RETRIES"), DEFAULT_GUARD_SETTINGS.maxRetries),
  };
  if (!Number.isInteger(settings.windowUnits) || settings.windowUnits < 10 || settings.windowUnits > 400) return null;
  if (!(settings.maxForeignShare > 0 && settings.maxForeignShare < 1)) return null;
  if (!Number.isInteger(settings.maxRetries) || settings.maxRetries < 0 || settings.maxRetries > 5) return null;
  return settings;
}

function numberSetting(raw: unknown, fallback: number): number {
  if (typeof raw !== "string" || raw.trim() === "") return fallback;
  const value = Number(raw);
  return Number.isFinite(value) ? value : fallback;
}

export interface Share {
  readonly judged: number;
  readonly foreign: number;
}

export const shareRatio = (share: Share): number => (share.judged === 0 ? 0 : share.foreign / share.judged);

export const shareExceeds = (share: Share, maxForeignShare: number): boolean =>
  share.judged >= MIN_UNITS && shareRatio(share) > maxForeignShare;

const isCjk = (char: string): boolean => {
  const code = char.codePointAt(0) ?? 0;
  return (
    (code >= 0x3400 && code <= 0x4dbf) ||
    (code >= 0x4e00 && code <= 0x9fff) ||
    (code >= 0xf900 && code <= 0xfaff) ||
    (code >= 0x20000 && code <= 0x2ffff)
  );
};

const isKana = (char: string): boolean => {
  const code = char.codePointAt(0) ?? 0;
  return (code >= 0x3040 && code <= 0x30ff) || (code >= 0xff66 && code <= 0xff9f);
};

const isHangul = (char: string): boolean => {
  const code = char.codePointAt(0) ?? 0;
  return (
    (code >= 0xac00 && code <= 0xd7af) ||
    (code >= 0x1100 && code <= 0x11ff) ||
    (code >= 0x3130 && code <= 0x318f) ||
    (code >= 0xa960 && code <= 0xa97f) ||
    (code >= 0xd7b0 && code <= 0xd7ff)
  );
};

const isThai = (char: string): boolean => {
  const code = char.codePointAt(0) ?? 0;
  return code >= 0x0e00 && code <= 0x0e7f;
};

const isLatin = (char: string): boolean => {
  const code = char.codePointAt(0) ?? 0;
  return (
    (code >= 0x41 && code <= 0x5a) ||
    (code >= 0x61 && code <= 0x7a) ||
    (code >= 0xc0 && code <= 0x24f) ||
    (code >= 0x1e00 && code <= 0x1eff)
  );
};

const isAlphabetic = (char: string): boolean => /\p{L}/u.test(char);
const isAlphanumeric = (char: string): boolean => /\p{L}|\p{N}/u.test(char);

const QUOTE_PAIRS: Record<string, string> = {
  "「": "」",
  "『": "』",
  "“": "”",
  "‘": "’",
  "«": "»",
  "‹": "›",
  '"': '"',
};

const isWordChar = (char: string | undefined): boolean => char !== undefined && isAlphanumeric(char);

const findQuoteEnd = (text: string, start: number, open: string, close: string): number => {
  if (open === close) {
    const end = text.indexOf(close, start + open.length);
    return end === -1 ? text.length : end + close.length;
  }
  let depth = 1;
  let at = start + open.length;
  while (at < text.length) {
    if (text.startsWith(open, at)) {
      depth += 1;
      at += open.length;
      continue;
    }
    if (text.startsWith(close, at)) {
      depth -= 1;
      if (depth === 0) return at + close.length;
      at += close.length;
      continue;
    }
    at += 1;
  }
  return text.length;
};

const findSingleQuoteEnd = (text: string, start: number): number => {
  let at = start + 1;
  while (at < text.length) {
    if (text[at] === "'") {
      if (isWordChar(text[at - 1]) && isWordChar(text[at + 1])) {
        at += 1;
        continue;
      }
      return at + 1;
    }
    at += 1;
  }
  return text.length;
};

const canOpenQuote = (text: string, at: number, char: string): boolean => {
  const next = text[at + 1];
  if (next === undefined || /\s/u.test(next)) return false;
  if (char === '"' || char === "'") return !isWordChar(text[at - 1]);
  return true;
};

const IGNORED = "\u0000";

const maskIgnored = (text: string): string => {
  const out = text.split("");
  const blank = (from: number, to: number): void => {
    for (let at = from; at < to; at += 1) out[at] = IGNORED;
  };
  let at = 0;
  while (at < text.length) {
    const char = text.charAt(at);
    if (char === "`") {
      let run = 1;
      while (text[at + run] === "`") run += 1;
      const delimiter = "`".repeat(run);
      const close = text.indexOf(delimiter, at + run);
      const end = close === -1 ? text.length : close + run;
      blank(at, end);
      at = end;
      continue;
    }
    if (char === "'" && canOpenQuote(text, at, char)) {
      const end = findSingleQuoteEnd(text, at);
      blank(at, end);
      at = end;
      continue;
    }
    const closer = QUOTE_PAIRS[char];
    if (closer !== undefined && canOpenQuote(text, at, char)) {
      const end = findQuoteEnd(text, at, char, closer);
      blank(at, end);
      at = end;
      continue;
    }
    at += 1;
  }
  return out.join("");
};

export function foreignShare(target: Lang, text: string): Share {
  return shareOf(target, maskIgnored(text));
}

const shareOf = (target: Lang, text: string): Share => {
  let judged = 0;
  let foreign = 0;
  const latin: string[] = [];
  let latinWords = 0;
  let word: boolean | null = null;
  for (const char of text) {
    if (isKana(char)) {
      word = null;
      judged += 1;
      if (target !== "ja") foreign += 1;
      continue;
    }
    if (isHangul(char)) {
      word = null;
      judged += 1;
      if (target !== "ko") foreign += 1;
      continue;
    }
    if (isThai(char)) {
      word = null;
      judged += 1;
      if (target !== "th") foreign += 1;
      continue;
    }
    if (isCjk(char)) {
      word = null;
      judged += 1;
      if (target === "zh") {
        if (SIMPLIFIED.has(char)) foreign += 1;
      } else if (target !== "ja") {
        foreign += 1;
      }
      continue;
    }
    if (isAlphabetic(char) || (word !== null && (char === "'" || char === "’" || char === "-"))) {
      if (word === null) {
        const latinWord = isLatin(char);
        word = latinWord;
        judged += 1;
        if (latinWord) {
          latinWords += 1;
          latin.push(" ");
          if (target === "zh" || target === "ja" || target === "ko" || target === "th") foreign += 1;
        } else {
          foreign += 1;
        }
      }
      if (word) latin.push(char);
      continue;
    }
    word = null;
  }
  const LATIN_TARGETS: Partial<Record<Lang, string>> = {
    en: "eng",
    es: "spa",
    de: "deu",
    fr: "fra",
    pt: "por",
  };
  const expectedIso = LATIN_TARGETS[target];
  const latinText = latin.join("").trim();
  if (expectedIso !== undefined && latinWords >= MIN_UNITS && latinText.length >= MIN_LATIN_DETECT_CHARS) {
    const allowed = ["eng", "spa", "deu", "fra", "por"];
    const scores = francAll(latinText, { only: allowed });
    const top = scores[0];
    const expectedScore = scores.find(([code]) => code === expectedIso)?.[1] ?? 0;
    const decided = top !== undefined && top[0] !== expectedIso && top[1] - expectedScore >= DETECTION_MARGIN;
    if (decided) {
      foreign += latinWords;
    }
  }
  return { judged, foreign };
};

export interface Rejected {
  readonly share: Share;
}

export interface Pushed {
  readonly passed: string;
  readonly rejected: Rejected | null;
}

const PASSED_NOTHING: Pushed = { passed: "", rejected: null };

class Units {
  count = 0;
  inWord = false;

  feed(char: string): boolean {
    if (isCjk(char)) {
      this.inWord = false;
      this.count += 1;
      return true;
    }
    if (isAlphabetic(char)) {
      const starts = !this.inWord;
      this.inWord = true;
      this.count += starts ? 1 : 0;
      return starts;
    }
    if (!(this.inWord && (char === "'" || char === "’" || char === "-"))) this.inWord = false;
    return false;
  }
}

const afterUnits = (text: string, n: number): number | undefined => {
  const units = new Units();
  let at = 0;
  for (const char of text) {
    if (units.feed(char) && units.count === n + 1) return at;
    at += char.length;
  }
  return undefined;
};

const isSentenceEnd = (text: string, at: number, char: string): boolean => {
  if (char === "。" || char === "！" || char === "？" || char === "!" || char === "?" || char === "\n") return true;
  if (char !== ".") return false;
  const next = text[at + char.length];
  return next !== undefined && !isAlphanumeric(next);
};

const firstSentenceEnd = (text: string): number | undefined => {
  const units = new Units();
  let at = 0;
  for (const char of text) {
    units.feed(char);
    if (units.count >= MIN_UNITS && isSentenceEnd(text, at, char)) {
      const end = at + char.length;
      const rest = text.slice(end);
      return end + (rest.length - rest.replace(/^[ \t]+/, "").length);
    }
    at += char.length;
  }
  return undefined;
};

const repeatStarts = (tail: string): number[] => {
  const starts: number[] = [];
  let at = 0;
  let previous: string | undefined;
  for (const char of tail) {
    if (
      !/\s/u.test(char) &&
      (previous === undefined || /\s/u.test(previous) || (!isAlphanumeric(previous) && !isCjk(previous)))
    ) {
      starts.push(at);
    }
    previous = char;
    at += char.length;
  }
  return starts;
};

export const stripRepeat = (sent: string, continuation: string): string => {
  const trimmed = continuation.replace(/^\s+/u, "");
  const tail = sent.trimEnd();
  const inWord = (char: string) => isAlphanumeric(char) && !isCjk(char);
  const overlap = repeatStarts(tail)
    .map((at) => tail.slice(at))
    .find((repeated) => {
      if (!trimmed.startsWith(repeated)) return false;
      const last = repeated[repeated.length - 1];
      const next = trimmed[repeated.length];
      return !(last !== undefined && inWord(last) && next !== undefined && inWord(next));
    });
  const rest = trimmed.slice(overlap?.length ?? 0).replace(/^\s+/u, "");
  const lastSent = sent[sent.length - 1];
  const firstRest = rest[0];
  const needsSpace =
    lastSent !== undefined &&
    !/\s/u.test(lastSent) &&
    !isCjk(lastSent) &&
    !"「『“«‘(（".includes(lastSent) &&
    firstRest !== undefined &&
    isAlphanumeric(firstRest) &&
    !isCjk(firstRest);
  return needsSpace ? ` ${rest}` : rest;
};

export class LanguageMonitor {
  readonly #target: Lang;
  readonly #settings: GuardSettings;
  #retriesLeft: number;
  #pending = "";
  #passing = false;
  #lead: { sent: string; buffer: string } | null = null;

  constructor(target: Lang, settings: GuardSettings) {
    this.#target = target;
    this.#settings = settings;
    this.#retriesLeft = settings.maxRetries;
  }

  get gaveUp(): boolean {
    return this.#passing;
  }

  push(text: string): Pushed {
    const taken = this.#takeLead(text);
    if (taken === null) return PASSED_NOTHING;
    this.#pending += taken;
    if (this.#passing) return { passed: this.#takePending(), rejected: null };
    let passed = "";
    while (true) {
      const cut = this.#nextWindow();
      if (cut === undefined) break;
      const window = this.#pending.slice(0, cut);
      this.#pending = this.#pending.slice(cut);
      const judged = this.#judge(window, false);
      if (judged.rejected !== null) return { passed, rejected: judged.rejected };
      passed += judged.passed;
      if (this.#passing) {
        passed += this.#takePending();
        break;
      }
    }
    return { passed, rejected: null };
  }

  finish(): Pushed {
    if (this.#lead !== null) {
      const rest = stripRepeat(this.#lead.sent, this.#lead.buffer);
      this.#lead = null;
      this.#pending += rest;
    }
    const window = this.#pending;
    this.#pending = "";
    if (window === "" || this.#passing) return { passed: window, rejected: null };
    return this.#judge(window, true);
  }

  beginContinuation(sent: string): void {
    this.#pending = "";
    this.#lead = { sent, buffer: "" };
  }

  #takePending(): string {
    const pending = this.#pending;
    this.#pending = "";
    return pending;
  }

  #judge(window: string, last: boolean): Pushed {
    const max = this.#settings.maxForeignShare;
    const masked = maskIgnored(window);
    const share = shareOf(this.#target, masked);
    let rejectedShare: Share | null = null;
    if (last && share.judged < MIN_UNITS) {
      if (this.#target === "zh") {
        const hanzi = [...masked].filter((char) => isCjk(char)).join("");
        const hanziShare = shareOf("zh", hanzi);
        if (hanziShare.foreign >= MIN_TAIL_FOREIGN_UNITS && shareRatio(hanziShare) > max) {
          rejectedShare = hanziShare;
        }
      }
    } else if (shareExceeds(share, max)) {
      rejectedShare = share;
    }
    if (rejectedShare === null) return { passed: window, rejected: null };
    if (this.#retriesLeft === 0) {
      this.#passing = true;
      return { passed: window, rejected: null };
    }
    this.#retriesLeft -= 1;
    this.#pending = "";
    return { passed: "", rejected: { share: rejectedShare } };
  }

  #nextWindow(): number | undefined {
    const masked = maskIgnored(this.#pending);
    const limit = afterUnits(masked, this.#settings.windowUnits);
    const search = masked.slice(0, limit ?? masked.length);
    let at = 0;
    while (at < search.length) {
      const end = firstSentenceEnd(search.slice(at));
      if (end === undefined) break;
      const cut = at + end;
      if (limit !== undefined && cut >= limit) return limit;
      if (!this.#ambiguous(this.#pending.slice(0, cut))) return cut;
      at = cut;
    }
    return limit;
  }

  #ambiguous(window: string): boolean {
    if (this.#retriesLeft === 0) return false;
    const share = foreignShare(this.#target, window);
    const floor = Math.min(MIN_DECIDE_UNITS, this.#settings.windowUnits);
    return share.judged < floor && shareExceeds(share, this.#settings.maxForeignShare);
  }

  #takeLead(text: string): string | null {
    if (this.#lead === null) return text;
    this.#lead.buffer += text;
    const buffered = this.#lead.buffer.replace(/^\s+/u, "");
    const tail = this.#lead.sent.replace(/\s+$/u, "");
    const stillRepeating =
      buffered !== "" &&
      repeatStarts(tail).some((at) => {
        const candidate = tail.slice(at);
        return candidate.startsWith(buffered) && buffered.length <= candidate.length;
      });
    if (stillRepeating) return null;
    const rest = stripRepeat(this.#lead.sent, this.#lead.buffer);
    this.#lead = null;
    return rest;
  }
}

const CONTINUATION_INSTRUCTIONS: Record<Lang, string> = {
  zh: "你上面的回覆因為有一部分不是繁體中文而被中斷。請從它停下的地方直接接著寫，只用繁體中文（台灣用字，不用簡體字）。不要重複已經寫過的內容，也不要重新開始。",
  en: "Your reply above was cut off because part of it was not in English. Continue it from exactly where it stops, writing ONLY in English. Do not repeat what is already written and do not start over.",
  es: "Tu respuesta de arriba se interrumpió porque una parte no estaba en español. Continúala exactamente desde donde se detiene, escribiendo SOLO en español. No repitas lo que ya está escrito ni empieces de nuevo.",
  ja: "上の返信は、一部が日本語でなかったため中断されました。中断したところからそのまま続きを書き、日本語だけで書いてください。すでに書いた内容を繰り返したり、最初からやり直したりしないでください。",
  de: "Deine Antwort oben wurde unterbrochen, weil ein Teil davon nicht auf Deutsch war. Setze sie genau dort fort, wo sie aufhört, und schreibe NUR auf Deutsch. Wiederhole nichts Bereits Geschriebenes und beginne nicht von vorn.",
  fr: "Ta réponse ci-dessus a été interrompue car une partie n'était pas en français. Poursuis-la exactement là où elle s'arrête, en écrivant UNIQUEMENT en français. Ne répète pas ce qui est déjà écrit et ne recommence pas.",
  pt: "Sua resposta acima foi interrompida porque parte dela não estava em português. Continue exatamente de onde parou, escrevendo APENAS em português. Não repita o que já foi escrito e não comece de novo.",
  ko: "위 답변의 일부가 한국어가 아니어서 중단되었습니다. 멈춘 곳에서 바로 이어서 한국어로만 작성해 주세요. 이미 쓴 내용을 반복하거나 처음부터 다시 시작하지 마세요.",
  th: "คำตอบด้านบนถูกตัดออกเนื่องจากบางส่วนไม่ใช่ภาษาไทย กรุณาเขียนต่อจากจุดที่หยุดไว้โดยใช้ภาษาไทยเท่านั้น อย่าเขียนซ้ำสิ่งที่เขียนไปแล้ว และอย่าเริ่มใหม่",
};

const RETRY_INSTRUCTIONS: Record<Lang, string> = {
  zh: "上一次的回覆不是繁體中文。整段回覆都必須用繁體中文（台灣用字，不用簡體字）書寫。",
  en: "Your previous attempt was not in English. Write the whole reply in English.",
  es: "Tu intento anterior no estaba en español. Escribe toda la respuesta en español.",
  ja: "前回の返信は日本語ではありませんでした。返信全体を日本語で書いてください。",
  de: "Dein vorheriger Versuch war nicht auf Deutsch. Schreibe die gesamte Antwort auf Deutsch.",
  fr: "Ta tentative précédente n'était pas en français. Écris toute la réponse en français.",
  pt: "Sua tentativa anterior não estava em português. Escreva toda a resposta em português.",
  ko: "이전 답변이 한국어가 아니었습니다. 답변 전체를 한국어로 작성해 주세요.",
  th: "คำตอบก่อนหน้าไม่ใช่ภาษาไทย กรุณาเขียนคำตอบทั้งหมดเป็นภาษาไทย",
};

export const continuationOf = (
  lang: Lang,
  sent: string,
  messages: readonly Message[],
  model: Model<Api>,
  now: () => number = Date.now,
): Message[] => {
  if (sent.trim() === "") {
    const last = messages[messages.length - 1];
    if (last?.role === "user" && typeof last.content === "string") {
      const suffix = `\n\n${RETRY_INSTRUCTIONS[lang]}`;
      if (last.content.endsWith(suffix)) return [...messages];
      return [...messages.slice(0, -1), { ...last, content: `${last.content}${suffix}` }];
    }
    if (last?.role === "user" && last.content === RETRY_INSTRUCTIONS[lang]) return [...messages];
    return [...messages, { role: "user", content: RETRY_INSTRUCTIONS[lang], timestamp: now() }];
  }
  const last = messages[messages.length - 1];
  const previous = messages[messages.length - 2];
  if (
    previous?.role === "assistant" &&
    Array.isArray(previous.content) &&
    previous.content.length === 1 &&
    previous.content[0]?.type === "text" &&
    previous.content[0].text === sent &&
    last?.role === "user" &&
    last.content === CONTINUATION_INSTRUCTIONS[lang]
  ) {
    return [...messages];
  }
  return [
    ...messages,
    {
      role: "assistant",
      content: [{ type: "text", text: sent }],
      api: model.api,
      provider: model.provider,
      model: model.id,
      usage: EMPTY_USAGE,
      stopReason: "stop",
      timestamp: now(),
    },
    { role: "user", content: CONTINUATION_INSTRUCTIONS[lang], timestamp: now() },
  ];
};

const EMPTY_USAGE: Usage = {
  input: 0,
  output: 0,
  cacheRead: 0,
  cacheWrite: 0,
  totalTokens: 0,
  cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
};

const addUsage = (total: Usage, usage: Usage | undefined): Usage => {
  if (usage === undefined) return total;
  const sum = (a: number, b: number | undefined) => a + (b ?? 0);
  return {
    input: sum(total.input, usage.input),
    output: sum(total.output, usage.output),
    cacheRead: sum(total.cacheRead, usage.cacheRead),
    cacheWrite: sum(total.cacheWrite, usage.cacheWrite),
    cacheWrite1h:
      usage.cacheWrite1h === undefined ? total.cacheWrite1h : sum(total.cacheWrite1h ?? 0, usage.cacheWrite1h),
    reasoning: usage.reasoning === undefined ? total.reasoning : sum(total.reasoning ?? 0, usage.reasoning),
    totalTokens: sum(total.totalTokens, usage.totalTokens),
    cost: {
      input: sum(total.cost.input, usage.cost?.input),
      output: sum(total.cost.output, usage.cost?.output),
      cacheRead: sum(total.cost.cacheRead, usage.cost?.cacheRead),
      cacheWrite: sum(total.cost.cacheWrite, usage.cost?.cacheWrite),
      total: sum(total.cost.total, usage.cost?.total),
    },
  };
};

const cloneBlock = (block: AssistantMessage["content"][number]): AssistantMessage["content"][number] =>
  block.type === "toolCall" ? { ...block, arguments: { ...block.arguments } } : { ...block };

const errorEventOf = (model: Model<Api>, message: string): AssistantMessageEvent => {
  const error: AssistantMessage = {
    role: "assistant",
    api: model.api,
    provider: model.provider,
    model: model.id,
    content: [],
    usage: EMPTY_USAGE,
    stopReason: "error",
    errorMessage: message,
    timestamp: Date.now(),
  };
  return { type: "error", reason: "error", error };
};

interface AttemptState {
  readonly partial: AssistantMessage;
  textIndex: number | null;
  text: string;
  blocks: AssistantMessage["content"];
  blockAttempt: Map<number, number>;
  droppedToolCalls: Set<number>;
}

type AttemptOutcome =
  | { readonly kind: "done"; readonly message: AssistantMessage }
  | { readonly kind: "rejected" }
  | { readonly kind: "error"; readonly event: AssistantMessageEvent };

type ForwardedEvent =
  | { readonly type: "text_start"; readonly contentIndex: number }
  | { readonly type: "text_delta"; readonly contentIndex: number; readonly delta: string }
  | { readonly type: "text_end"; readonly contentIndex: number; readonly content: string }
  | { readonly type: "thinking_start"; readonly contentIndex: number }
  | { readonly type: "thinking_delta"; readonly contentIndex: number; readonly delta: string }
  | { readonly type: "thinking_end"; readonly contentIndex: number; readonly content: string }
  | { readonly type: "toolcall_start"; readonly contentIndex: number }
  | { readonly type: "toolcall_delta"; readonly contentIndex: number; readonly delta: string }
  | { readonly type: "toolcall_end"; readonly contentIndex: number; readonly toolCall: ToolCall };

async function streamAttempt(
  models: Models,
  model: Model<Api>,
  messages: Message[],
  options: SimpleStreamOptions | undefined,
  monitor: LanguageMonitor,
  output: AssistantMessageEventStream,
  state: AttemptState,
  attempt: number,
): Promise<AttemptOutcome> {
  const controller = new AbortController();
  const outer = options?.signal;
  if (outer !== undefined) {
    if (outer.aborted) controller.abort(outer.reason);
    else outer.addEventListener("abort", () => controller.abort(outer.reason), { once: true });
  }
  const indexMap = new Map<number, number>();
  let finished = false;
  const mapped = (index: number): number => {
    const ours = indexMap.get(index);
    if (ours === undefined) throw new Error(`content index ${index} has no start event`);
    return ours;
  };
  const blockAt = (index: number): AssistantMessage["content"][number] | undefined => state.blocks[mapped(index)];
  const forward = (event: ForwardedEvent): void => {
    output.push({ ...event, partial: state.partial });
  };
  const ensureTextBlock = (): number => {
    if (state.textIndex === null) {
      state.blocks.push({ type: "text", text: "" });
      state.textIndex = state.blocks.length - 1;
      state.blockAttempt.set(state.textIndex, attempt);
    }
    return state.textIndex;
  };
  const appendText = (piece: string): void => {
    const block = state.blocks[ensureTextBlock()];
    if (block?.type === "text") {
      block.text += piece;
      state.text = block.text;
    }
  };
  for await (const event of models.streamSimple(model, { messages }, { ...options, signal: controller.signal })) {
    if (event.type === "start") {
      if (attempt === 1) {
        const content: AssistantMessage["content"] = [];
        Object.assign(state.partial, { ...event.partial, content, usage: EMPTY_USAGE });
        state.blocks = content;
        output.push({ type: "start", partial: state.partial });
      }
      continue;
    }
    if (event.type === "done") return { kind: "done", message: event.message };
    if (event.type === "error") return { kind: "error", event };
    if (event.type === "text_start") {
      const index = ensureTextBlock();
      indexMap.set(event.contentIndex, index);
      forward({ type: "text_start", contentIndex: index });
      continue;
    }
    if (event.type === "text_delta") {
      const pushed = monitor.push(event.delta);
      if (pushed.passed !== "") {
        const index = ensureTextBlock();
        appendText(pushed.passed);
        forward({ type: "text_delta", contentIndex: index, delta: pushed.passed });
      }
      if (pushed.rejected !== null) {
        controller.abort();
        return { kind: "rejected" };
      }
      continue;
    }
    if (event.type === "text_end") {
      if (state.textIndex === null) continue;
      const index = state.textIndex;
      if (!finished) {
        const tail = monitor.finish();
        if (tail.rejected !== null) {
          controller.abort();
          return { kind: "rejected" };
        }
        if (tail.passed !== "") {
          appendText(tail.passed);
          forward({ type: "text_delta", contentIndex: index, delta: tail.passed });
        }
        finished = true;
      }
      const block = state.blocks[index];
      forward({ type: "text_end", contentIndex: index, content: block?.type === "text" ? block.text : "" });
      continue;
    }
    if (event.type === "thinking_start") {
      state.blocks.push({
        ...cloneBlock(event.partial.content[event.contentIndex] ?? { type: "thinking", thinking: "" }),
      });
      const index = state.blocks.length - 1;
      state.blockAttempt.set(index, attempt);
      indexMap.set(event.contentIndex, index);
      forward({ type: "thinking_start", contentIndex: index });
      continue;
    }
    if (event.type === "thinking_delta") {
      const block = blockAt(event.contentIndex);
      if (block?.type === "thinking") block.thinking += event.delta;
      forward({ type: "thinking_delta", contentIndex: mapped(event.contentIndex), delta: event.delta });
      continue;
    }
    if (event.type === "thinking_end") {
      const block = blockAt(event.contentIndex);
      if (block?.type === "thinking") block.thinking = event.content;
      forward({ type: "thinking_end", contentIndex: mapped(event.contentIndex), content: event.content });
      continue;
    }
    if (event.type === "toolcall_start") {
      state.blocks.push({
        ...cloneBlock(
          event.partial.content[event.contentIndex] ?? { type: "toolCall", id: "", name: "", arguments: {} },
        ),
      });
      const index = state.blocks.length - 1;
      state.blockAttempt.set(index, attempt);
      indexMap.set(event.contentIndex, index);
      forward({ type: "toolcall_start", contentIndex: index });
      continue;
    }
    if (event.type === "toolcall_delta") {
      const block = blockAt(event.contentIndex);
      const source = event.partial.content[event.contentIndex];
      if (block?.type === "toolCall" && source?.type === "toolCall") {
        block.arguments = { ...source.arguments };
        block.name = source.name;
      }
      forward({ type: "toolcall_delta", contentIndex: mapped(event.contentIndex), delta: event.delta });
      continue;
    }
    if (event.type === "toolcall_end") {
      const block = blockAt(event.contentIndex);
      const source = event.partial.content[event.contentIndex];
      if (block?.type === "toolCall" && source?.type === "toolCall") {
        block.arguments = { ...source.arguments };
        block.name = source.name;
      }
      forward({ type: "toolcall_end", contentIndex: mapped(event.contentIndex), toolCall: { ...event.toolCall } });
    }
  }
  return {
    kind: "done",
    message: { ...state.partial, usage: EMPTY_USAGE, stopReason: "stop", timestamp: state.partial.timestamp },
  };
}

async function guardStream(
  models: Models,
  model: Model<Api>,
  context: TranscriptContext,
  options: SimpleStreamOptions | undefined,
  langOf: () => Promise<Lang>,
  settings: GuardSettings,
  output: AssistantMessageEventStream,
): Promise<void> {
  try {
    let lang: Lang;
    try {
      lang = await langOf();
    } catch {
      await passthrough(models, model, context, options, output);
      return;
    }
    const monitor = new LanguageMonitor(lang, settings);
    const partial: AssistantMessage = {
      role: "assistant",
      api: model.api,
      provider: model.provider,
      model: model.id,
      content: [],
      usage: EMPTY_USAGE,
      stopReason: "stop",
      timestamp: Date.now(),
    };
    const state: AttemptState = {
      partial,
      textIndex: null,
      text: "",
      blocks: partial.content,
      blockAttempt: new Map(),
      droppedToolCalls: new Set(),
    };
    let messages: Message[] = [...context.messages];
    let usage = EMPTY_USAGE;
    let lastMessage: AssistantMessage | null = null;
    let attempt = 0;
    for (;;) {
      attempt += 1;
      if (attempt > 1) monitor.beginContinuation(state.text);
      const outcome = await streamAttempt(models, model, messages, options, monitor, output, state, attempt);
      if (outcome.kind === "error") {
        output.push(outcome.event);
        return;
      }
      if (outcome.kind === "rejected") {
        dropToolCallsOf(state, attempt);
        messages = continuationOf(lang, state.text, messages, model);
        continue;
      }
      lastMessage = outcome.message;
      usage = addUsage(usage, outcome.message.usage);
      const tail = monitor.finish();
      if (tail.rejected !== null) {
        dropToolCallsOf(state, attempt);
        messages = continuationOf(lang, state.text, messages, model);
        continue;
      }
      if (tail.passed !== "") {
        const block = state.blocks[state.textIndex ?? state.blocks.push({ type: "text", text: "" }) - 1];
        if (block?.type === "text") {
          if (state.textIndex === null) state.textIndex = state.blocks.length - 1;
          block.text += tail.passed;
          state.text = block.text;
          output.push({
            type: "text_delta",
            contentIndex: state.textIndex,
            delta: tail.passed,
            partial: state.partial,
          });
        }
      }
      const final: AssistantMessage = {
        ...(lastMessage ?? state.partial),
        content: state.blocks.filter((_, index) => !state.droppedToolCalls.has(index)),
        usage,
      };
      output.push({
        type: "done",
        reason:
          final.stopReason === "length" || final.stopReason === "toolUse" || final.stopReason === "deferred"
            ? final.stopReason
            : "stop",
        message: final,
      });
      return;
    }
  } catch (error) {
    output.push(errorEventOf(model, error instanceof Error ? error.message : "language guard failed"));
  }
}

function dropToolCallsOf(state: AttemptState, attempt: number): void {
  for (const [index, from] of state.blockAttempt) {
    if (from === attempt && state.blocks[index]?.type === "toolCall") state.droppedToolCalls.add(index);
  }
}

async function passthrough(
  models: Models,
  model: Model<Api>,
  context: TranscriptContext,
  options: SimpleStreamOptions | undefined,
  output: AssistantMessageEventStream,
): Promise<void> {
  try {
    for await (const event of models.streamSimple(model, context, options)) output.push(event);
  } catch (error) {
    output.push(errorEventOf(model, error instanceof Error ? error.message : "model stream failed"));
  }
}

export interface LanguageGuardPort {
  readonly langOf: () => Promise<Lang>;
  readonly settings: GuardSettings;
}

export function withLanguageGuard(models: Models, port: LanguageGuardPort): Models {
  return new Proxy(models, {
    get(target, property): unknown {
      if (property === "streamSimple") {
        return (model: Model<Api>, context: TranscriptContext, options?: SimpleStreamOptions) => {
          const output = createAssistantMessageEventStream();
          void guardStream(target, model, context, options, port.langOf, port.settings, output);
          return output;
        };
      }
      const value = Reflect.get(target, property, target);
      if (typeof value !== "function") return value;
      return function (this: unknown, ...args: unknown[]) {
        return Reflect.apply(value, target, args);
      };
    },
  });
}
