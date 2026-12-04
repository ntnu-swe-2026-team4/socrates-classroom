import { classroomIdsOf, memberChatThreadsOf } from "@socrates/classroom/services/members";
import { soloThreadIdsOf } from "@socrates/dialogue/access";
import type { Env } from "./env";

/**
 * Push-based session revocation: every account-level revocation (disable,
 * password change/reset, unbind, signup takeover) calls this so live sockets
 * close instantly instead of relying on an in-DO identity re-verification,
 * which the DOs no longer perform. The pushes are the last line of defense:
 * they are best-effort (a failed lookup or push is logged, never fails the
 * primary request), and a lost push leaves the socket connected until it
 * reconnects — accepted residual risk, recorded in docs §10.
 */
/** Best-effort lookup: a failed read skips its pushes instead of failing the revocation. */
async function lookupOrEmpty<T>(what: string, action: () => Promise<T>, empty: () => T): Promise<T> {
  try {
    return await action();
  } catch (error) {
    console.warn(`revocation ${what} lookup failed`, error);
    return empty();
  }
}

export async function revokeUserSessions(env: Env, userId: string): Promise<void> {
  const [classrooms, chatThreads, soloThreads] = await Promise.all([
    lookupOrEmpty(
      "classroom",
      () => classroomIdsOf(env.DB, userId),
      (): string[] => [],
    ),
    lookupOrEmpty(
      "chat-thread",
      () => memberChatThreadsOf(env.DB, userId),
      (): Array<{ activityId: string; participantId: string }> => [],
    ),
    lookupOrEmpty(
      "solo",
      () => soloThreadIdsOf(env.DB, userId),
      (): string[] => [],
    ),
  ]);

  const results = await Promise.allSettled([
    ...classrooms.map((classroomId) => env.ClassroomEvents.getByName(classroomId).disconnectUser(userId)),
    ...chatThreads.map((thread) =>
      env.Chat.getByName(`${thread.activityId}:${thread.participantId}`).disconnectMember(userId),
    ),
    ...soloThreads.map((threadId) => env.SoloChat.getByName(`${userId}:${threadId}`).disconnectMember(userId)),
  ]);
  for (const result of results) {
    if (result.status === "rejected") console.warn("revocation push failed", result.reason);
  }
}
