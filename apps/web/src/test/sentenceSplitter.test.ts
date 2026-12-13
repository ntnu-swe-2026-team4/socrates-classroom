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

  it("restarts scanning when the generation is replaced mid-stream", () => {
    const splitter = new SentenceSplitter();
    expect(splitter.push("好的，我來查詢。")).toEqual(["好的，我來查詢。"]);
    expect(splitter.push("")).toEqual([]);
    expect(splitter.push("查到了。答案是四十公尺")).toEqual(["查到了。"]);
    expect(splitter.push("查到了。答案是四十公尺。")).toEqual(["答案是四十公尺。"]);
  });

  it("flush returns the unconsumed remainder and adopts a longer final text", () => {
    const splitter = new SentenceSplitter();
    expect(splitter.push("先從你")).toEqual([]);
    expect(splitter.flush("先從你的直覺開始。往深處想。")).toBe("先從你的直覺開始。往深處想。");
  });

  it("flush adopts the final text even when the accumulated live text diverged", () => {
    const splitter = new SentenceSplitter();
    expect(splitter.push("第一句。第二句")).toEqual(["第一句。"]);
    expect(splitter.flush("全新的回覆。")).toBe("全新的回覆。");
  });

  it("flush without a final text returns the leftover tail once", () => {
    const splitter = new SentenceSplitter();
    splitter.push("第一句。剩下沒有句點的部分");
    expect(splitter.flush()).toBe("剩下沒有句點的部分");
    expect(splitter.flush()).toBeNull();
  });

  it("flush returns null when everything was already emitted", () => {
    const splitter = new SentenceSplitter();
    splitter.push("完整的一句。");
    expect(splitter.flush()).toBeNull();
  });

  it("flush resets when the final text no longer extends the consumed prefix", () => {
    const splitter = new SentenceSplitter();
    splitter.push("先從你的直覺開始。後半");
    expect(splitter.flush("你的直覺是什麼？")).toBe("你的直覺是什麼？");
  });
});
