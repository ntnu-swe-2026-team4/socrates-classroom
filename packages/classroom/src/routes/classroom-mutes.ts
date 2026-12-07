import { ClassroomMuteCreateInputSchema, ClassroomMuteHistoryQuerySchema } from "@socrates/contract";
import { guardUser, requireUser, validateJson, validateQuery } from "@socrates/lib";
import { Hono } from "hono";
import type { AppEnv } from "../env";
import {
  activityMuteExpiry,
  classroomMuteHistory,
  classroomMuteTargets,
  createClassroomMute,
  requireMuteManager,
  revokeClassroomMute,
} from "../services/classroom-mutes";

export function classroomMuteRoutes() {
  return new Hono<AppEnv>()
    .get("/classrooms/:id/mutes", guardUser(), validateQuery(ClassroomMuteHistoryQuerySchema), async (c) => {
      const cid = c.req.param("id");
      await requireMuteManager(c.env.DB, cid, requireUser(c));
      return c.json(await classroomMuteHistory(c.env.DB, cid, c.req.valid("query").before));
    })
    .get("/classrooms/:id/mute-targets", guardUser(), async (c) => {
      const cid = c.req.param("id");
      await requireMuteManager(c.env.DB, cid, requireUser(c));
      return c.json(await classroomMuteTargets(c.env.DB, cid));
    })
    .post("/classrooms/:id/mutes", guardUser(), validateJson(ClassroomMuteCreateInputSchema), async (c) => {
      const cid = c.req.param("id");
      const actor = requireUser(c);
      await requireMuteManager(c.env.DB, cid, actor);
      return c.json(await createClassroomMute(c.env.DB, cid, actor.id, c.req.valid("json")), 201);
    })
    .post("/classrooms/:id/mutes/:muteId/revoke", guardUser(), async (c) => {
      const { id, muteId } = c.req.param();
      const actor = requireUser(c);
      await requireMuteManager(c.env.DB, id, actor);
      return c.json(await revokeClassroomMute(c.env.DB, id, muteId, actor.id));
    })
    .get("/activities/:id/self-mute", guardUser(), async (c) => {
      const expiresAt = await activityMuteExpiry(c.env.DB, c.req.param("id"), requireUser(c).id);
      return c.json({ expiresAt });
    });
}
