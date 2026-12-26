import { ApiError, noLimit, perCaller, perIp, perUser } from "@socrates/contract";
import { describe, expect, it } from "vitest";
import { enforceRestRateLimit, type RateLimiterBindings, type RateLimiterStub } from "../src/http";

interface RecordedCall {
  readonly key?: string;
  readonly limit: number;
  readonly windowMs: number;
}

function recordingLimiter(allowed: boolean): {
  bindings: RateLimiterBindings;
  keyed: RecordedCall[];
  byIp: RecordedCall[];
} {
  const keyed: RecordedCall[] = [];
  const byIp: RecordedCall[] = [];
  const stub: RateLimiterStub = {
    allow: async (limit, windowMs) => {
      byIp.push({ limit, windowMs });
      return allowed;
    },
    allowKey: async (key, limit, windowMs) => {
      keyed.push({ key, limit, windowMs });
      return allowed;
    },
    gate: async () => ({ kind: "allowed", token: 1 }),
    release: async () => {},
    clear: async () => {},
  };
  const bindings: RateLimiterBindings = {
    RateLimiter: {
      idFromName: (name) => ({
        name,
        toString: () => name,
        equals: (other) => other.name === name,
      }),
      get: () => stub,
    },
  };
  return { bindings, keyed, byIp };
}

const SIGNED_IN = { kind: "ok", user: { id: "u_1" } };
const ANONYMOUS = { kind: "anonymous" };

describe("enforceRestRateLimit perCaller", () => {
  it("charges the caller identity, not the IP or the user record", async () => {
    const { bindings, keyed, byIp } = recordingLimiter(true);
    await enforceRestRateLimit(bindings, ANONYMOUS, "203.0.113.9", perCaller("stt", 20), async () => "guest:g_9");
    expect(keyed).toEqual([{ key: expect.any(String), limit: 20, windowMs: 60_000 }]);
    expect(byIp).toEqual([]);
  });

  it("rejects with rate_limited once the caller budget is exhausted", async () => {
    const { bindings } = recordingLimiter(false);
    const rejected = enforceRestRateLimit(
      bindings,
      SIGNED_IN,
      "203.0.113.9",
      perCaller("stt", 20),
      async () => "user:u_1",
    );
    await expect(rejected).rejects.toBeInstanceOf(ApiError);
    await expect(rejected).rejects.toMatchObject({ status: 429, code: "rate_limited" });
  });

  it("fails loudly when a perCaller policy is enforced without a caller resolver", async () => {
    const { bindings, keyed } = recordingLimiter(true);
    const untyped = Reflect.apply(enforceRestRateLimit, undefined, [
      bindings,
      SIGNED_IN,
      "203.0.113.9",
      perCaller("stt", 20),
    ]);
    await expect(untyped).rejects.toThrow(/perCaller.*stt|stt.*perCaller/);
    expect(keyed).toEqual([]);
  });

  it("stays fail-open when the resolver cannot identify an anonymous caller", async () => {
    const { bindings, keyed } = recordingLimiter(false);
    await expect(
      enforceRestRateLimit(bindings, ANONYMOUS, "203.0.113.9", perCaller("stt", 20), async () => undefined),
    ).resolves.toBeUndefined();
    expect(keyed).toEqual([]);
  });
});

describe("enforceRestRateLimit unchanged policies", () => {
  it("still no-ops for noLimit", async () => {
    const { bindings, keyed, byIp } = recordingLimiter(false);
    await expect(
      enforceRestRateLimit(bindings, SIGNED_IN, "203.0.113.9", noLimit("public read")),
    ).resolves.toBeUndefined();
    expect(keyed).toEqual([]);
    expect(byIp).toEqual([]);
  });

  it("still charges the connecting IP for perIp", async () => {
    const { bindings, byIp } = recordingLimiter(true);
    await enforceRestRateLimit(bindings, ANONYMOUS, "203.0.113.9", perIp("oauth", 30));
    expect(byIp).toEqual([{ limit: 30, windowMs: 60_000 }]);
  });

  it("still charges the user record for perUser", async () => {
    const { bindings, keyed } = recordingLimiter(true);
    await enforceRestRateLimit(bindings, SIGNED_IN, "203.0.113.9", perUser("me", 10));
    expect(keyed).toEqual([{ key: expect.any(String), limit: 10, windowMs: 60_000 }]);
  });
});
