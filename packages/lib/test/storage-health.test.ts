import { describe, expect, it } from "vitest";
import {
  D1_LIMIT_BYTES,
  STORAGE_CRITICAL_RATIO,
  STORAGE_WARNING_RATIO,
  storageStateOf,
} from "@socrates/lib/storage-health";

describe("storageStateOf (D1 size trigger bands)", () => {
  it("stays ok below the warning band", () => {
    expect(storageStateOf(0, D1_LIMIT_BYTES)).toBe("ok");
    expect(storageStateOf(D1_LIMIT_BYTES * (STORAGE_WARNING_RATIO - 0.01), D1_LIMIT_BYTES)).toBe("ok");
  });

  it("flips to warning at the warning band, boundary inclusive", () => {
    expect(storageStateOf(D1_LIMIT_BYTES * STORAGE_WARNING_RATIO, D1_LIMIT_BYTES)).toBe("warning");
    expect(storageStateOf(D1_LIMIT_BYTES * (STORAGE_CRITICAL_RATIO - 0.01), D1_LIMIT_BYTES)).toBe("warning");
  });

  it("flips to critical at the critical band, boundary inclusive", () => {
    expect(storageStateOf(D1_LIMIT_BYTES * STORAGE_CRITICAL_RATIO, D1_LIMIT_BYTES)).toBe("critical");
    expect(storageStateOf(D1_LIMIT_BYTES, D1_LIMIT_BYTES)).toBe("critical");
  });

  it("keeps the bands ordered and the paid-tier cap at 10 GB decimal", () => {
    expect(STORAGE_WARNING_RATIO).toBeLessThan(STORAGE_CRITICAL_RATIO);
    expect(D1_LIMIT_BYTES).toBe(10_000_000_000);
  });
});
