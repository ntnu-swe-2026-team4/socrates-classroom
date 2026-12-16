# Password hashing parameter trade-offs (PBKDF2-SHA256 100k vs the OWASP baseline)

Implementation SSOT: `packages/lib/src/session.ts` (`hashPassword` / `verifyPassword` / `DUMMY_HASH`). This is the project's only security parameter known to sit below the OWASP recommended baseline — disclosed and argued here deliberately instead of waiting to be challenged. Quotable as-is for the Final Report Security chapter.

## Current state vs the OWASP baseline

- Implementation: WebCrypto `PBKDF2-HMAC-SHA256`, 100,000 iterations, a fresh 16-byte random salt per hash, 256-bit derive, `timingSafeEqual` constant-time comparison. The stored format `pbkdf2$<iterations>$<salt>$<hash>` self-describes every parameter.
- OWASP Password Storage Cheat Sheet baseline: Argon2id first for new systems (`m=19 MiB, t=2, p=1`, memory-hard, GPU-resistant); scrypt (`N=2^17, r=8, p=1`) is the fallback when Argon2id is unavailable; PBKDF2-HMAC-SHA256 at 600,000 iterations is the cheat sheet's FIPS-140 compliance option. This project uses PBKDF2-HMAC-SHA256 at 100,000 — below that figure.

## Why not 600k: the Workers platform hard cap

- workerd enforces a hard iteration cap on WebCrypto PBKDF2: `DEFAULT_MAX_PBKDF2_ITERATIONS = 100'000` (`workerd/src/workerd/io/limit-enforcer.h`, verified 2026-12-14); exceeding it throws `Pbkdf2 failed: iteration counts above 100000 are not supported`. On the Workers native WebCrypto path, 600k is not a performance trade-off but outright unavailable — 100k is the platform maximum, and `hashPassword` MUST NOT request more.
- CPU-side evidence: the Workers Free plan caps request CPU at 10 ms; community production measurements via `wrangler tail` put a 100k-iteration verification around 20 ms CPU (PaceStreak, 2026-10-21); local Node reference measurements (2026-12-14, OpenSSL-backed WebCrypto) give 100k ≈ 10 ms and 600k ≈ 58 ms. 600k would need Workers Paid and would still be blocked by the workerd cap.

## Why not Argon2id or scrypt

- Argon2id has no native Workers WebCrypto support; adopting it means pulling in a third-party WASM implementation (bundle size, supply-chain review, no FIPS validation), and its 19 MiB memory cost lands inside the 128 MB isolate on every verification. OWASP's fallback where Argon2id is unavailable is scrypt, and its PBKDF2-HMAC-SHA256 recommendation is the FIPS-140 compliance option — but Workers WebCrypto exposes neither Argon2id nor scrypt natively, so PBKDF2-HMAC-SHA256 is the only cheat-sheet option that runs natively on Workers.
- scrypt's OWASP minimum parameters (`N=2^17, r=8, p=1`) need 128 MiB per hash, hugging the 128 MB Workers isolate memory limit — not viable on a multi-tenant request path regardless of implementation route (workerd additionally caps scrypt cost at 2^20).

## Mitigating factors

1. Sessions are HMAC cookie sessions (purpose-secret signed); the password hash never feeds session key material — a D1 dump without `AUTH_SECRET` cannot forge sessions.
2. PBKDF2 runs only on the local password verification paths (login, reauth, email+password binding, password reset), never per request. Both endpoints declare central RestMeta IP limits (`perIp("login", 30)` / `perIp("password-forgot", 5)` in `packages/contract/src/orpc/contract/auth.ts`) that the server enforces from the contract metadata before the handler runs (`enforceRestRateLimit`, `apps/server/src/orpc.ts`); beyond that, `login` wraps its DB lookup + PBKDF2 in per-email failure rate limiting (`failLimitedByEnv`, 10 failures / 15 min), while `passwordForgot`'s per-account cooldown (`allowIdentifierByEnv`) runs after the DB lookup and only when the account exists, gating mail dispatch rather than hash work (`packages/auth/src/orpc/handlers.ts`).
3. `verifyPassword` enforces the `MIN_PBKDF2_ITERATIONS` floor (#589): stored hashes below 100k iterations are rejected outright rather than silently accepted, making downgraded hashes unrepresentable.
4. The stored format self-describes its iteration count and `verifyPassword` honors it per record, preserving a non-breaking migration path to more iterations or a different algorithm if the platform cap is ever lifted (the OWASP work-factor upgrade pattern).

## Anti-timing enumeration (dummy hash assessment, #756)

When the account does not exist, `POST /auth/login` runs `verifyPassword(input.password, row?.password_hash ?? DUMMY_HASH)` before answering `401 unauthorized` — the dummy hash is shape-identical to a real stored hash (same scheme, same 100k iterations, same field lengths), so existing and missing emails cost the same and there is no short-circuit timing side channel. `POST /auth/password/forgot` takes a different, equally opaque route: it binds `account?.password_hash ?? DUMMY_HASH` into the signed reset token via `passwordResetBinding` string concatenation (`packages/lib/src/session.ts` — no PBKDF2, no `verifyPassword`), defers mail dispatch to `waitUntil`, and returns the same opaque success response whether or not the account exists, so account existence is not revealed. The dummy-hash guarantee is test-backed:

- `packages/lib/test/session-password.test.ts`: asserts `DUMMY_HASH` is field-for-field isomorphic to a real hash, and uses a spy to prove the dummy path performs one full PBKDF2 derivation (100,000 iterations, SHA-256, 256 bits) with derive-call parameters identical to real verification.
- `apps/server/tests/session-state.test.ts`: `verifyPassword` rejects `DUMMY_HASH` itself and stored hashes below the floor (#589 iteration floor).

Known unrepresentable state: `verifyPassword` accepts iteration counts above the platform cap inside a stored hash (e.g. 600k), which would throw on workerd as a 500. The sole writer, `hashPassword`, fixes the count at 100k, so no reachable path produces it; revisit together with any future platform cap increase.
