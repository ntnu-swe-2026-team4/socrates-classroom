import { type MockInstance, describe, expect, it, vi } from "vitest";
import { DUMMY_HASH, hashPassword, verifyPassword } from "../src/session";

const PLATFORM_MAX_PBKDF2_ITERATIONS = 100_000;

function deriveCost(derive: MockInstance): { name: string; iterations: number; hash: string; length: number } {
  const call = derive.mock.calls.at(-1);
  if (!call) throw new Error("deriveBits was not called");
  const params = call[0];
  if (typeof params === "string") throw new Error("PBKDF2 algorithm must be an object");
  const { name, iterations, hash } = params;
  if (typeof iterations !== "number") throw new Error("iterations must be a number");
  if (typeof hash !== "string") throw new Error("hash must be a string");
  const length = call[2];
  if (typeof length !== "number") throw new Error("length must be a number");
  return { name, iterations, hash, length };
}

describe("hashPassword record shape", () => {
  it("emits a self-describing pbkdf2 record at the platform maximum iteration count", async () => {
    const stored = await hashPassword("shape-probe-pass");
    const [scheme, iterations, salt, hash] = stored.split("$");
    expect(scheme).toBe("pbkdf2");
    expect(Number(iterations)).toBe(PLATFORM_MAX_PBKDF2_ITERATIONS);
    expect(salt).toHaveLength(22);
    expect(hash).toHaveLength(43);
  });

  it("uses a fresh random salt per hash so equal passwords never collide", async () => {
    const first = await hashPassword("same-password");
    const second = await hashPassword("same-password");
    expect(first).not.toBe(second);
  });
});

describe("DUMMY_HASH anti-timing path", () => {
  it("carries the exact shape of a real stored hash so it walks the same verify branch", async () => {
    const [dScheme = "", dIterations = "", dSalt = "", dHash = ""] = DUMMY_HASH.split("$");
    const [rScheme = "", rIterations = "", rSalt = "", rHash = ""] = (await hashPassword("shape-parity-pass")).split(
      "$",
    );
    expect(dScheme).toBe(rScheme);
    expect(Number(dIterations)).toBe(Number(rIterations));
    expect(dSalt).toHaveLength(rSalt.length);
    expect(dHash).toHaveLength(rHash.length);
  });

  it("runs a full PBKDF2 derivation at the platform maximum for missing accounts instead of short-circuiting", async () => {
    const derive = vi.spyOn(crypto.subtle, "deriveBits");
    try {
      expect(await verifyPassword("timing-probe-pass", DUMMY_HASH)).toBe(false);
      const { name, iterations, hash, length } = deriveCost(derive);
      expect(name).toBe("PBKDF2");
      expect(iterations).toBe(PLATFORM_MAX_PBKDF2_ITERATIONS);
      expect(hash).toBe("SHA-256");
      expect(length).toBe(256);
    } finally {
      derive.mockRestore();
    }
  });

  it("matches the real-hash cost profile: dummy and genuine verifies trigger identical derive calls", async () => {
    const stored = await hashPassword("cost-parity-pass");
    const derive = vi.spyOn(crypto.subtle, "deriveBits");
    try {
      await verifyPassword("cost-parity-pass", stored);
      const real = deriveCost(derive);
      expect(derive).toHaveBeenCalledTimes(1);
      derive.mockClear();
      await verifyPassword("timing-probe-pass", DUMMY_HASH);
      const dummy = deriveCost(derive);
      expect(derive).toHaveBeenCalledTimes(1);
      expect(dummy.name).toBe(real.name);
      expect(dummy.iterations).toBe(real.iterations);
      expect(dummy.hash).toBe(real.hash);
      expect(dummy.length).toBe(real.length);
    } finally {
      derive.mockRestore();
    }
  });
});
