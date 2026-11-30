import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { ApiError, type ClientConfig } from "@socrates/contract";
import { localize } from "./kernel/messages";
import { fail, httpStatusOf, normalizeLang } from "./kernel/http";
import { reportAxesPolicyOf } from "./classroom/services/settings";
import { seedFixture } from "./seed";
import { lookupSession, SESSION_COOKIE } from "./identity/auth";
import { getCookie } from "hono/cookie";
import { authRoutes } from "./identity/routes/auth";
import { joinRoutes } from "./classroom/routes/join";
import { classroomInviteRoutes } from "./classroom/routes/classroom-invites";
import { inviteRoutes } from "./classroom/routes/invites";
import { topicsRoutes } from "./classroom/routes/topics";
import { classroomCommunityRoutes } from "./classroom/routes/classroom-community";
import { classroomCalendarRoutes } from "./classroom/routes/classroom-calendar";
import { communityContentRoutes } from "./classroom/routes/community-content";
import { classroomsRoutes } from "./classroom/routes/classrooms";
import { activityRoutes } from "./classroom/routes/activity";
import { voiceRoutes } from "./dialogue/routes/voice";
import { lookupRoutes } from "./dialogue/routes/lookup";
import { teacherKeyRoutes } from "./identity/routes/teacher-keys";
import { adminKeyRoutes } from "./identity/routes/admin-keys";
import { adminRoutes } from "./identity/routes/admin";
import { notificationRoutes } from "./identity/routes/notifications";
import { soloRoutes } from "./dialogue/routes/solo";
import { devRoutes, isDev } from "./routes/dev";
import { FAIL_FAST_SECRETS, type AppEnv } from "./env";
import { timingSafeEqual } from "./kernel/crypto";

export function createApi() {
  return new Hono<AppEnv>()
    .get("/config", async (c) => c.json({ reportAxes: await reportAxesPolicyOf(c.env.DB) } satisfies ClientConfig))
    .route("/", authRoutes())
    .route("/", joinRoutes())
    .route("/", inviteRoutes())
    .route("/", classroomInviteRoutes())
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
    .route("/", adminRoutes())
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
      c.set("user", lookup.kind === "ok" ? lookup.session.user : null);
      c.set("sessionVersion", lookup.kind === "ok" ? lookup.session.version : null);
      c.set("sessionIssue", lookup.kind === "ok" || lookup.kind === "missing" ? null : lookup.kind);
      if (
        lookup.kind === "ok" &&
        !lookup.session.user.emailVerified &&
        !VERIFICATION_BYPASS.has(`${c.req.method} ${c.req.path}`)
      ) {
        fail(403, "email_unverified");
      }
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
