import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { beforeAll, describe, expect, test } from "vitest";
import { inject } from "vitest";
import { all, run } from "@socrates/lib/d1";
import { newId } from "@socrates/lib";
import { FeedbackPageSchema } from "@socrates/contract";
import { FIXTURE_PASSWORD, seedFixture } from "../src/seed";
import { call, cookieOf, str } from "./helpers";

const migrations = inject("d1Migrations");

function postInit(body: unknown, headers: Record<string, string> = {}): RequestInit {
  return {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  };
}

async function login(email: string, password = FIXTURE_PASSWORD): Promise<string> {
  const res = await call("/api/auth/login", postInit({ email, password }));
  expect(res.status).toBe(200);
  return cookieOf(res);
}

async function submitFeedback(body: unknown, headers: Record<string, string> = {}): Promise<Response> {
  return call("/api/feedback", postInit(body, headers));
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
});

describe("in-product feedback channel (#744)", () => {
  test("an unregistered guest can submit feedback with attached context", async () => {
    const res = await submitFeedback(
      {
        rating: "great",
        message: "註冊好麻煩，但對話體驗很棒",
        email: "visitor@example.com",
        route: "/dialogue",
      },
      { "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)" },
    );
    expect(res.status).toBe(204);

    const rows = await all<Record<string, string | null>>(
      env.DB,
      "SELECT rating, message, email, route, mode, user_agent, user_id, created_at FROM feedback",
      {},
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      rating: "great",
      message: "註冊好麻煩，但對話體驗很棒",
      email: "visitor@example.com",
      route: "/dialogue",
      mode: "guest",
      user_id: null,
    });
    expect(String(rows[0]?.user_agent)).toContain("iPhone");
    expect(str(rows[0] ?? {}, "created_at")).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  test("a logged-in user submits with mode user and their id", async () => {
    const cookie = await login("student-a@socrates.tw");
    const res = await submitFeedback({ rating: "ok", message: "報告頁面想能匯出" }, { Cookie: cookie });
    expect(res.status).toBe(204);

    const rows = await all<Record<string, string | null>>(
      env.DB,
      "SELECT mode, user_id, email FROM feedback WHERE mode = 'user'",
      {},
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.user_id).not.toBeNull();
    expect(rows[0]?.email).toBeNull();
  });

  test("an email-unverified account can still submit (verification gate bypass)", async () => {
    await run(env.DB, "UPDATE users SET email_verified_at = NULL WHERE email = $email", {
      email: "student-b@socrates.tw",
    });
    const cookie = await login("student-b@socrates.tw");

    const gated = await call("/api/classrooms", { headers: { Cookie: cookie } });
    expect(gated.status).toBe(403);
    expect(str(await gated.json(), "code")).toBe("email_unverified");

    const res = await submitFeedback({ rating: "poor", message: "收不到驗證信" }, { Cookie: cookie });
    expect(res.status).toBe(204);

    const rows = await all<Record<string, string | null>>(
      env.DB,
      "SELECT mode, user_id FROM feedback WHERE message = '收不到驗證信'",
      {},
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.mode).toBe("user");
    expect(rows[0]?.user_id).not.toBeNull();
  });

  test("invalid rating, empty message, and bad email are rejected", async () => {
    expect((await submitFeedback({ rating: "amazing", message: "hi" })).status).toBe(422);
    expect((await submitFeedback({ rating: "good", message: "   " })).status).toBe(422);
    expect((await submitFeedback({ rating: "good", message: "hi", email: "not-an-email" })).status).toBe(422);
    expect((await submitFeedback({ message: "missing rating" })).status).toBe(422);
  });

  test("admin inbox is denied to anonymous and non-admin sessions", async () => {
    expect((await call("/api/admin/feedback")).status).toBe(401);

    const student = await login("student-a@socrates.tw");
    const denied = await call("/api/admin/feedback", { headers: { Cookie: student } });
    expect(denied.status).toBe(403);
    expect(str(await denied.json(), "code")).toBe("forbidden");
  });

  test("admin inbox lists newest first with total and cursor pagination", async () => {
    await run(
      env.DB,
      "INSERT INTO feedback (id, rating, message, mode, created_at) VALUES ($id, 'great', 'inbox great', 'guest', '2099-01-01T00:00:02.000Z')",
      { id: newId() },
    );
    await run(
      env.DB,
      "INSERT INTO feedback (id, rating, message, mode, created_at) VALUES ($id, 'bad', 'inbox bad', 'guest', '2099-01-01T00:00:01.000Z')",
      { id: newId() },
    );

    const admin = await login("admin@socrates.tw");
    const first = await call("/api/admin/feedback?limit=2", { headers: { Cookie: admin } });
    expect(first.status).toBe(200);
    const firstPage = FeedbackPageSchema.parse(await first.json());
    expect(firstPage.total).toBe(5);
    expect(firstPage.items).toHaveLength(2);
    expect(firstPage.items.map((item) => item.rating)).toEqual(["great", "bad"]);
    expect(firstPage.nextCursor).not.toBeNull();

    const cursor = firstPage.nextCursor;
    expect(cursor).not.toBeNull();
    const second = await call(`/api/admin/feedback?limit=2&cursor=${encodeURIComponent(cursor ?? "")}`, {
      headers: { Cookie: admin },
    });
    expect(second.status).toBe(200);
    const secondPage = FeedbackPageSchema.parse(await second.json());
    expect(secondPage.items).toHaveLength(2);
    expect(secondPage.nextCursor).not.toBeNull();
    expect(secondPage.total).toBe(5);

    const cursor2 = secondPage.nextCursor;
    expect(cursor2).not.toBeNull();
    const third = await call(`/api/admin/feedback?limit=2&cursor=${encodeURIComponent(cursor2 ?? "")}`, {
      headers: { Cookie: admin },
    });
    expect(third.status).toBe(200);
    const thirdPage = FeedbackPageSchema.parse(await third.json());
    expect(thirdPage.items).toHaveLength(1);
    expect(thirdPage.nextCursor).toBeNull();
    expect(thirdPage.total).toBe(5);

    const seen = new Set([...firstPage.items, ...secondPage.items, ...thirdPage.items].map((item) => item.message));
    expect(seen.size).toBe(5);
    expect(firstPage.items.every((item) => item.message.startsWith("inbox "))).toBe(true);
  });
});
