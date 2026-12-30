import type { Lang, User } from "@socrates/contract";
import { all, batch, one, run, type Db } from "./d1";
import { newId } from "./http";
import { startSession, type CookieScope, type CookieSink } from "./session";

export const ANONYMOUS_ACCOUNT_TTL_DAYS = 7;
export const ANONYMOUS_ACCOUNT_TTL_MS = ANONYMOUS_ACCOUNT_TTL_DAYS * 24 * 60 * 60 * 1000;

const ANONYMOUS_NAMES: Record<Lang, string> = {
  zh: "訪客",
  en: "Guest",
  es: "Invitado",
  ja: "ゲスト",
  de: "Gast",
  fr: "Invité",
  pt: "Convidado",
  ko: "게스트",
  th: "ผู้เยี่ยมชม",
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

const EXPIRED_ANONYMOUS_SQL = `is_anonymous = 1 AND anonymous_expires_at IS NOT NULL AND anonymous_expires_at <= $now
  AND NOT EXISTS (SELECT 1 FROM classrooms WHERE teacher_id = users.id)`;

export interface AccountStanding {
  readonly active: boolean;
  readonly byokOwner: boolean;
}

export async function accountStandingOf(db: Db, userId: string, now = Date.now()): Promise<AccountStanding> {
  const row = await one<{ is_anonymous: number; anonymous_expires_at: number | null; disabled_at: string | null }>(
    db,
    "SELECT is_anonymous, anonymous_expires_at, disabled_at FROM users WHERE id = $id",
    { id: userId },
  );
  if (!row || row.disabled_at !== null) return { active: false, byokOwner: false };
  const anonymous = row.is_anonymous === 1;
  const expiresAt = row.anonymous_expires_at;
  if (anonymous && expiresAt === null) return { active: false, byokOwner: false };
  if (expiresAt !== null && expiresAt <= now) return { active: false, byokOwner: false };
  return { active: true, byokOwner: !anonymous };
}

export async function expiredAnonymousAccountIds(db: Db, now = Date.now()): Promise<string[]> {
  const rows = await all<{ id: string }>(db, `SELECT id FROM users WHERE ${EXPIRED_ANONYMOUS_SQL}`, { now });
  return rows.map((row) => row.id);
}

export async function sweepExpiredAnonymousAccounts(db: Db, now = Date.now()): Promise<string[]> {
  const results = await batch<{ id: string }>(db, [
    {
      sql: `UPDATE activity_participants SET user_id = NULL
            WHERE user_id IN (SELECT id FROM users WHERE ${EXPIRED_ANONYMOUS_SQL})`,
      params: { now },
    },
    {
      sql: `DELETE FROM users WHERE ${EXPIRED_ANONYMOUS_SQL} RETURNING id`,
      params: { now },
    },
  ]);
  return (results[1]?.results ?? []).map((row) => row.id);
}
