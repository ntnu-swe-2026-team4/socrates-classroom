import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@socrates/contract";
import { sha1Hex } from "@socrates/lib";
import { checkPassword, enforcePasswordPolicy, isGuessable, userInputsOf } from "../src/password-policy";
import { ZxcvbnFactory } from "@zxcvbn-ts/core";
import { adjacencyGraphs, dictionary } from "@zxcvbn-ts/language-common";

const DICWARE_WORDS = ["correct", "horse", "battery", "staple", "rustproof", "forgiving", "unzipped", "accent"];

const STRONG_PASSWORD = "Zx7q-Mw4v-Nt8k-Pp2b";

const reject = (suffix: string, count = 3): typeof fetch =>
  vi.fn(
    async () => new Response(`${suffix.toUpperCase()}:${count}\r\n00000PADDED0FAKE0HASH0NOP0MATCH:0`, { status: 200 }),
  );

const miss = (): typeof fetch =>
  vi.fn(async () => new Response("0018A45C4D1DEF81644B54AB7F969B88D65:1\r\n", { status: 200 }));

const outage = (): typeof fetch => vi.fn(async () => new Response("upstream exploded", { status: 500 }));

const networkError = (): typeof fetch =>
  vi.fn(async () => {
    throw new TypeError("fetch failed");
  });

const pwnedResponseFor = async (password: string, count = 5): Promise<typeof fetch> => {
  const digest = await sha1Hex(password);
  return vi.fn(async () => new Response(`${digest.slice(5).toUpperCase()}:${count}\r\n`, { status: 200 }));
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("userInputsOf", () => {
  it("collects the email, its local parts, and the name words, lowercased and deduped", () => {
    expect(userInputsOf("Xiao.Ming-Wang@Socrates.TW", "  Wang   Xiao-Ming ")).toEqual([
      "xiao.ming-wang@socrates.tw",
      "xiao.ming-wang",
      "xiao",
      "ming",
      "wang",
      "wang xiao-ming",
      "xiao-ming",
    ]);
  });

  it("tolerates missing email or name", () => {
    expect(userInputsOf(null, null)).toEqual([]);
    expect(userInputsOf("hsu@socrates.tw", null)).toEqual(["hsu@socrates.tw", "hsu"]);
    expect(userInputsOf(null, "王小明")).toEqual(["王小明"]);
  });

  it("drops one- and two-character tokens so coincidental matches never enter zxcvbn", () => {
    expect(userInputsOf("al@x.io", "Al Bo")).toEqual(["al@x.io", "al bo"]);
  });
});

describe("checkPassword", () => {
  it("rejects 15+ character weak patterns without querying HIBP", async () => {
    const fetchFn = miss();
    for (const password of [
      "aaaaaaaaaaaaaaa",
      "123456781234567",
      "passwordpassword",
      "qwertyuiopasdfghjkl",
      "password1234567890",
      "abcabcabcabcabcabcabc",
    ]) {
      expect(await checkPassword({ password }, fetchFn)).toEqual({ kind: "weak" });
    }
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("rejects passwords built around the signup email or name (context-specific)", async () => {
    const fetchFn = miss();
    expect(
      await checkPassword(
        { password: "xiaomingwang2026!!", email: "xiaoming.wang@socrates.tw", name: "王小明" },
        fetchFn,
      ),
    ).toEqual({ kind: "weak" });
    expect(await checkPassword({ password: "abchsudefghijklmn", email: "hsu@socrates.tw" }, fetchFn)).toEqual({
      kind: "weak",
    });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("accepts a diceware-style passphrase assembled from the diceware wordlist", async () => {
    expect(await checkPassword({ password: DICWARE_WORDS.join("-") }, miss())).toEqual({ kind: "accepted" });
  });

  it("accepts a random strong password when HIBP misses", async () => {
    expect(await checkPassword({ password: STRONG_PASSWORD }, miss())).toEqual({ kind: "accepted" });
  });

  it("rejects with pwned when the exact SHA-1 suffix hits with a positive count", async () => {
    const leaked = "Zk9$wQ3vLp7#tR5mYd2&Hx4";
    expect(await checkPassword({ password: leaked }, await pwnedResponseFor(leaked, 77))).toEqual({ kind: "pwned" });
  });

  it("ignores padded entries and only matches the exact suffix", async () => {
    const fetchFn = reject("0018A45C4D1DEF81644B54AB7F969B88D65", 0);
    expect(await checkPassword({ password: STRONG_PASSWORD }, fetchFn)).toEqual({ kind: "accepted" });
    expect(fetchFn).toHaveBeenCalledTimes(1);
    const [url, init] = vi.mocked(fetchFn).mock.calls[0] ?? [];
    expect(url).toMatch(/^https:\/\/api\.pwnedpasswords\.com\/range\/[0-9A-F]{5}$/);
    expect(init?.headers).toMatchObject({ "Add-Padding": "true" });
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it("accepts an exact suffix hit whose count is zero (HIBP padding rows)", async () => {
    const fetchFn = await pwnedResponseFor(STRONG_PASSWORD, 0);
    expect(await checkPassword({ password: STRONG_PASSWORD }, fetchFn)).toEqual({ kind: "accepted" });
  });

  it("fails open when HIBP returns a non-200 response or the request throws", async () => {
    expect(await checkPassword({ password: STRONG_PASSWORD }, outage())).toEqual({ kind: "accepted" });
    expect(await checkPassword({ password: STRONG_PASSWORD }, networkError())).toEqual({ kind: "accepted" });
  });

  it("rejects weak patterns even while HIBP is unreachable", async () => {
    expect(await checkPassword({ password: "aaaaaaaaaaaaaaa" }, networkError())).toEqual({ kind: "weak" });
  });
});

describe("isGuessable", () => {
  const result = (password: string, userInputs: string[] = []) =>
    new ZxcvbnFactory({ graphs: adjacencyGraphs, dictionary, maxLength: 128 }).check(password, userInputs);

  it("rejects the sub-threshold score and sub-3-char personal tokens are exempt", () => {
    expect(isGuessable(result("aaaaaaaaaaaaaaa"))).toBe(true);
    expect(isGuessable(result("123456781234567"))).toBe(true);
    expect(isGuessable(result("passwordpassword"))).toBe(true);
    expect(isGuessable(result("qwertyuiopasdfghjkl"))).toBe(true);
    expect(isGuessable(result(STRONG_PASSWORD))).toBe(false);
    expect(isGuessable(result(DICWARE_WORDS.join("-")))).toBe(false);
  });

  it("rejects 3+ character personal tokens regardless of the overall score", () => {
    expect(isGuessable(result("xiaomingwang2026!!", ["xiao", "ming", "wang", "王小明"]))).toBe(true);
    expect(isGuessable(result("abhsude12Xk9#", ["hsu"]))).toBe(true);
    expect(isGuessable(result("abhsude12Xk9#", ["hu"]))).toBe(false);
  });
});

describe("enforcePasswordPolicy", () => {
  it("throws 422 weak_password for guessable patterns", async () => {
    const error = await enforcePasswordPolicy({ password: "passwordpassword" }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 422, code: "weak_password" });
  });

  it("throws 422 common_password for leaked passwords", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(await pwnedResponseFor(STRONG_PASSWORD, 2));
    const error = await enforcePasswordPolicy({ password: STRONG_PASSWORD }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 422, code: "common_password" });
  });

  it("passes silently for a strong passphrase", async () => {
    await expect(enforcePasswordPolicy({ password: DICWARE_WORDS.join("-") })).resolves.toBeUndefined();
  });
});

describe("zxcvbn check budget", () => {
  it("keeps every check far below the request CPU budget", async () => {
    const samples = [
      ...Array.from({ length: 8 }, (_, index) => `Zx${index}q-Mw4v-Nt8k-Pp2b-${index}`),
      DICWARE_WORDS.join("-"),
      STRONG_PASSWORD.repeat(2),
      STRONG_PASSWORD.repeat(7).slice(0, 128),
    ];
    const start = performance.now();
    for (const password of samples) {
      const verdict = await checkPassword({ password }, miss());
      expect(verdict.kind).toBe("accepted");
    }
    expect(performance.now() - start).toBeLessThan(samples.length * 50);
  });
});
