import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { beforeAll, describe, expect, inject, it } from "vitest";
import { all, run } from "@socrates/lib/d1";

const migrations = inject("d1Migrations");
const before052 = migrations.filter((migration) => migration.name < "052");
const migration052 = migrations.filter((migration) => migration.name.startsWith("052"));

const AT = "2026-12-20T00:00:00.000Z";

async function insertUser(id: string, email: string | null, verifiedAt: string | null): Promise<void> {
  await run(
    env.DB,
    `INSERT INTO users (id, name, email, password_hash, email_verified_at, lang, created_at)
     VALUES ($id, $id, $email, $hash, $verified, 'zh', $at)`,
    { id, email, hash: email === null ? null : "hash", verified: verifiedAt, at: AT },
  );
}

async function linkGoogle(userId: string): Promise<void> {
  await run(
    env.DB,
    `INSERT INTO user_identities (provider, provider_user_id, user_id, email, created_at)
     VALUES ('google', $id, $id, NULL, $at)`,
    { id: userId, at: AT },
  );
}

async function stage(userId: string, email: string): Promise<void> {
  await run(env.DB, "UPDATE users SET pending_email = $email, pending_email_at = $at WHERE id = $id", {
    id: userId,
    email,
    at: AT,
  });
}

beforeAll(async () => {
  expect(migration052).toHaveLength(1);
  await applyD1Migrations(env.DB, before052);
  await insertUser("u_sso_unverified", "sso-unverified@example.com", null);
  await linkGoogle("u_sso_unverified");
  await insertUser("u_sso_only", null, null);
  await linkGoogle("u_sso_only");
  await insertUser("u_email_verified", "email-verified@example.com", AT);
  await stage("u_email_verified", "in-flight@example.com");
});

describe("migration 052: pending email bind (#942)", () => {
  it("before the migration a second account cannot stage an address that is already pending", async () => {
    await expect(stage("u_sso_only", "in-flight@example.com")).rejects.toThrow(/UNIQUE/);
  });

  it("keeps every row, including an in-flight pending change, and adds an empty staged-password column", async () => {
    await applyD1Migrations(env.DB, migration052);
    const rows = await all<{
      id: string;
      email: string | null;
      password_hash: string | null;
      pending_email: string | null;
      pending_password_hash: string | null;
    }>(env.DB, "SELECT id, email, password_hash, pending_email, pending_password_hash FROM users ORDER BY id");
    expect(rows).toEqual([
      {
        id: "u_email_verified",
        email: "email-verified@example.com",
        password_hash: "hash",
        pending_email: "in-flight@example.com",
        pending_password_hash: null,
      },
      { id: "u_sso_only", email: null, password_hash: null, pending_email: null, pending_password_hash: null },
      {
        id: "u_sso_unverified",
        email: "sso-unverified@example.com",
        password_hash: "hash",
        pending_email: null,
        pending_password_hash: null,
      },
    ]);
  });

  it("after the migration several accounts may stage the same pending address", async () => {
    await stage("u_sso_only", "in-flight@example.com");
    await run(env.DB, "UPDATE users SET pending_password_hash = 'staged' WHERE id = 'u_sso_only'");
    const rows = await all<{ id: string; pending_password_hash: string | null }>(
      env.DB,
      "SELECT id, pending_password_hash FROM users WHERE pending_email = 'in-flight@example.com' ORDER BY id",
    );
    expect(rows).toEqual([
      { id: "u_email_verified", pending_password_hash: null },
      { id: "u_sso_only", pending_password_hash: "staged" },
    ]);
  });
});
