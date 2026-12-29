import type { GuestSoloSession, SoloThread } from "@socrates/contract";
import {
  all,
  anonymousExpiryOf,
  anonymousNameOf,
  fail,
  newId,
  nowIso,
  one,
  run,
  startAnonymousAccountSession,
} from "@socrates/lib";
import { headersCookieSink } from "@socrates/lib/session";
import { requireUserOf, type DialogueImplementer } from "./ports";

interface SoloThreadRow {
  id: string;
  user_id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

function toSoloThread(row: SoloThreadRow): SoloThread {
  return {
    id: row.id,
    title: row.title,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function latestThreadId(db: Parameters<typeof one>[0], userId: string): Promise<string | null> {
  const row = await one<{ id: string }>(
    db,
    "SELECT id FROM solo_threads WHERE user_id = $uid ORDER BY updated_at DESC, created_at DESC, id DESC LIMIT 1",
    { uid: userId },
  );
  return row?.id ?? null;
}

async function createGuestThread(db: Parameters<typeof one>[0], userId: string): Promise<string> {
  const id = newId("solo_");
  const now = nowIso();
  await run(
    db,
    "INSERT INTO solo_threads (id, user_id, title, created_at, updated_at) VALUES ($id, $uid, $title, $now, $now)",
    {
      id,
      uid: userId,
      title: "",
      now,
    },
  );
  return id;
}

function guestSession(userId: string, threadId: string, expiresAt: number): GuestSoloSession {
  return {
    guestId: userId,
    threadId,
    expiresAt: new Date(expiresAt).toISOString(),
  };
}

export function registerDialogueSolo(implementer: DialogueImplementer) {
  const get = implementer.solo.guest.get.handler(async ({ context }) => {
    const ports = context.dialoguePorts;
    if (context.principal.kind === "disabled") fail(403, "account_disabled");
    if (context.principal.kind !== "ok" || !context.principal.user.isAnonymous) return null;
    const userId = context.principal.user.id;
    const threadId = await latestThreadId(ports.db, userId);
    const expiresAt = await anonymousExpiryOf(ports.db, userId);
    if (!threadId || expiresAt === null) return null;
    return guestSession(userId, threadId, expiresAt);
  });

  const start = implementer.solo.guest.start.handler(async ({ input, context }) => {
    const ports = context.dialoguePorts;
    if (context.principal.kind === "disabled") fail(403, "account_disabled");
    if (context.principal.kind === "ok") {
      const user = context.principal.user;
      if (!user.isAnonymous) fail(409, "conflict");
      const expiresAt = await anonymousExpiryOf(ports.db, user.id);
      if (expiresAt === null) fail(401, "unauthorized");
      const threadId = input.fresh
        ? await createGuestThread(ports.db, user.id)
        : ((await latestThreadId(ports.db, user.id)) ?? (await createGuestThread(ports.db, user.id)));
      return guestSession(user.id, threadId, expiresAt);
    }
    const sink = headersCookieSink(context.resHeaders);
    const scope = {
      env: { AUTH_SECRET: ports.authSecret, ENVIRONMENT: ports.environment },
      req: { url: context.url },
    };
    let started: Awaited<ReturnType<typeof startAnonymousAccountSession>>;
    try {
      started = await startAnonymousAccountSession(ports.db, scope, sink, {
        name: anonymousNameOf(context.lang),
        lang: context.lang,
      });
    } catch (error) {
      console.warn("[solo] anonymous start failed", error);
      fail(500, "internal_error");
    }
    const threadId = await createGuestThread(ports.db, started.user.id);
    return guestSession(started.user.id, threadId, started.expiresAt);
  });

  const list = implementer.solo.threads.list.handler(async ({ context }) => {
    const ports = context.dialoguePorts;
    const user = requireUserOf(context);
    const rows = await all<SoloThreadRow>(
      ports.db,
      "SELECT id, user_id, title, created_at, updated_at FROM solo_threads WHERE user_id = $uid ORDER BY updated_at DESC",
      { uid: user.id },
    );
    return rows.map(toSoloThread);
  });

  const create = implementer.solo.threads.create.handler(async ({ input, context }) => {
    const ports = context.dialoguePorts;
    const user = requireUserOf(context);
    const id = newId("solo_");
    const now = nowIso();
    const title = input.title?.trim() ?? "";
    await run(
      ports.db,
      "INSERT INTO solo_threads (id, user_id, title, created_at, updated_at) VALUES ($id, $uid, $title, $now, $now)",
      { id, uid: user.id, title, now },
    );
    return { id, title, createdAt: now, updatedAt: now };
  });

  const find = implementer.solo.threads.find.handler(async ({ input, context }) => {
    const ports = context.dialoguePorts;
    const user = requireUserOf(context);
    const row = await one<SoloThreadRow>(
      ports.db,
      "SELECT id, user_id, title, created_at, updated_at FROM solo_threads WHERE id = $id AND user_id = $uid",
      { id: input.id, uid: user.id },
    );
    if (!row) fail(404, "not_found");
    return toSoloThread(row);
  });

  const rename = implementer.solo.threads.rename.handler(async ({ input, context }) => {
    const ports = context.dialoguePorts;
    const user = requireUserOf(context);
    const { id, title } = input;
    const now = nowIso();
    const existing = await one<SoloThreadRow>(
      ports.db,
      "SELECT id, user_id, title, created_at, updated_at FROM solo_threads WHERE id = $id AND user_id = $uid",
      { id, uid: user.id },
    );
    if (!existing) fail(404, "not_found");
    await run(ports.db, "UPDATE solo_threads SET title = $title, updated_at = $now WHERE id = $id AND user_id = $uid", {
      id,
      uid: user.id,
      title,
      now,
    });
    return { id: existing.id, title, createdAt: existing.created_at, updatedAt: now };
  });

  const remove = implementer.solo.threads.remove.handler(async ({ input, context }) => {
    const ports = context.dialoguePorts;
    const user = requireUserOf(context);
    const existing = await one<SoloThreadRow>(
      ports.db,
      "SELECT id FROM solo_threads WHERE id = $id AND user_id = $uid",
      { id: input.id, uid: user.id },
    );
    if (!existing) fail(404, "not_found");
    await run(ports.db, "DELETE FROM solo_threads WHERE id = $id AND user_id = $uid", {
      id: input.id,
      uid: user.id,
    });
    try {
      await ports.soloChat.getByName(`${user.id}:${input.id}`).disconnectMember(user.id);
    } catch (error) {
      console.warn("solo thread disconnect failed", error);
    }
    return undefined;
  });

  return {
    guest: { get, start },
    threads: { list, create, find, rename, remove },
  };
}
