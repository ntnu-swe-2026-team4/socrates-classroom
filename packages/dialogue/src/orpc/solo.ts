import type { GuestSoloSession, SoloThread } from "@socrates/contract";
import { GUEST_SOLO_COOKIE, all, cookieValue, fail, lookupGuestSolo, newId, nowIso, one, run } from "@socrates/lib";
import { headersCookieSink, startGuestSoloSession } from "@socrates/lib/session";
import { requireUserOf, type DialogueImplementer } from "./ports";
import type { SoloChatNamespace } from "../env";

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

async function guestSession(
  held: NonNullable<Awaited<ReturnType<typeof lookupGuestSolo>>>,
  soloChat: SoloChatNamespace,
): Promise<GuestSoloSession> {
  const locked = await soloChat.getByName(`guest:${held.guestId}:${held.threadId}`).guidanceLocked();
  return {
    guestId: held.guestId,
    threadId: held.threadId,
    ...(locked && { guidanceLocked: true as const }),
    expiresAt: new Date(held.expiresAt).toISOString(),
  };
}

export function registerDialogueSolo(implementer: DialogueImplementer) {
  const get = implementer.solo.guest.get.handler(async ({ context }) => {
    const ports = context.dialoguePorts;
    const held = await lookupGuestSolo(
      { env: { AUTH_SECRET: ports.authSecret } },
      cookieValue(context.cookieHeader, GUEST_SOLO_COOKIE),
    );
    return held ? guestSession(held, ports.soloChat) : null;
  });

  const start = implementer.solo.guest.start.handler(async ({ input, context }) => {
    const ports = context.dialoguePorts;
    const held = await lookupGuestSolo(
      { env: { AUTH_SECRET: ports.authSecret } },
      cookieValue(context.cookieHeader, GUEST_SOLO_COOKIE),
    );
    if (held && !input.fresh) return guestSession(held, ports.soloChat);
    const guestId = held?.guestId ?? newId("g_");
    const threadId = newId("solo_");
    const sink = headersCookieSink(context.resHeaders);
    const session = await startGuestSoloSession(
      { env: { AUTH_SECRET: ports.authSecret, ENVIRONMENT: ports.environment }, req: { url: context.url } },
      sink,
      guestId,
      threadId,
    );
    return {
      guestId: session.guestId,
      threadId: session.threadId,
      expiresAt: new Date(session.expiresAt).toISOString(),
    };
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
    const locked = await ports.soloChat.getByName(`${user.id}:${row.id}`).guidanceLocked();
    return { ...toSoloThread(row), ...(locked && { guidanceLocked: true as const }) };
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
