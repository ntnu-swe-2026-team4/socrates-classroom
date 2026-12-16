import { vi } from "vitest";
import { b64url } from "@socrates/lib";

export interface RsaTestKey {
  kid: string;
  privateKey: CryptoKey;
  jwk: { kty: string; kid: string; n: string; e: string };
}

function isCryptoKeyPair(value: CryptoKey | CryptoKeyPair): value is CryptoKeyPair {
  return "privateKey" in value;
}

function isJsonWebKey(value: ArrayBuffer | JsonWebKey): value is JsonWebKey {
  return !(value instanceof ArrayBuffer);
}

export async function generateRsaKey(kid: string): Promise<RsaTestKey> {
  const generated = await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["sign", "verify"],
  );
  if (!isCryptoKeyPair(generated)) throw new Error("expected an RSA key pair");
  const exported = await crypto.subtle.exportKey("jwk", generated.publicKey);
  if (!isJsonWebKey(exported)) throw new Error("expected a JWK");
  return {
    kid,
    privateKey: generated.privateKey,
    jwk: { kty: exported.kty, kid, n: exported.n ?? "", e: exported.e ?? "" },
  };
}

export interface MintOptions {
  header?: Record<string, unknown>;
  claims: unknown;
  signingKey?: CryptoKey;
}

export async function mintIdToken(key: RsaTestKey, options: MintOptions): Promise<string> {
  const header = options.header ?? { alg: "RS256", kid: key.kid, typ: "JWT" };
  const headerPart = b64url(new TextEncoder().encode(JSON.stringify(header)));
  const payloadPart = b64url(new TextEncoder().encode(JSON.stringify(options.claims)));
  const signingInput = `${headerPart}.${payloadPart}`;
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    options.signingKey ?? key.privateKey,
    new TextEncoder().encode(signingInput),
  );
  return `${signingInput}.${b64url(new Uint8Array(signature))}`;
}

export function jwksResponse(keys: RsaTestKey[]): Response {
  return new Response(JSON.stringify({ keys: keys.map((key) => key.jwk) }), {
    headers: { "Cache-Control": "max-age=3600" },
  });
}

export function googleIdClaims(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  const nowSeconds = Math.floor(Date.now() / 1000);
  return {
    iss: "https://accounts.google.com",
    aud: "web-client-id",
    exp: nowSeconds + 300,
    iat: nowSeconds - 5,
    nonce: "nonce-value",
    sub: "google-sub-9",
    email: "user@example.com",
    email_verified: true,
    name: "User",
    ...overrides,
  };
}

export type FetchHandler = (url: string) => Response | Promise<Response>;

export function stubFetch(handler: FetchHandler): { calls: string[] } {
  const calls: string[] = [];
  vi.stubGlobal("fetch", async (input: unknown) => {
    const url = String(input);
    calls.push(url);
    return handler(url);
  });
  return { calls };
}

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return [...new Uint8Array(mac)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
