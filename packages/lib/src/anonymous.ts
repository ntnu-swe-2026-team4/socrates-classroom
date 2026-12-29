import type { Lang, User } from "@socrates/contract";
import { batch, one, run, type Db } from "./d1";
import { newId } from "./http";
import { startSession, type CookieScope, type CookieSink } from "./session";

export const ANONYMOUS_ACCOUNT_TTL_DAYS = 7;
export const ANONYMOUS_ACCOUNT_TTL_MS = ANONYMOUS_ACCOUNT_TTL_DAYS * 24 * 60 * 60 * 1000;

const ANONYMOUS_NAMES: Record<Lang, string> = {
  zh: "訪客",
  en: "Guest",
  es: "Invitado",
  ja: "ゲスト",
};

export function anonymousNameOf(lang: Lang): string {
  return ANONYMOUS_NAMES[lang];
}

export function anonymousExpiresAt(now = Date.now()): number {
  return now + ANONYMOUS_ACCOUNT_TTL_MS;
}

export interface AnonymousAccount {
  readonly id: string;
  readonly name: string;
  readonly expiresAt: number;
}

export async function createAnonymousAccount(
  db: Db,
  input: { name: string; lang: Lang; now?: number },
): Promise<AnonymousAccount> {
  const now = input.now ?? Date.now();
  const id = newId("u_");
  const expiresAt = anonymousExpiresAt(now);
  await run(
    db,
    `INSERT INTO users (id, name, lang, created_at, is_anonymous, anonymous_expires_at)
     VALUES ($id, $name, $lang, $at, 1, $expires)`,
    { id, name: input.name, lang: input.lang, at: new Date(now).toISOString(), expires: expiresAt },
  );
  return { id, name: input.name, expiresAt };
}

export function anonymousUserOf(account: AnonymousAccount): User {
  return {
    id: account.id,
    name: account.name,
    isAdmin: false,
    emailVerified: true,
    isAnonymous: true,
  };
}

export async function startAnonymousAccountSession(
  db: Db,
  scope: CookieScope,
  sink: CookieSink,
  input: { name: string; lang: Lang; now?: number },
): Promise<{ user: User; expiresAt: number }> {
  const account = await createAnonymousAccount(db, input);
  const user = anonymousUserOf(account);
  const started = await startSession(db, scope, sink, user);
  if (started.kind === "user_missing") throw new Error("anonymous account was not created");
  return { user, expiresAt: account.expiresAt };
}

export async function anonymousExpiryOf(db: Db, userId: string): Promise<number | null> {
  const row = await one<{ is_anonymous: number; anonymous_expires_at: number | null }>(
    db,
    "SELECT is_anonymous, anonymous_expires_at FROM users WHERE id = $id",
    { id: userId },
  );
  return row?.is_anonymous === 1 ? row.anonymous_expires_at : null;
}

export async function isAnonymousUser(db: Db, userId: string): Promise<boolean> {
  const row = await one<{ is_anonymous: number }>(db, "SELECT is_anonymous FROM users WHERE id = $id", {
    id: userId,
  });
  return row?.is_anonymous === 1;
}

export async function sweepExpiredAnonymousAccounts(db: Db, now = Date.now()): Promise<number> {
  const expired = `is_anonymous = 1 AND anonymous_expires_at IS NOT NULL AND anonymous_expires_at <= $now
    AND NOT EXISTS (SELECT 1 FROM classrooms WHERE teacher_id = users.id)`;
  const results = await batch(db, [
    {
      sql: `UPDATE activity_participants SET user_id = NULL
            WHERE user_id IN (SELECT id FROM users WHERE ${expired})`,
      params: { now },
    },
    {
      sql: `DELETE FROM users WHERE id IN (SELECT id FROM users WHERE ${expired})`,
      params: { now },
    },
  ]);
  return results[1]?.meta.changes ?? 0;
}
