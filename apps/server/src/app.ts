import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { ApiError, type ClientConfig } from "@socrates/contract";
import { localize } from "@socrates/lib/messages";
import { fail, httpStatusOf, normalizeLang } from "@socrates/lib/http";
import { seedFixture } from "./seed";
import { lookupSession, SESSION_COOKIE } from "@socrates/lib/session";
import { getCookie } from "hono/cookie";
import { authRoutes } from "@socrates/auth/routes/auth";
import { joinRoutes } from "@socrates/classroom/routes/join";
import { classroomInviteRoutes } from "@socrates/classroom/routes/classroom-invites";
import { inviteRoutes } from "@socrates/classroom/routes/invites";
import { topicTranslationAdminRoutes } from "@socrates/classroom/routes/topic-translation-admin";
import { topicsRoutes } from "@socrates/classroom/routes/topics";
import { classroomCommunityRoutes } from "@socrates/classroom/routes/classroom-community";
import { classroomCalendarRoutes } from "@socrates/classroom/routes/classroom-calendar";
import { communityContentRoutes } from "@socrates/classroom/routes/community-content";
import { classroomsRoutes } from "@socrates/classroom/routes/classrooms";
import { activityRoutes } from "@socrates/classroom/routes/activity";
import { voiceRoutes } from "@socrates/dialogue/routes/voice";
import { lookupRoutes } from "@socrates/dialogue/routes/lookup";
import { handleOrpc, restContextOf } from "./orpc";
import type { RestPrincipal } from "@socrates/contract/orpc";
import { teacherKeyRoutes } from "@socrates/auth/routes/teacher-keys";
import { adminKeyRoutes } from "@socrates/auth/routes/admin-keys";
import { adminRoutes } from "@socrates/auth/routes/admin";
import { usageAdminRoutes, usageTeacherRoutes } from "@socrates/auth/routes/usage";
import { notificationRoutes } from "@socrates/auth/routes/notifications";
import { soloRoutes } from "@socrates/dialogue/routes/solo";
import { devRoutes, isDev } from "./routes/dev";
import { FAIL_FAST_SECRETS, type AppEnv } from "./env";
import { timingSafeEqual } from "@socrates/lib/crypto";
import type { IdentityPorts } from "@socrates/auth/routes/auth";
import type { AdminPorts } from "@socrates/auth/routes/admin";
import { publishClassroom } from "@socrates/classroom/classroom-events";
import { revokeUserSessions } from "./revocation";
import { ensureParticipant } from "@socrates/classroom/services/members";
import { reportAxesPolicyOf, setReportAxesPolicy } from "@socrates/classroom/services/settings";

export function createApi() {
  const identityPorts: IdentityPorts = { publishClassroom, ensureParticipant, revokeUserSessions };
  const adminPorts: AdminPorts = { reportAxesPolicyOf, setReportAxesPolicy, revokeUserSessions };
  return new Hono<AppEnv>()
    .get("/config", async (c) => c.json({ reportAxes: await reportAxesPolicyOf(c.env.DB) } satisfies ClientConfig))
    .route("/", authRoutes(identityPorts))
    .route("/", joinRoutes())
    .route("/", inviteRoutes())
    .route("/", classroomInviteRoutes())
    .route("/", topicTranslationAdminRoutes())
    .route("/", topicsRoutes())
    .route("/", classroomsRoutes())
    .route("/", classroomCommunityRoutes())
    .route("/", classroomCalendarRoutes())
    .route("/", communityContentRoutes())
    .route("/", activityRoutes())
    .route("/", voiceRoutes())
    .route("/", lookupRoutes())
    .route("/", teacherKeyRoutes())
    .route("/", adminKeyRoutes())
    .route("/", adminRoutes(adminPorts))
    .route("/", usageTeacherRoutes())
    .route("/", usageAdminRoutes())
    .route("/", notificationRoutes())
    .route("/", soloRoutes())
    .route("/", devRoutes());
}
export type RpcApi = ReturnType<typeof createApi>;

const VERIFICATION_BYPASS = new Set([
  "GET /api/me",
  "POST /api/auth/login",
  "POST /api/auth/logout",
  "POST /api/auth/register",
  "POST /api/auth/signup",
  "GET /api/auth/providers",
  "POST /api/auth/password/forgot",
  "POST /api/auth/password/reset",
  "POST /api/auth/email/verify",
  "POST /api/auth/email/verify/resend",
]);

export function createApp() {
  return new Hono<AppEnv>()
    .use("*", async (c, next) => {
      if (isDev(c.env)) c.header("X-Robots-Tag", "noindex, nofollow");
      await next();
    })
    .use("/api/*", async (c, next) => {
      c.header("Cache-Control", "private, no-store");
      c.set("lang", normalizeLang(c.req.header("Accept-Language")));
      const lookup = await lookupSession(c.env, getCookie(c, SESSION_COOKIE));
      c.set("session", lookup);
      if (
        lookup.kind === "ok" &&
        !lookup.session.user.emailVerified &&
        !VERIFICATION_BYPASS.has(`${c.req.method} ${c.req.path}`)
      ) {
        fail(403, "email_unverified");
      }
      await next();
    })
    .use("/api/*", async (c, next) => {
      const lookup = c.get("session");
      const principal: RestPrincipal =
        lookup.kind === "ok"
          ? {
              kind: "ok",
              user: lookup.session.user,
              version: lookup.session.version,
              expiresAt: lookup.session.expiresAt,
            }
          : lookup;
      const response = await handleOrpc(
        c.req.raw,
        c.env,
        restContextOf(
          c.req.raw,
          principal,
          c.get("lang"),
          (promise) => c.executionCtx.waitUntil(promise),
          isDev(c.env),
        ),
      );
      if (response) return response;
      await next();
    })
    .route("/api", createApi())
    .get("/health", (c) =>
      isDev(c.env)
        ? c.json({ ok: true, warnings: FAIL_FAST_SECRETS.filter((key) => !c.env[key]) })
        : c.json({ ok: true }),
    )
    .post("/api/dev/seed", async (c) => {
      if (!isDev(c.env)) fail(404, "not_found");
      const token = c.req.header("x-seed-token") ?? "";
      const allowed = !!c.env.SEED_TOKEN && timingSafeEqual(token, c.env.SEED_TOKEN);
      if (!allowed) fail(404, "not_found");
      await seedFixture(c.env.DB);
      return c.json({ seeded: true });
    })
    .onError((error, c) => {
      const lang = c.get("lang") ?? normalizeLang(c.req.header("Accept-Language"));
      if (error instanceof ApiError) {
        const status = httpStatusOf(error.status) ?? 500;
        return c.json({ message: localize(error.code, lang, error.vars), code: error.code }, status);
      }
      if (error instanceof HTTPException && error.status === 400) {
        return c.json({ message: localize("validation", lang), code: "validation" }, 422);
      }
      if (error instanceof HTTPException) {
        return error.getResponse();
      }
      console.error("[api] unhandled", error);
      return c.json({ message: localize("internal_error", lang), code: "internal_error" }, 500);
    })
    .notFound((c) => {
      const lang = normalizeLang(c.req.header("Accept-Language"));
      return c.json({ message: localize("not_found", lang), code: "not_found" }, 404);
    });
}

export type RpcApp = ReturnType<typeof createApp>;
