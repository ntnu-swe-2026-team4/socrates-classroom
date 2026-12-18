import { ZxcvbnFactory, type MatchExtended, type ZxcvbnResult } from "@zxcvbn-ts/core";
import { adjacencyGraphs, dictionary } from "@zxcvbn-ts/language-common";
import { PASSWORD_MAX } from "@socrates/contract";
import { fail, sha1Hex } from "@socrates/lib";

const ZXCVBN_MIN_SCORE = 3;
const PERSONAL_TOKEN_MIN = 3;
const HIBP_RANGE_URL = "https://api.pwnedpasswords.com/range/";
const HIBP_TIMEOUT_MS = 3_000;
const HIBP_USER_AGENT = "socrates-classroom";

export interface PasswordCheckInput {
  password: string;
  email?: string | null;
  name?: string | null;
}

export type PasswordVerdict = { kind: "accepted" } | { kind: "weak" } | { kind: "pwned" };

let zxcvbn: ZxcvbnFactory | null = null;

function zxcvbnOf(): ZxcvbnFactory {
  zxcvbn ??= new ZxcvbnFactory({ graphs: adjacencyGraphs, dictionary, maxLength: PASSWORD_MAX });
  return zxcvbn;
}

export function userInputsOf(email: string | null | undefined, name: string | null | undefined): string[] {
  const local = email?.split("@")[0] ?? "";
  const tokens = [
    email ?? "",
    local,
    ...local.split(/[._+-]/),
    name?.trim().replace(/\s+/g, " ") ?? "",
    ...(name?.trim().split(/\s+/) ?? []),
  ];
  return [
    ...new Set(tokens.map((token) => token.trim().toLowerCase()).filter((token) => token.length >= PERSONAL_TOKEN_MIN)),
  ];
}

function isPersonalMatch(match: MatchExtended): boolean {
  if (match.pattern !== "dictionary" && match.pattern !== "wordSequence") return false;
  return match.dictionaryName === "userInputs" && match.token.length >= PERSONAL_TOKEN_MIN;
}

export function isGuessable(result: ZxcvbnResult): boolean {
  return result.score < ZXCVBN_MIN_SCORE || result.sequence.some(isPersonalMatch);
}

async function hasPwnedHit(password: string, fetchFn: typeof fetch): Promise<boolean | null> {
  try {
    const digest = await sha1Hex(password);
    const suffix = digest.slice(5).toUpperCase();
    const response = await fetchFn(`${HIBP_RANGE_URL}${digest.slice(0, 5).toUpperCase()}`, {
      signal: AbortSignal.timeout(HIBP_TIMEOUT_MS),
      headers: { "Add-Padding": "true", "User-Agent": HIBP_USER_AGENT },
    });
    if (!response.ok) {
      console.warn("[auth] pwned password check skipped: HIBP status", response.status);
      return null;
    }
    const body = await response.text();
    return body.split(/\r?\n/).some((line) => {
      const [hit = "", count = ""] = line.split(":");
      return hit.toUpperCase() === suffix && Number.parseInt(count, 10) > 0;
    });
  } catch (error) {
    console.warn("[auth] pwned password check skipped:", error instanceof Error ? error.message : typeof error);
    return null;
  }
}

export async function checkPassword(
  input: PasswordCheckInput,
  fetchFn: typeof fetch = fetch,
): Promise<PasswordVerdict> {
  const result = zxcvbnOf().check(input.password, userInputsOf(input.email, input.name));
  if (isGuessable(result)) return { kind: "weak" };
  return (await hasPwnedHit(input.password, fetchFn)) ? { kind: "pwned" } : { kind: "accepted" };
}

export async function enforcePasswordPolicy(input: PasswordCheckInput): Promise<void> {
  const verdict = await checkPassword(input);
  if (verdict.kind === "weak") fail(422, "weak_password");
  if (verdict.kind === "pwned") fail(422, "common_password");
}
