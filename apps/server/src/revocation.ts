import type { AccountFootprint } from "@socrates/auth/orpc/ports";
import { classroomIdsOf, memberChatThreadsOf } from "@socrates/classroom/services/members";
import { soloThreadIdsOf } from "@socrates/dialogue/access";
import type { Env } from "./env";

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

const AVATAR_PAGE_LIMIT = 500;

export async function deleteAvatars(bucket: R2Bucket, userId: string): Promise<void> {
  let cursor: string | undefined;
  do {
    const page = await bucket.list({ prefix: `avatars/${userId}/`, limit: AVATAR_PAGE_LIMIT, cursor });
    if (page.objects.length > 0) await bucket.delete(page.objects.map((object) => object.key));
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor !== undefined);
}

export async function deleteUserData(env: Env, userId: string, footprint: AccountFootprint): Promise<void> {
  const results = await Promise.allSettled([
    ...footprint.classrooms.map((classroomId) => env.ClassroomEvents.getByName(classroomId).disconnectUser(userId)),
    ...footprint.chatThreads.map((thread) =>
      env.Chat.getByName(`${thread.activityId}:${thread.participantId}`).destroyData(),
    ),
    ...footprint.soloThreads.map((threadId) => env.SoloChat.getByName(`${userId}:${threadId}`).destroyData()),
    deleteAvatars(env.AVATARS, userId),
  ]);
  for (const result of results) {
    if (result.status === "rejected") console.warn("user data deletion failed", result.reason);
  }
}
