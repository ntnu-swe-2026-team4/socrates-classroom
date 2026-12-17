import { describe, expect, it } from "vitest";
import { SentenceSplitter } from "@/lib/sentenceSplitter";

describe("SentenceSplitter", () => {
  it("emits a CJK sentence as soon as its terminator arrives", () => {
    const splitter = new SentenceSplitter();
    expect(splitter.push("先從你")).toEqual([]);
    expect(splitter.push("先從你的直覺開始")).toEqual([]);
    expect(splitter.push("先從你的直覺開始。")).toEqual(["先從你的直覺開始。"]);
  });

  it("emits each terminator kind and never re-emits consumed text", () => {
    const splitter = new SentenceSplitter();
    expect(splitter.push("你覺得呢！真的嗎？試著說明．")).toEqual(["你覺得呢！", "真的嗎？", "試著說明．"]);
    expect(splitter.push("你覺得呢！真的嗎？試著說明．")).toEqual([]);
  });

  it("splits on newlines", () => {
    const splitter = new SentenceSplitter();
    expect(splitter.push("第一行\n第二行\n")).toEqual(["第一行", "第二行"]);
  });
  it("withholds an ASCII period until the following whitespace arrives", () => {
    const splitter = new SentenceSplitter();
    expect(splitter.push("The answer is ready. Next")).toEqual(["The answer is ready."]);
    expect(splitter.push("deciding")).toEqual([]);
    expect(splitter.push("deciding.")).toEqual([]);
    expect(splitter.push("deciding. Then")).toEqual(["deciding."]);
  });

  it("splits after ASCII closing quotes that follow a period", () => {
    const splitter = new SentenceSplitter();
    expect(splitter.push('He said "Hello." Then')).toEqual(['He said "Hello."']);
    expect(splitter.push('He said "Hello." Then left.')).toEqual([]);
    expect(splitter.flush('He said "Hello." Then left.')).toEqual(["Then left."]);

    const quoted = new SentenceSplitter();
    expect(quoted.push("He said 'Hello.' Then left. What next?")).toEqual([
      "He said 'Hello.'",
      "Then left.",
      "What next?",
    ]);
  });

  it("absorbs Spanish closing marks after a terminator", () => {
    const splitter = new SentenceSplitter();
    expect(splitter.push("¿Cómo estás?» Luego")).toEqual(["¿Cómo estás?»"]);
    expect(splitter.push("¿Cómo estás?» Luego sigamos.")).toEqual([]);
    expect(splitter.flush("¿Cómo estás?» Luego sigamos.")).toEqual(["Luego sigamos."]);

    const parens = new SentenceSplitter();
    expect(parens.push("(Vale.) Sigue")).toEqual(["(Vale.)"]);
  });

  it("absorbs a closing quote that only arrives in a later chunk", () => {
    const splitter = new SentenceSplitter();
    expect(splitter.push("他說：「好。")).toEqual(["他說：「好。"]);
    expect(splitter.push("他說：「好。」然後呢。")).toEqual(["然後呢。"]);
  });

  it("never treats an ellipsis as a boundary", () => {
    const splitter = new SentenceSplitter();
    expect(splitter.push("Wait... ")).toEqual([]);
    expect(splitter.push("Wait... what?")).toEqual(["Wait... what?"]);
    expect(splitter.push("Wait... what? Really....")).toEqual([]);
  });

  it("never treats a common abbreviation as a boundary", () => {
    const splitter = new SentenceSplitter();
    expect(splitter.push("Dr. Smith arrived. What next?")).toEqual(["Dr. Smith arrived.", "What next?"]);

    const latin = new SentenceSplitter();
    expect(latin.push("Compare e.g. this and that. Then decide.")).toEqual(["Compare e.g. this and that."]);
    expect(latin.flush()).toEqual(["Then decide."]);
  });

  it("never treats a decimal point or a list marker as a boundary", () => {
    const splitter = new SentenceSplitter();
    expect(splitter.push("長度是 3.14 公尺。")).toEqual(["長度是 3.14 公尺。"]);
    expect(splitter.push("答案編號 42. 沒有句子斷點")).toEqual([]);

    const list = new SentenceSplitter();
    expect(list.push("1. 點開選單\n2. 選擇主題\n")).toEqual(["1. 點開選單", "2. 選擇主題"]);
  });

  it("absorbs closing quotes after the terminator and collapses terminator runs", () => {
    const splitter = new SentenceSplitter();
    expect(splitter.push("他說：「好。」然後呢")).toEqual(["他說：「好。」"]);
    expect(splitter.push("他說：「好。」然後呢。")).toEqual(["然後呢。"]);

    const runs = new SentenceSplitter();
    expect(runs.push("太扯？！怎麼可能")).toEqual(["太扯？！"]);
    expect(runs.push("太扯？！怎麼可能。")).toEqual(["怎麼可能。"]);
  });

  it("trims pieces and drops blank ones between terminators", () => {
    const splitter = new SentenceSplitter();
    expect(splitter.push("第一句。  \n  第二句。\n\n\n第三句。")).toEqual(["第一句。", "第二句。", "第三句。"]);
  });

  it("restarts scanning when a replacement generation diverges from the consumed text", () => {
    const splitter = new SentenceSplitter();
    expect(splitter.push("好的，我來查詢。")).toEqual(["好的，我來查詢。"]);
    expect(splitter.push("讓我換個問法。正義")).toEqual(["讓我換個問法。"]);
    expect(splitter.push("先想想你的直覺。然後")).toEqual(["先想想你的直覺。"]);
  });

  it("flush returns the unconsumed remainder as per-sentence pieces and adopts a longer final text", () => {
    const splitter = new SentenceSplitter();
    expect(splitter.push("先從你")).toEqual([]);
    expect(splitter.flush("先從你的直覺開始。往深處想。")).toEqual(["先從你的直覺開始。", "往深處想。"]);
    expect(splitter.flush("先從你的直覺開始。往深處想。")).toEqual([]);
  });

  it("flush adopts the final text even when the accumulated live text diverged", () => {
    const splitter = new SentenceSplitter();
    expect(splitter.push("第一句。第二句")).toEqual(["第一句。"]);
    expect(splitter.flush("全新的回覆。")).toEqual(["全新的回覆。"]);
  });

  it("flush without a final text returns the leftover tail once", () => {
    const splitter = new SentenceSplitter();
    splitter.push("第一句。剩下沒有句點的部分");
    expect(splitter.flush()).toEqual(["剩下沒有句點的部分"]);
    expect(splitter.flush()).toEqual([]);
  });

  it("flush returns nothing when everything was already emitted", () => {
    const splitter = new SentenceSplitter();
    splitter.push("完整的一句。");
    expect(splitter.flush()).toEqual([]);
  });

  it("flush aligns a trimmed final text against the consumed live prefix without re-emitting", () => {
    const splitter = new SentenceSplitter();
    expect(splitter.push(" 第一句。第二句")).toEqual(["第一句。"]);
    expect(splitter.flush("第一句。第二句")).toEqual(["第二句"]);
    expect(splitter.flush("第一句。第二句")).toEqual([]);
  });

  it("flush resets when the final text no longer extends the consumed prefix", () => {
    const splitter = new SentenceSplitter();
    splitter.push("先從你的直覺開始。後半");
    expect(splitter.flush("你的直覺是什麼？")).toEqual(["你的直覺是什麼？"]);
  });
});
