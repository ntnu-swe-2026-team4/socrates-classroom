import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { beforeAll, describe, expect, inject, test } from "vitest";
import { ActivityLiveSchema, MembersPageSchema } from "@socrates/contract";
import type { Env } from "../src/env";
import { seedFixture } from "../src/seed";
import { one, run } from "@socrates/lib/d1";
import {
  agentUpgrade,
  call,
  callWith,
  classroomWithActivity,
  cookieOf,
  field,
  must,
  registerStudent,
  str,
} from "./helpers";

const migrations = inject("d1Migrations");
const json = { "Content-Type": "application/json" };

async function signup(email: string, verify = true): Promise<{ id: string; session: string }> {
  const res = await call("/api/auth/signup", {
    method: "POST",
    headers: json,
    body: JSON.stringify({ email, password: "Pw7qx9Kz2Vt!mQe", name: email.split("@")[0], tosAccepted: true }),
  });
  expect(res.status).toBe(200);
  const id = str(await res.json(), "id");
  if (verify) {
    await run(env.DB, "UPDATE users SET email_verified_at = $at WHERE id = $id AND email_verified_at IS NULL", {
      id,
      at: new Date().toISOString(),
    });
  }
  return { id, session: cookieOf(res) };
}

async function devLogin(email: string): Promise<string> {
  const res = await call("/api/dev/login", { method: "POST", headers: json, body: JSON.stringify({ email }) });
  expect(res.status).toBe(200);
  return cookieOf(res);
}

async function profile(session: string): Promise<Record<string, unknown>> {
  const res = await call("/api/me/profile", { headers: { Cookie: session } });
  expect(res.status).toBe(200);
  const body: Record<string, unknown> = await res.json();
  return body;
}

const patchMe = (session: string, body: unknown, ip?: string): Promise<Response> =>
  call("/api/me", {
    method: "PATCH",
    headers: { ...json, Cookie: session, "CF-Connecting-IP": ip ?? "198.51.100.7" },
    body: JSON.stringify(body),
  });

function jpegOf(payload: number): Uint8Array {
  return new Uint8Array([0xff, 0xd8, 0xff, ...new Array(payload).fill(0x11), 0xff, 0xd9]);
}

async function uploadAvatar(session: string, bytes: Uint8Array): Promise<Response> {
  return call("/api/me/avatar", {
    method: "POST",
    headers: { "Content-Type": "image/jpeg", Cookie: session },
    body: bytes,
  });
}

describe("account profile (#234): read, rename, lang, avatar color token, R2 image upload", () => {
  beforeAll(async () => {
    await applyD1Migrations(env.DB, migrations);
    await seedFixture(env.DB);
  });

  test("GET /me/profile returns name, email, lang and a null avatar for a fresh signup", async () => {
    const { session } = await signup(`profile-read-${crypto.randomUUID()}@socrates.tw`);
    const me = await profile(session);
    expect(str(me, "name")).toContain("profile-read-");
    expect(str(me, "email")).toContain("@socrates.tw");
    expect(me.lang).toBe("zh");
    expect(me.avatar).toBeNull();
  });

  test("GET /me/profile requires a session", async () => {
    const res = await call("/api/me/profile");
    expect(res.status).toBe(401);
  });

  test("PATCH /me renames the account and GET /me reflects it", async () => {
    const { session } = await signup(`profile-rename-${crypto.randomUUID()}@socrates.tw`);
    const res = await patchMe(session, { name: "新名字" });
    expect(res.status).toBe(200);
    expect(str(await res.json(), "name")).toBe("新名字");
    const me = await call("/api/me", { headers: { Cookie: session } });
    expect(me.status).toBe(200);
    expect(str(await me.json(), "name")).toBe("新名字");
  });

  test("PATCH /me rejects empty bodies and invalid fields", async () => {
    const { session } = await signup(`profile-invalid-${crypto.randomUUID()}@socrates.tw`);
    for (const body of [{}, { name: "  " }, { name: "x".repeat(81) }, { lang: "fr" }, { avatar: "color:gold" }]) {
      const res = await patchMe(session, body);
      expect(res.status).toBe(422);
    }
  });

  test("PATCH /me sets, keeps and clears the avatar color token", async () => {
    const { session } = await signup(`profile-avatar-${crypto.randomUUID()}@socrates.tw`);
    const set = await patchMe(session, { avatar: "color:vermilion" });
    expect(set.status).toBe(200);
    expect(str(await set.json(), "avatar")).toBe("color:vermilion");
    expect((await profile(session)).avatar).toBe("color:vermilion");
    const other = await patchMe(session, { name: "改名不動頭像" });
    expect(other.status).toBe(200);
    expect(str(await other.json(), "avatar")).toBe("color:vermilion");
    const cleared = await patchMe(session, { avatar: null });
    expect(cleared.status).toBe(200);
    expect(field(await cleared.json(), "avatar")).toBeNull();
  });

  test("PATCH /me updates the language preference", async () => {
    const { session } = await signup(`profile-lang-${crypto.randomUUID()}@socrates.tw`);
    const res = await patchMe(session, { lang: "es" });
    expect(res.status).toBe(200);
    expect(field(await res.json(), "lang")).toBe("es");
    expect((await profile(session)).lang).toBe("es");
  });

  test("renaming updates classroom rosters and live participant names (#1035)", async () => {
    const teacher = await devLogin("demo@socrates.tw");
    const { code, activityId, classroomId } = await classroomWithActivity(
      teacher,
      `profile-sync-${crypto.randomUUID()}`,
    );
    const student = await registerStudent(code, "原野");
    const before = await call(`/api/classrooms/${classroomId}/members`, { headers: { Cookie: student.cookie } });
    expect(before.status).toBe(200);
    expect(MembersPageSchema.parse(await before.json()).items).toContainEqual(
      expect.objectContaining({ id: student.userId, name: "原野" }),
    );

    const socket = must(
      (await agentUpgrade(`/api/classrooms/${classroomId}/events`, student.cookie)).webSocket,
      "classroom ws",
    );
    const read = () =>
      new Promise<unknown>((resolve) =>
        socket.addEventListener("message", (event) => resolve(JSON.parse(String(event.data))), { once: true }),
      );
    const ready = read();
    socket.accept();
    expect(await ready).toEqual({ type: "ready" });
    const changed = read();
    const res = await patchMe(student.cookie, { name: "改名後" });
    expect(res.status).toBe(200);
    expect(await changed).toEqual({ type: "classroom.changed", resource: "members" });
    socket.close();

    const member = await one<{ name: string }>(
      env.DB,
      "SELECT name FROM members WHERE classroom_id = $cid AND user_id = $uid",
      { cid: classroomId, uid: student.userId },
    );
    expect(member?.name).toBe("改名後");
    const participant = await one<{ display_name: string }>(
      env.DB,
      "SELECT display_name FROM activity_participants WHERE activity_id = $aid AND user_id = $id",
      { aid: activityId, id: student.userId },
    );
    expect(participant?.display_name).toBe("改名後");

    const after = await call(`/api/classrooms/${classroomId}/members`, { headers: { Cookie: student.cookie } });
    expect(after.status).toBe(200);
    expect(MembersPageSchema.parse(await after.json()).items).toContainEqual(
      expect.objectContaining({ id: student.userId, name: "改名後" }),
    );
    const live = await call(`/api/activities/${activityId}/live`, { headers: { Cookie: teacher } });
    expect(live.status).toBe(200);
    expect(ActivityLiveSchema.parse(await live.json()).students).toContainEqual(
      expect.objectContaining({ id: expect.any(String), kind: "member", name: "改名後" }),
    );
    expect((await profile(student.cookie)).name).toBe("改名後");
  });

  test("renaming to a name already taken in a classroom suffixes the roster and live roster names (#1035)", async () => {
    const teacher = await devLogin("demo@socrates.tw");
    const { code, activityId, classroomId } = await classroomWithActivity(
      teacher,
      `profile-clash-${crypto.randomUUID()}`,
    );
    const first = await registerStudent(code, "同名甲");
    const second = await registerStudent(code, "同名乙");
    const res = await patchMe(second.cookie, { name: "同名甲" });
    expect(res.status).toBe(200);

    const member = await one<{ name: string }>(
      env.DB,
      "SELECT name FROM members WHERE classroom_id = $cid AND user_id = $uid",
      { cid: classroomId, uid: second.userId },
    );
    expect(member?.name).toBe("同名甲 2");
    const firstMember = await one<{ name: string }>(
      env.DB,
      "SELECT name FROM members WHERE classroom_id = $cid AND user_id = $uid",
      { cid: classroomId, uid: first.userId },
    );
    expect(firstMember?.name).toBe("同名甲");
    const participant = await one<{ display_name: string }>(
      env.DB,
      "SELECT display_name FROM activity_participants WHERE activity_id = $aid AND user_id = $id",
      { aid: activityId, id: second.userId },
    );
    expect(participant?.display_name).toBe("同名甲 2");
    expect((await profile(second.cookie)).name).toBe("同名甲");
  });

  test("renaming leaves anonymous guest display names untouched (#1035)", async () => {
    const teacher = await devLogin("demo@socrates.tw");
    const { code, activityId } = await classroomWithActivity(teacher, `profile-guest-${crypto.randomUUID()}`);
    const joinInfo = await call(`/api/join/${code}`);
    expect(joinInfo.status).toBe(200);
    const joined = await call("/api/join", {
      method: "POST",
      headers: json,
      body: JSON.stringify({ code, name: "匿名訪客", tosAccepted: true }),
    });
    expect(joined.status).toBe(200);
    const guestCookie = cookieOf(joined);
    const guestId = str(await joined.json(), "participantId");
    const student = await registerStudent(code, "註冊生");
    const res = await patchMe(student.cookie, { name: "改名後" });
    expect(res.status).toBe(200);
    const guest = await one<{ display_name: string }>(
      env.DB,
      "SELECT display_name FROM activity_participants WHERE activity_id = $aid AND id = $pid",
      { aid: activityId, pid: guestId },
    );
    expect(guest?.display_name).toBe("匿名訪客");
    expect((await call(`/api/activities/${activityId}`, { headers: { Cookie: guestCookie } })).status).toBe(200);
  });

  test("unverified accounts stay behind the hard gate (#437)", async () => {
    const email = `profile-gate-${crypto.randomUUID()}@socrates.tw`;
    const { id, session } = await signup(email, false);
    const read = await call("/api/me/profile", { headers: { Cookie: session } });
    expect(read.status).toBe(403);
    expect(str(await read.json(), "code")).toBe("email_unverified");
    const write = await patchMe(session, { name: "不該生效" });
    expect(write.status).toBe(403);
    const row = await one<{ name: string }>(env.DB, "SELECT name FROM users WHERE id = $id", { id });
    expect(row?.name).toBe(email.split("@")[0]);
  });

  test("PATCH /me requires a session", async () => {
    const res = await call("/api/me", { method: "PATCH", headers: json, body: JSON.stringify({ name: "無" }) });
    expect(res.status).toBe(401);
    expect(str(await res.json(), "code")).toBe("unauthorized");
  });

  test("PATCH /me is rate limited per user, not per IP (#721)", async () => {
    const a = await signup(`profile-limit-a-${crypto.randomUUID()}@socrates.tw`);
    const b = await signup(`profile-limit-b-${crypto.randomUUID()}@socrates.tw`);
    const statuses: number[] = [];
    for (let i = 0; i < 31; i += 1) statuses.push((await patchMe(a.session, { lang: "en" }, "203.0.113.90")).status);
    expect(statuses[29]).toBe(200);
    expect(statuses[30]).toBe(429);
    const otherUser = await patchMe(b.session, { lang: "en" }, "203.0.113.90");
    expect(otherUser.status).toBe(200);
  });

  test("PATCH /me rate limiting fails open when the limiter is unreachable (#721)", async () => {
    const student = await signup(`profile-failopen-${crypto.randomUUID()}@socrates.tw`);
    const unavailable: Env["RateLimiter"] = new Proxy(env.RateLimiter, {
      get() {
        throw new Error("limiter unavailable");
      },
    });
    const res = await callWith({ RateLimiter: unavailable }, "/api/me", {
      method: "PATCH",
      headers: { ...json, Cookie: student.session },
      body: JSON.stringify({ name: "降級仍可寫" }),
    });
    expect(res.status).toBe(200);
  });

  test("POST /me/avatar and DELETE /me/avatar are rate limited per user, not per IP (#821)", async () => {
    const a = await signup(`avatar-limit-a-${crypto.randomUUID()}@socrates.tw`);
    const b = await signup(`avatar-limit-b-${crypto.randomUUID()}@socrates.tw`);
    const upload = (session: string, payload: number, ip: string): Promise<Response> =>
      call("/api/me/avatar", {
        method: "POST",
        headers: { "Content-Type": "image/jpeg", Cookie: session, "CF-Connecting-IP": ip },
        body: jpegOf(payload),
      });
    for (let i = 0; i < 20; i += 1) expect((await upload(a.session, i, "203.0.113.91")).status).toBe(200);
    expect((await upload(a.session, 20, "203.0.113.91")).status).toBe(429);
    expect((await upload(b.session, 99, "203.0.113.91")).status).toBe(200);

    const remove = (session: string, ip: string): Promise<Response> =>
      call("/api/me/avatar", { method: "DELETE", headers: { Cookie: session, "CF-Connecting-IP": ip } });
    for (let i = 0; i < 20; i += 1) expect((await remove(a.session, "203.0.113.92")).status).toBe(204);
    expect((await remove(a.session, "203.0.113.92")).status).toBe(429);
    expect((await remove(b.session, "203.0.113.92")).status).toBe(204);
  });

  test("POST /me/avatar stores a content-hashed JPEG and serves it back", async () => {
    const { id, session } = await signup(`profile-image-${crypto.randomUUID()}@socrates.tw`);
    const bytes = jpegOf(4096);
    const res = await uploadAvatar(session, bytes);
    expect(res.status).toBe(200);
    const token = str(await res.json(), "avatar");
    expect(token).toMatch(/^image:[0-9a-f]{16}$/);
    expect(str(await profile(session), "avatar")).toBe(token);

    const version = token.slice("image:".length);
    const served = await call(`/api/avatars/${id}/${version}`, { headers: { Cookie: session } });
    expect(served.status).toBe(200);
    expect(served.headers.get("Content-Type")).toBe("image/jpeg");
    expect(served.headers.get("ETag")).toBeTruthy();
    expect(served.headers.get("Cache-Control")).toContain("immutable");
    expect(new Uint8Array(await served.arrayBuffer())).toEqual(bytes);
  });

  test("POST /me/avatar rejects non-JPEG and oversized bodies", async () => {
    const { session } = await signup(`avatar-invalid-${crypto.randomUUID()}@socrates.tw`);
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, ...new Array(16).fill(0)]);
    expect((await uploadAvatar(session, png)).status).toBe(422);
    expect((await uploadAvatar(session, jpegOf(64 * 1024 + 1))).status).toBe(422);
    expect((await uploadAvatar(session, new Uint8Array(0))).status).toBe(422);
  });

  test("replacing the avatar deletes the previous object; identical bytes reuse the key", async () => {
    const { id, session } = await signup(`avatar-replace-${crypto.randomUUID()}@socrates.tw`);
    const first = str(await (await uploadAvatar(session, jpegOf(64))).json(), "avatar");
    const firstKey = `avatars/${id}/${first.slice("image:".length)}.jpg`;
    const again = str(await (await uploadAvatar(session, jpegOf(64))).json(), "avatar");
    expect(again).toBe(first);

    const second = str(await (await uploadAvatar(session, jpegOf(65))).json(), "avatar");
    expect(second).not.toBe(first);
    expect(await env.AVATARS.get(firstKey)).toBeNull();
    expect(await env.AVATARS.get(`avatars/${id}/${second.slice("image:".length)}.jpg`)).not.toBeNull();
  });

  test("DELETE /me/avatar clears the token and removes the stored object", async () => {
    const { id, session } = await signup(`avatar-delete-${crypto.randomUUID()}@socrates.tw`);
    const token = str(await (await uploadAvatar(session, jpegOf(32))).json(), "avatar");
    const key = `avatars/${id}/${token.slice("image:".length)}.jpg`;
    expect(await env.AVATARS.get(key)).not.toBeNull();

    const removed = await call("/api/me/avatar", { method: "DELETE", headers: { Cookie: session } });
    expect(removed.status).toBe(204);
    expect((await profile(session)).avatar).toBeNull();
    expect(await env.AVATARS.get(key)).toBeNull();
  });

  test("GET /avatars/:userId/:version requires a session and 404s unknown objects", async () => {
    const { id, session } = await signup(`avatar-serve-${crypto.randomUUID()}@socrates.tw`);
    const token = str(await (await uploadAvatar(session, jpegOf(16))).json(), "avatar");
    const version = token.slice("image:".length);
    expect((await call(`/api/avatars/${id}/${version}`)).status).toBe(401);
    expect((await call(`/api/avatars/${id}/${"0".repeat(16)}`, { headers: { Cookie: session } })).status).toBe(404);
  });

  test("avatar upload and serving sit behind the hard gate (#437)", async () => {
    const { session } = await signup(`avatar-gate-${crypto.randomUUID()}@socrates.tw`, false);
    expect((await uploadAvatar(session, jpegOf(8))).status).toBe(403);
  });
});
