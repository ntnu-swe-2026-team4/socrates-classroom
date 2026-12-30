import { describe, expect, it } from "vitest";
import { byCodeUnit, FLAGGABLE_VIOLATION_TYPES, VIOLATION_TYPES } from "@socrates/contract";
import { VIOLATION_BADGE_CLASS, VIOLATION_LABEL_KEYS, VIOLATION_SEVERITY, violationSeverityOf } from "@/lib/violation";

describe("violation taxonomy labels and emphasis", () => {
  it("maps every canonical category to a label key and severity", () => {
    expect(Object.keys(VIOLATION_LABEL_KEYS).toSorted(byCodeUnit)).toEqual([...VIOLATION_TYPES].toSorted(byCodeUnit));
    expect(Object.keys(VIOLATION_SEVERITY).toSorted(byCodeUnit)).toEqual([...VIOLATION_TYPES].toSorted(byCodeUnit));
    for (const type of VIOLATION_TYPES) {
      const severity = VIOLATION_SEVERITY[type];
      expect(VIOLATION_BADGE_CLASS[severity].length).toBeGreaterThan(0);
    }
  });

  it("marks harassment/hate and unsafe content severe and self-harm as care-priority", () => {
    expect(VIOLATION_SEVERITY.harassment_hate).toBe("severe");
    expect(VIOLATION_SEVERITY.unsafe_content).toBe("severe");
    expect(VIOLATION_SEVERITY.self_harm).toBe("care");
    for (const type of ["on_topic", "off_topic", "injection", "profanity"] as const) {
      expect(VIOLATION_SEVERITY[type]).toBe("standard");
    }
  });

  it("computes the highest flag severity for a student", () => {
    expect(violationSeverityOf(null)).toBeNull();
    expect(violationSeverityOf([])).toBeNull();
    expect(violationSeverityOf([{ id: "1", type: "off_topic" }])).toBe("standard");
    expect(violationSeverityOf([{ id: "1", type: "self_harm" }])).toBe("care");
    expect(
      violationSeverityOf([
        { id: "1", type: "off_topic" },
        { id: "2", type: "self_harm" },
      ]),
    ).toBe("care");
    expect(
      violationSeverityOf([
        { id: "1", type: "self_harm" },
        { id: "2", type: "harassment_hate" },
      ]),
    ).toBe("severe");
  });

  it("covers every flaggable category with a severity", () => {
    for (const type of FLAGGABLE_VIOLATION_TYPES) {
      expect(VIOLATION_SEVERITY[type]).toBeDefined();
      expect(VIOLATION_LABEL_KEYS[type]).toBeDefined();
    }
  });
});
