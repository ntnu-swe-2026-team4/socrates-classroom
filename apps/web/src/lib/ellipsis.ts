export type EllipsisKind = "title" | "body";

export const ELLIPSIS = "…";
export const ELLIPSIS_MIN_SIDE = 4;

const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
const words = new Intl.Segmenter(undefined, { granularity: "word" });

export function splitGraphemes(text: string): string[] {
  return Array.from(segmenter.segment(text), (part) => part.segment);
}

function largest(upper: number, fits: (count: number) => boolean): number {
  let low = 0;
  let high = upper;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (fits(mid)) low = mid;
    else high = mid - 1;
  }
  return low;
}

function head(graphemes: readonly string[], count: number): string {
  return graphemes.slice(0, count).join("").trimEnd();
}

function tail(graphemes: readonly string[], count: number): string {
  return count === 0 ? "" : graphemes.slice(-count).join("").trimStart();
}

function middle(graphemes: readonly string[], kept: number): string {
  const tailCount = Math.floor(kept / 2);
  return `${head(graphemes, kept - tailCount)}${ELLIPSIS}${tail(graphemes, tailCount)}`;
}

export function fitEllipsis(
  graphemes: readonly string[],
  fits: (candidate: string) => boolean,
  kind: EllipsisKind,
): string | null {
  if (fits(graphemes.join(""))) return null;
  const upper = graphemes.length - 1;
  const kept = largest(upper, (count) => fits(middle(graphemes, count)));
  if (Math.floor(kept / 2) >= ELLIPSIS_MIN_SIDE) return middle(graphemes, kept);
  if (kind === "title") return fitEnd(graphemes, fits);
  const word = lastWord(graphemes);
  const count = largest(upper, (candidate) => fits(startEllipsis(graphemes, candidate)));
  if (word.length === 0 || splitGraphemes(tail(graphemes, count)).length >= word.length) {
    return startEllipsis(graphemes, count);
  }
  return fitEnd(word, fits);
}

function fitEnd(graphemes: readonly string[], fits: (candidate: string) => boolean): string {
  return endEllipsis(
    graphemes,
    largest(graphemes.length - 1, (count) => fits(endEllipsis(graphemes, count))),
  );
}

function lastWord(graphemes: readonly string[]): string[] {
  const text = graphemes.join("").trimEnd();
  let start = -1;
  for (const part of words.segment(text)) if (part.isWordLike) start = part.index;
  return start < 0 ? [] : splitGraphemes(text.slice(start));
}

function endEllipsis(graphemes: readonly string[], count: number): string {
  return `${head(graphemes, count)}${ELLIPSIS}`;
}

function startEllipsis(graphemes: readonly string[], count: number): string {
  return `${ELLIPSIS}${tail(graphemes, count)}`;
}

let context: OffscreenCanvasRenderingContext2D | null | undefined;

function measuringContext(): OffscreenCanvasRenderingContext2D | null {
  if (context === undefined) {
    context = typeof OffscreenCanvas === "undefined" ? null : new OffscreenCanvas(1, 1).getContext("2d");
  }
  return context;
}

export function fitSvgLines(text: string, width: number, maxLines: number, fontSize: number) {
  const ctx = measuringContext();
  if (ctx) {
    ctx.font = `${fontSize}px "Noto Sans TC Variable", sans-serif`;
    ctx.letterSpacing = "0px";
  }
  const measure = (value: string) => ctx?.measureText(value).width ?? splitGraphemes(value).length * fontSize;
  const fits = (value: string) => measure(value) <= width;
  const lines: { text: string; width: number; start: number }[] = [];
  const parts = splitGraphemes(text.trim().replace(/\s+/gu, " "));
  let start = 0;
  while (start < parts.length) {
    const rest = parts.slice(start);
    let line = rest.join("");
    if (!fits(line)) {
      if (lines.length === maxLines - 1) {
        line = fitEnd(rest, fits);
      } else {
        const count = largest(rest.length, (n) => fits(head(rest, n)));
        const space = rest.lastIndexOf(" ", count);
        line = head(rest, space > 0 ? space : Math.max(1, count));
      }
    }
    lines.push({ text: line, width: Math.min(width, measure(line)), start });
    if (lines.length === maxLines) break;
    start += splitGraphemes(line).length;
    if (parts[start] === " ") start++;
  }
  return lines;
}

export function observeEllipsis(
  host: HTMLElement,
  full: HTMLElement,
  text: string,
  kind: EllipsisKind,
  onFit: (fitted: string | null) => void,
): () => void {
  if (typeof ResizeObserver === "undefined") return () => {};
  const graphemes = splitGraphemes(text);
  const measure = () => {
    const available = host.getBoundingClientRect().width;
    const natural = full.getBoundingClientRect().width;
    const ctx = measuringContext();
    if (available === 0 || natural <= available + 0.5 || !ctx) {
      onFit(null);
      return;
    }
    const style = getComputedStyle(host);
    ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    ctx.letterSpacing = style.letterSpacing === "normal" ? "0px" : style.letterSpacing;
    const scale = natural / Math.max(ctx.measureText(text).width, 1);
    onFit(fitEllipsis(graphemes, (candidate) => ctx.measureText(candidate).width * scale <= available - 1, kind));
  };
  const observer = new ResizeObserver(measure);
  observer.observe(host);
  document.fonts?.addEventListener("loadingdone", measure);
  return () => {
    observer.disconnect();
    document.fonts?.removeEventListener("loadingdone", measure);
  };
}
