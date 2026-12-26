import { describe, expect, it } from "vitest";
import { normalizeTopicText, systemTopicMatchRank } from "../src/services/members";

describe("system topic matching (#123)", () => {
  const trolley = "電車難題：你會拉桿嗎？";
  const aiRights = "AI 應該有權利嗎？";

  it("normalization keeps letters and digits across scripts and drops the rest", () => {
    expect(normalizeTopicText("The Trolley Problem: Would You Pull the Lever?")).toBe(
      "thetrolleyproblemwouldyoupullthelever",
    );
    expect(normalizeTopicText("  AI　應該有權利嗎？ ")).toBe("ai應該有權利嗎");
    expect(normalizeTopicText("t_fx_trolley-42")).toBe("tfxtrolley42");
  });

  it("exact matches rank above containment", () => {
    expect(systemTopicMatchRank("電車難題：你會拉桿嗎", trolley)).toBe(2);
    expect(systemTopicMatchRank("電車難題", trolley)).toBe(1);
    expect(systemTopicMatchRank("電車難題：你會拉桿嗎？（老師補充的討論方向）", trolley)).toBe(1);
  });

  it("matching ignores case and punctuation", () => {
    expect(systemTopicMatchRank("ai應該有權利嗎", aiRights)).toBe(2);
    expect(systemTopicMatchRank("AI 應該有權利嗎", aiRights)).toBe(2);
  });

  it("the localized title matches directions in its own language", () => {
    const english = "The Trolley Problem: Would You Pull the Lever?";
    expect(systemTopicMatchRank("trolley problem", english)).toBe(1);
    expect(systemTopicMatchRank("the trolley problem", english)).toBe(1);
    expect(systemTopicMatchRank("el dilema del tranvía", english)).toBe(0);
  });

  it("directions that name nothing in the pool never match", () => {
    expect(systemTopicMatchRank("救生艇食人案", trolley)).toBe(0);
    expect(systemTopicMatchRank("契約", trolley)).toBe(0);
    expect(systemTopicMatchRank("trolley of doom and despair", trolley)).toBe(0);
  });

  it("directions shorter than two characters never match", () => {
    expect(systemTopicMatchRank("電", trolley)).toBe(0);
    expect(systemTopicMatchRank("?", trolley)).toBe(0);
    expect(systemTopicMatchRank("", trolley)).toBe(0);
  });
});
