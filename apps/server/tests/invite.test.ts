import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { inject } from "vitest";
import { all, one, run } from "@socrates/lib/d1";
import { InviteInfoSchema, ReportStatusResponseSchema, SOCRATES_WS_PROTOCOL } from "@socrates/contract";
import { pseudonymRanks } from "@socrates/classroom/report-pipeline";
import { seedFixture } from "../src/seed";
import {
  routeAgentRequest,
  call,
  classroomWithActivity,
  cookieOf,
  field,
  frames,
  joinGuest,
  participantIdOf,
  must,
  registerStudent,
  rows,
  speak,
  str,
} from "./helpers";

let teacherCookie: string;
let classroomId: string;
let classroomCode: string;
let activityId: string;

const migrations = inject("d1Migrations");

async function createInvite(activity = activityId): Promise<{ token: string; url: string }> {
  const res = await call(`/api/activities/${activity}/invites`, { method: "POST", headers: { Cookie: teacherCookie } });
  expect(res.status).toBe(200);
  const created = await res.json();
  return { token: str(created, "token"), url: str(created, "url") };
}

async function joinInvite(token: string, name?: string): Promise<Response> {
  return await call(`/api/invites/${token}/join`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...(name === undefined ? {} : { name }), tosAccepted: true }),
  });
}

async function connect(thread: string, cookie: string): Promise<WebSocket> {
  const response = await routeAgentRequest(
    new Request(`https://example.com/agents/chat/${thread}`, {
      headers: { Upgrade: "websocket", "Sec-WebSocket-Protocol": SOCRATES_WS_PROTOCOL, Cookie: cookie },
    }),
    env,
  );
  expect(response?.status).toBe(101);
  const socket = must(response?.webSocket, "chat websocket");
  socket.accept();
  return socket;
}

async function count(table: "users" | "members"): Promise<number> {
  const row = await one<{ n: number }>(env.DB, `SELECT COUNT(*) AS n FROM ${table}`);
  return row?.n ?? 0;
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
  const login = await call("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "demo@socrates.tw", password: "demo-demo" }),
  });
  expect(login.status).toBe(200);
  teacherCookie = cookieOf(login);
  const created = await classroomWithActivity(teacherCookie, "邀請班");
  classroomId = created.classroomId;
  classroomCode = created.code;
  activityId = created.activityId;
});

describe("activity invites", () => {
  it("teacher gets one stable link per activity; a non-teacher cannot create one", async () => {
    const first = await createInvite();
    const second = await createInvite();
    expect(second.token).toBe(first.token);
    expect(first.token.length).toBeGreaterThanOrEqual(16);
    expect(first.url.endsWith(`/join/a/${first.token}`)).toBe(true);

    const anonymous = await call(`/api/activities/${activityId}/invites`, { method: "POST" });
    expect(anonymous.status).toBe(401);

    const outsider = await registerStudent(classroomCode, "別班老師");
    const denied = await call(`/api/activities/${activityId}/invites`, {
      method: "POST",
      headers: { Cookie: outsider.cookie },
    });
    expect(denied.status).toBe(403);
  });

  it("invite preview resolves the activity topic; unknown token is invite_invalid", async () => {
    const { token } = await createInvite();
    const preview = await call(`/api/invites/${token}`);
    expect(preview.status).toBe(200);
    const previewBody: unknown = await preview.json();
    expect(InviteInfoSchema.parse(previewBody)).toMatchObject({ activityId, status: "active" });
    expect(str(previewBody, "classroomName")).toBe("邀請班");
    const topic: unknown = field(previewBody, "topic");
    const title = str(topic, "title");
    expect(title.length).toBeGreaterThan(0);

    const missing = await call("/api/invites/not-a-real-token");
    expect(missing.status).toBe(404);
    expect(str(await missing.json(), "code")).toBe("invite_invalid");
  });

  it("anonymous guest joins with a temporary account, unified session, and no roster member", async () => {
    const { token } = await createInvite();
    const usersBefore = await count("users");
    const membersBefore = await count("members");

    const res = await joinInvite(token, "無痕訪客");
    expect(res.status).toBe(200);
    const joinedBody = await res.json();
    const joinedId = str(joinedBody, "participantId");
    expect(str(joinedBody, "activityId")).toBe(activityId);
    expect(str(joinedBody, "kind")).toBe("guest");
    const cookie = cookieOf(res);
    expect(cookie.startsWith("socrates_session=")).toBe(true);

    expect(await count("users")).toBe(usersBefore + 1);
    expect(await count("members")).toBe(membersBefore);

    const participant = await one<{ user_id: string | null; kind: string; display_name: string }>(
      env.DB,
      "SELECT user_id, kind, display_name FROM activity_participants WHERE activity_id = $aid AND id = $pid",
      { aid: activityId, pid: joinedId },
    );
    expect(participant).toMatchObject({ kind: "guest", display_name: "無痕訪客" });
    const userId = must(participant?.user_id, "anonymous user id");
    const account = await one<{
      is_anonymous: number;
      email: string | null;
      password_hash: string | null;
      anonymous_expires_at: number;
    }>(env.DB, "SELECT is_anonymous, email, password_hash, anonymous_expires_at FROM users WHERE id = $id", {
      id: userId,
    });
    expect(account).toMatchObject({ is_anonymous: 1, email: null, password_hash: null });
    expect(account?.anonymous_expires_at).toBeGreaterThan(Date.now());

    const me = await call("/api/me", { headers: { Cookie: cookie } });
    expect(await me.json()).toMatchObject({ id: userId, isAnonymous: true, emailVerified: true });

    const info = await call(`/api/activities/${activityId}`, { headers: { Cookie: cookie } });
    expect(info.status).toBe(200);
    expect(str(await info.json(), "participantId")).toBe(joinedId);

    const repeated = await joinInvite(token, "另一個名字");
    expect(str(await repeated.json(), "participantId")).not.toBe(joinedId);
    expect(repeated.status).toBe(200);
  });

  it("reopening the link with the same participant cookie resumes the same participant", async () => {
    const { token } = await createInvite();
    const first = await joinInvite(token, "回訪訪客");
    const firstId = str(await first.json(), "participantId");
    const cookie = cookieOf(first);

    const again = await call(`/api/invites/${token}/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ tosAccepted: true }),
    });
    expect(again.status).toBe(200);
    expect(str(await again.json(), "participantId")).toBe(firstId);
  });

  it("guest with a participant cookie can converse, but cannot take another participant's slot", async () => {
    const { token } = await createInvite();
    const res = await joinInvite(token, "對話訪客");
    const joinedId = str(await res.json(), "participantId");
    const cookie = cookieOf(res);

    await speak(`${activityId}:${joinedId}`, cookie, "自由是什麼？");

    const other = await joinGuest(classroomCode, "另一位訪客");
    const socket = await connect(`${activityId}:${other.participantId}`, cookie);
    const rx = frames(socket);
    socket.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
    await rx.until((f) => f.length > 0 || socket.readyState === WebSocket.CLOSED);
    expect(rx.list.some((m) => m.type === "event" && m.event === "hello")).toBe(false);
    socket.close();

    const forged = await connect(`${activityId}:${joinedId}`, other.cookie);
    const forgedRx = frames(forged);
    forged.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
    await forgedRx.until((f) => f.length > 0 || forged.readyState === WebSocket.CLOSED);
    expect(forgedRx.list.some((m) => m.type === "event" && m.event === "hello")).toBe(false);
    forged.close();
  });

  it("logged-in non-member joins as a guest participant and keeps the account session", async () => {
    const otherClassroom = await classroomWithActivity(teacherCookie, "他班");
    const account = await registerStudent(otherClassroom.code, "他班學生");

    const { token } = await createInvite();
    const res = await call(`/api/invites/${token}/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: account.cookie },
      body: JSON.stringify({ tosAccepted: true }),
    });
    expect(res.status).toBe(200);
    const joinedBody = await res.json();
    const joinedId = str(joinedBody, "participantId");
    expect(str(joinedBody, "kind")).toBe("guest");

    const participant = await one<{ user_id: string | null; kind: string }>(
      env.DB,
      "SELECT user_id, kind FROM activity_participants WHERE activity_id = $aid AND id = $pid",
      { aid: activityId, pid: joinedId },
    );
    expect(participant).toEqual({ user_id: account.userId, kind: "guest" });

    const browserCookie = `${account.cookie}; ${cookieOf(res)}`;
    const info = await call(`/api/activities/${activityId}`, { headers: { Cookie: browserCookie } });
    expect(info.status).toBe(200);
    expect(str(await info.json(), "participantId")).toBe(joinedId);

    const me = await call("/api/me", { headers: { Cookie: account.cookie } });
    expect(me.status).toBe(200);
    expect(str(await me.json(), "id")).toBe(account.userId);

    const classrooms = rows(await (await call("/api/classrooms", { headers: { Cookie: account.cookie } })).json());
    expect(classrooms.some((entry) => str(entry, "id") === classroomId)).toBe(false);

    const members = await all<{ user_id: string }>(env.DB, "SELECT user_id FROM members WHERE classroom_id = $cid", {
      cid: classroomId,
    });
    expect(members.some((entry) => entry.user_id === account.userId)).toBe(false);

    await speak(`${activityId}:${joinedId}`, browserCookie, "這樣算參與嗎？");
  }, 20_000);

  it("a member joining with an anonymous guest's display_name gets a distinct suffix", async () => {
    const squatter = await joinGuest(classroomCode, "搶名學生");
    const account = await registerStudent(classroomCode, "搶名學生");

    const res = await call("/api/join", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: account.cookie },
      body: JSON.stringify({ code: classroomCode, name: "搶名學生", tosAccepted: true }),
    });
    expect(res.status).toBe(200);
    const joinedBody = await res.json();
    const joinedId = str(joinedBody, "participantId");
    expect(str(joinedBody, "kind")).toBe("member");
    expect(joinedId).not.toBe(squatter.participantId);

    const participantRows = await all<{
      id: string;
      user_id: string | null;
      kind: string;
      display_name: string;
    }>(env.DB, "SELECT id, user_id, kind, display_name FROM activity_participants WHERE activity_id = $aid", {
      aid: activityId,
    });
    const member = participantRows.find((row) => row.id === joinedId);
    const guest = participantRows.find((row) => row.id === squatter.participantId);
    expect(member).toMatchObject({ user_id: account.userId, kind: "member", display_name: "搶名學生 2" });
    expect(guest).toMatchObject({ kind: "guest", display_name: "搶名學生" });
    expect(guest?.user_id).not.toBeNull();
  });

  it("a logged-in joiner whose display_name is held by another account keeps joining with a suffix", async () => {
    const classA = await classroomWithActivity(teacherCookie, "同名甲班");
    const classB = await classroomWithActivity(teacherCookie, "同名乙班");
    const first = await registerStudent(classA.code, "同名學生");
    const second = await registerStudent(classB.code, "同名學生");
    const { token } = await createInvite();

    const firstRes = await call(`/api/invites/${token}/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: first.cookie },
      body: JSON.stringify({ tosAccepted: true }),
    });
    expect(firstRes.status).toBe(200);
    expect(str(await firstRes.json(), "displayName")).toBe("同名學生");

    const secondRes = await call(`/api/invites/${token}/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: second.cookie },
      body: JSON.stringify({ tosAccepted: true }),
    });
    expect(secondRes.status).toBe(200);
    expect(str(await secondRes.json(), "displayName")).toBe("同名學生 2");
  });

  it("an invite-joined participant upgrades to member kind once the account joins the roster", async () => {
    const other = await classroomWithActivity(teacherCookie, "升級班");
    const account = await registerStudent(other.code, "升級學生");
    const { token } = await createInvite();

    const inviteRes = await call(`/api/invites/${token}/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: account.cookie },
      body: JSON.stringify({ tosAccepted: true }),
    });
    expect(inviteRes.status).toBe(200);
    const invitedBody = await inviteRes.json();
    const invitedId = str(invitedBody, "participantId");
    expect(str(invitedBody, "kind")).toBe("guest");

    const joinRes = await call("/api/join", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: account.cookie },
      body: JSON.stringify({ code: classroomCode, name: "升級學生", tosAccepted: true }),
    });
    expect(joinRes.status).toBe(200);
    const joinedBody = await joinRes.json();
    expect(str(joinedBody, "kind")).toBe("member");
    expect(str(joinedBody, "participantId")).toBe(invitedId);

    const participant = await one<{ kind: string }>(
      env.DB,
      "SELECT kind FROM activity_participants WHERE activity_id = $aid AND id = $pid",
      { aid: activityId, pid: invitedId },
    );
    expect(participant).toEqual({ kind: "member" });
  });

  it("revoked and expired invites are rejected with their own codes", async () => {
    const at = new Date().toISOString();
    await run(
      env.DB,
      `INSERT INTO activity_invites (token, activity_id, created_by, created_at, expires_at)
       VALUES ('expired-token', $aid, 'u_fx_lin', $at, '2000-01-01T00:00:00.000Z')`,
      { aid: activityId, at },
    );
    await run(
      env.DB,
      `INSERT INTO activity_invites (token, activity_id, created_by, created_at, revoked_at)
       VALUES ('revoked-token', $aid, 'u_fx_lin', $at, $at)`,
      { aid: activityId, at },
    );

    for (const [token, code] of [
      ["expired-token", "invite_expired"],
      ["revoked-token", "invite_revoked"],
    ] as const) {
      const preview = await call(`/api/invites/${token}`);
      expect(preview.status).toBe(410);
      expect(str(await preview.json(), "code")).toBe(code);
      const join = await joinInvite(token, "遲到的人");
      expect(join.status).toBe(410);
      expect(str(await join.json(), "code")).toBe(code);
    }
  });

  it("a finished activity shows as ended in the preview and refuses new guests", async () => {
    const created = await classroomWithActivity(teacherCookie, "收攤班");
    const { token } = await createInvite(created.activityId);
    const finish = await call(`/api/activities/${created.activityId}/finish`, {
      method: "POST",
      headers: { Cookie: teacherCookie, "CF-Connecting-IP": "198.51.100.41" },
    });
    expect(finish.status).toBe(202);

    const preview = await call(`/api/invites/${token}`);
    expect(preview.status).toBe(200);
    const finishedPreview: unknown = await preview.json();
    expect(InviteInfoSchema.parse(finishedPreview)).toMatchObject({
      status: "finished",
      finishedAt: expect.any(String),
    });

    const res = await joinInvite(token, "太晚來的訪客");
    expect(res.status).toBe(409);
    expect(str(await res.json(), "code")).toBe("activity_finished");
  });

  it("pseudonym serials follow an HMAC of (activity, participant), not the join order", async () => {
    const ids = ["p_a", "p_b", "p_c", "p_d", "p_e"];
    const forward = await pseudonymRanks("secret", "a_fixed", ids);
    const reversed = await pseudonymRanks("secret", "a_fixed", [...ids].reverse());
    const sorted = (map: Map<string, number>) => [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
    expect(sorted(reversed)).toEqual(sorted(forward));
    expect(new Set(forward.values()).size).toBe(ids.length);

    const created = await classroomWithActivity(teacherCookie, "假名班");
    const { token } = await createInvite(created.activityId);

    const participants: string[] = [];
    for (const name of ["甲", "乙", "丙"]) {
      const res = await joinInvite(token, name);
      expect(res.status).toBe(200);
      const joinedId = str(await res.json(), "participantId");
      participants.push(joinedId);
      await speak(`${created.activityId}:${joinedId}`, cookieOf(res), `我是${name}，這題怎麼看？`);
    }

    const finish = await call(`/api/activities/${created.activityId}/finish`, {
      method: "POST",
      headers: { Cookie: teacherCookie, "CF-Connecting-IP": "198.51.100.42" },
    });
    expect(finish.status).toBe(202);

    const report = await vi.waitFor(
      async () => {
        const res = await call(`/api/activities/${created.activityId}/report`, { headers: { Cookie: teacherCookie } });
        expect(res.status).toBe(200);
        const settled = ReportStatusResponseSchema.parse(await res.json());
        if (settled.status !== "ready" && settled.status !== "partial") throw new Error("report unsettled");
        if (settled.report.role !== "teacher") throw new Error("expected the teacher report");
        return settled.report.students;
      },
      { timeout: 60_000, interval: 500 },
    );

    const ranks = await pseudonymRanks(env.AUTH_SECRET ?? "", created.activityId, participants);
    const expected = Object.fromEntries(participants.map((id) => [id, `學生${ranks.get(id)}`]));
    const actual = Object.fromEntries(
      report.map((student) => [str(student, "participantId"), str(student, "pseudonym")]),
    );
    expect(actual).toEqual(expected);
    expect(new Set(report.map((student) => str(student, "pseudonym"))).size).toBe(participants.length);
  }, 70_000);

  it("anonymous guest participants can read their own report state", async () => {
    const { token } = await createInvite();
    const res = await joinInvite(token, "報告外訪客");
    const cookie = cookieOf(res);
    const report = await call(`/api/activities/${activityId}/report`, { headers: { Cookie: cookie } });
    expect(report.status).toBe(200);
  });
});

describe("anonymous accounts via join", () => {
  it("POST /join mints an anonymous account and links the participant to its unified session", async () => {
    const usersBefore = await count("users");
    const guest = await joinGuest(classroomCode, "班碼訪客");
    expect(guest.participantId).toBeTruthy();
    expect(await count("users")).toBe(usersBefore + 1);
    const thread = `${activityId}:${guest.participantId}`;
    expect(await participantIdOf(activityId, guest.cookie)).toBe(guest.participantId);
    await speak(thread, guest.cookie, "班碼進來的訪客");
  });
});
