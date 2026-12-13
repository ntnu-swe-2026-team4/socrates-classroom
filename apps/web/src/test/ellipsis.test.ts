import { describe, expect, it } from "vitest";
import { ELLIPSIS, ELLIPSIS_MIN_SIDE, fitEllipsis, splitGraphemes } from "@/lib/ellipsis";

const within = (limit: number) => (candidate: string) => splitGraphemes(candidate).length <= limit;

describe("fitEllipsis", () => {
  it("returns null when the full text fits", () => {
    expect(fitEllipsis(splitGraphemes("Socrates"), within(8), "title")).toBeNull();
    expect(fitEllipsis(splitGraphemes("Socrates"), within(8), "body")).toBeNull();
  });

  it("keeps head and tail around a middle ellipsis first, for both kinds", () => {
    const text = splitGraphemes("abcdefghijklmnopqrst");
    expect(fitEllipsis(text, within(11), "title")).toBe(`abcde${ELLIPSIS}pqrst`);
    expect(fitEllipsis(text, within(11), "body")).toBe(`abcde${ELLIPSIS}pqrst`);
  });

  it("gives the head the extra grapheme when the kept count is odd", () => {
    expect(fitEllipsis(splitGraphemes("abcdefghijklmnopqrst"), within(12), "title")).toBe(`abcdef${ELLIPSIS}pqrst`);
  });

  it("keeps the middle ellipsis at exactly the minimum on each side", () => {
    const limit = ELLIPSIS_MIN_SIDE * 2 + 1;
    expect(fitEllipsis(splitGraphemes("abcdefghijklmnopqrst"), within(limit), "body")).toBe(`abcd${ELLIPSIS}qrst`);
  });

  it("falls back to an end ellipsis for titles once head and tail collide", () => {
    expect(fitEllipsis(splitGraphemes("abcdefghijklmnopqrst"), within(6), "title")).toBe(`abcde${ELLIPSIS}`);
  });

  it("falls back to a start ellipsis for body text once head and tail collide", () => {
    expect(fitEllipsis(splitGraphemes("the quick brown fox jumps"), within(6), "body")).toBe(`${ELLIPSIS}jumps`);
  });

  it("switches body text to an end ellipsis within the last word once that word no longer fits", () => {
    expect(fitEllipsis(splitGraphemes("the quick brown fox jumps"), within(5), "body")).toBe(`jump${ELLIPSIS}`);
    expect(fitEllipsis(splitGraphemes("Iniciar sesión con Google"), within(5), "body")).toBe(`Goog${ELLIPSIS}`);
  });

  it("keeps trailing punctuation with the last word", () => {
    expect(fitEllipsis(splitGraphemes("the quick brown fox jumps."), within(7), "body")).toBe(`${ELLIPSIS}jumps.`);
    expect(fitEllipsis(splitGraphemes("the quick brown fox jumps."), within(6), "body")).toBe(`jumps${ELLIPSIS}`);
  });

  it("treats a single-word body as its own last word", () => {
    expect(fitEllipsis(splitGraphemes("abcdefghijklmnopqrst"), within(6), "body")).toBe(`abcde${ELLIPSIS}`);
  });

  it("uses the fallback when the text is too short to keep both sides", () => {
    expect(fitEllipsis(splitGraphemes("abcdefg"), within(6), "title")).toBe(`abcde${ELLIPSIS}`);
    expect(fitEllipsis(splitGraphemes("ab cdefg"), within(6), "body")).toBe(`${ELLIPSIS}cdefg`);
  });

  it("trims whitespace next to the ellipsis", () => {
    expect(fitEllipsis(splitGraphemes("Iniciar sesión con Google"), within(14), "title")).toBe(
      `Iniciar${ELLIPSIS}Google`,
    );
    expect(fitEllipsis(splitGraphemes("Iniciar sesión con Google"), within(7), "body")).toBe(`${ELLIPSIS}Google`);
  });

  it("never splits a grapheme cluster", () => {
    const text = splitGraphemes("👩‍🏫蘇格拉底式對話課堂👨‍👩‍👧");
    expect(text[0]).toBe("👩‍🏫");
    const fitted = fitEllipsis(text, within(9), "body");
    expect(fitted).toBe(`👩‍🏫蘇格拉${ELLIPSIS}話課堂👨‍👩‍👧`);
  });

  it("collapses to a lone ellipsis when nothing else fits", () => {
    expect(fitEllipsis(splitGraphemes("abcdefg"), within(1), "title")).toBe(ELLIPSIS);
    expect(fitEllipsis(splitGraphemes("abcdefg"), within(0), "body")).toBe(ELLIPSIS);
  });
});
