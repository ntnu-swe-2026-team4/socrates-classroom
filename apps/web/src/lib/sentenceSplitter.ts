export const SENTENCE_END = "。．！？!?.\n";

const CLOSERS = "。．！？!?.」』”）’\"')»";
const WHITESPACE = /\s/;
const ABBREVIATIONS = new Set([
  "dr",
  "mr",
  "mrs",
  "ms",
  "st",
  "vs",
  "etc",
  "cf",
  "approx",
  "jr",
  "sr",
  "prof",
  "inc",
  "ltd",
  "e.g",
  "i.e",
  "u.s",
  "a.m",
  "p.m",
]);

function isSentenceEnd(text: string, index: number): boolean {
  const ch = text[index];
  if (ch === undefined) return false;
  if (ch === "\n") return true;
  if (!SENTENCE_END.includes(ch)) return false;
  if (ch === ".") {
    const before = index > 0 ? text[index - 1] : undefined;
    if (before === "." || text[index + 1] === ".") return false;
    if (before !== undefined && before >= "0" && before <= "9") return false;
    let next = index + 1;
    while (next < text.length && CLOSERS.includes(text[next] ?? "")) next += 1;
    const after = text[next];
    if (after === undefined || !WHITESPACE.test(after)) return false;
    if (abbreviationBefore(text, index)) return false;
  }
  return true;
}

function abbreviationBefore(text: string, index: number): boolean {
  let start = index;
  while (start > 0 && /[A-Za-z.]/.test(text[start - 1] ?? "")) start -= 1;
  if (start === index) return false;
  return ABBREVIATIONS.has(text.slice(start, index).toLowerCase());
}

function alignedConsumed(finalText: string, consumed: string): number {
  let i = 0;
  let matched = 0;
  for (let j = 0; j < consumed.length; j += 1) {
    const ch = consumed[j] ?? "";
    if (WHITESPACE.test(ch)) continue;
    while (i < finalText.length && WHITESPACE.test(finalText[i] ?? "")) i += 1;
    if (i >= finalText.length || finalText[i] !== ch) return 0;
    i += 1;
    matched = i;
  }
  return matched;
}

export class SentenceSplitter {
  #text = "";
  #consumed = 0;

  push(text: string): string[] {
    if (!text.startsWith(this.#text.slice(0, this.#consumed))) this.#consumed = 0;
    this.#text = text;
    this.#absorbStrayClosers();
    const sentences: string[] = [];
    this.#scan(sentences);
    return sentences;
  }

  flush(finalText?: string): string[] {
    if (finalText !== undefined) {
      const consumed = this.#text.slice(0, this.#consumed);
      if (!finalText.startsWith(consumed)) this.#consumed = alignedConsumed(finalText, consumed);
      this.#text = finalText;
    }
    this.#absorbStrayClosers();
    const sentences: string[] = [];
    this.#scan(sentences);
    const tail = this.#text.slice(this.#consumed).trim();
    this.#consumed = this.#text.length;
    if (tail) sentences.push(tail);
    return sentences;
  }

  #absorbStrayClosers(): void {
    if (this.#consumed === 0) return;
    while (
      this.#consumed < this.#text.length &&
      CLOSERS.includes(this.#text[this.#consumed - 1] ?? "") &&
      CLOSERS.includes(this.#text[this.#consumed] ?? "")
    ) {
      this.#consumed += 1;
    }
  }

  #scan(sentences: string[]): void {
    while (this.#consumed < this.#text.length) {
      let index = this.#consumed;
      let boundary: number | null = null;
      while (index < this.#text.length) {
        if (isSentenceEnd(this.#text, index)) {
          boundary = index + 1;
          break;
        }
        index += 1;
      }
      if (boundary === null) break;
      while (boundary < this.#text.length && CLOSERS.includes(this.#text[boundary] ?? "")) boundary += 1;
      const piece = this.#text.slice(this.#consumed, boundary).trim();
      this.#consumed = boundary;
      if (piece) sentences.push(piece);
    }
  }
}
