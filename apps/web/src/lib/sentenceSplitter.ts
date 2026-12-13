export const SENTENCE_END = "。．！？!?.\n";

const CLOSERS = "。．！？!?.」』”）’";
const WHITESPACE = /\s/;

function isSentenceEnd(text: string, index: number): boolean {
  const ch = text[index];
  if (ch === undefined) return false;
  if (ch === "\n") return true;
  if (!SENTENCE_END.includes(ch)) return false;
  if (ch === ".") {
    const next = text[index + 1];
    const before = index > 0 ? text[index - 1] : undefined;
    if (next === undefined || !WHITESPACE.test(next)) return false;
    if (before !== undefined && before >= "0" && before <= "9") return false;
  }
  return true;
}

export class SentenceSplitter {
  #text = "";
  #consumed = 0;

  push(text: string): string[] {
    if (!text.startsWith(this.#text.slice(0, this.#consumed))) this.#consumed = 0;
    this.#text = text;
    const sentences: string[] = [];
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
    return sentences;
  }

  flush(finalText?: string): string | null {
    if (finalText !== undefined && !finalText.startsWith(this.#text.slice(0, this.#consumed))) this.#consumed = 0;
    if (finalText !== undefined) this.#text = finalText;
    const piece = this.#text.slice(this.#consumed).trim();
    this.#consumed = this.#text.length;
    return piece || null;
  }
}
