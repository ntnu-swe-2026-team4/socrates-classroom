import { describe, expect, it } from "vitest";
import { PreferencesPatchSchema, sanitizePreferences } from "../src/index";

describe("dialogue guidance preference", () => {
  it.each(["absolutist", "multiplist", "evaluativist"])("keeps the explicit %s choice", (dialogueGuidance) => {
    const choice = { dialogueGuidance };
    expect(PreferencesPatchSchema.safeParse(choice).success).toBe(true);
    expect(sanitizePreferences(choice)).toEqual({ preferences: choice, dirty: false });
  });

  it("rejects unknown values and leaves new accounts unselected", () => {
    expect(PreferencesPatchSchema.safeParse({ dialogueGuidance: "automatic" }).success).toBe(false);
    expect(sanitizePreferences({})).toEqual({ preferences: {}, dirty: false });
    expect(sanitizePreferences({ theme: "dark", dialogueGuidance: "automatic" })).toEqual({
      preferences: { theme: "dark" },
      dirty: true,
    });
  });
});
