import { z } from "zod";
import type { GuestSoloSession, SoloThread } from "@socrates/contract";
import {
  GuestSoloStartInputSchema,
  SoloThreadCreateInputSchema,
  SoloThreadUpdateInputSchema,
} from "@socrates/contract";
import {
  GUEST_SOLO_COOKIE,
  PARTICIPANT_COOKIE,
  all,
  cookieValue,
  lookupGuestSolo,
  lookupParticipant,
  newId,
  nowIso,
  one,
  run,
} from "@socrates/lib";
import { fail } from "@socrates/lib";
import { enforceIpLimitByHeader } from "@socrates/lib/http";
import { headersCookieSink, startGuestSoloSession } from "@socrates/lib/session";
import type { RestContext } from "@socrates/contract/orpc";
import type { DialoguePorts } from "./ports";
import { requireUserOf } from "./ports";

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

function guestSession(held: NonNullable<Awaited<ReturnType<typeof lookupGuestSolo>>>): GuestSoloSession {
  return {
    guestId: held.guestId,
    threadId: held.threadId,
    expiresAt: new Date(held.expiresAt).toISOString(),
  };
}

/** Structural surface of the dialogue implementer this module needs. The
 * register function is generic over the real implementer so `ReturnType<...>`
 * infers the implemented procedures without re-deriving oRPC's deep generics. */
interface SoloImplementer {
  solo: {
    guest: {
      get: { handler(h: (options: { input: unknown }) => unknown): unknown };
      start: { handler(h: (options: { input: unknown }) => unknown): unknown };
    };
    threads: {
      list: { handler(h: (options: { input: unknown }) => unknown): unknown };
      create: { handler(h: (options: { input: unknown }) => unknown): unknown };
      find: { handler(h: (options: { input: { id: string } }) => unknown): unknown };
      rename: { handler(h: (options: { input: unknown }) => unknown): unknown };
      remove: { handler(h: (options: { input: { id: string } }) => unknown): unknown };
    };
  };
}

export function registerDialogueSolo<I extends SoloImplementer>(
  implementer: I,
  ports: DialoguePorts,
  context: RestContext,
) {
  const sink = context.resHeaders ? headersCookieSink(context.resHeaders) : undefined;

  const get = implementer.solo.guest.get.handler(async () => {
    const held = await lookupGuestSolo(
      { env: { AUTH_SECRET: ports.authSecret } },
      cookieValue(context.cookieHeader, GUEST_SOLO_COOKIE),
    );
    return held ? guestSession(held) : null;
  });

  const start = implementer.solo.guest.start.handler(async ({ input }) => {
    const parsed = GuestSoloStartInputSchema.parse(input);
    await enforceIpLimitByHeader(ports.rateLimiter, ports.connectingIp, "guest-solo", 20);
    const held = await lookupGuestSolo(
      { env: { AUTH_SECRET: ports.authSecret } },
      cookieValue(context.cookieHeader, GUEST_SOLO_COOKIE),
    );
    if (held && !parsed.fresh) return guestSession(held);
    const guestId = held?.guestId ?? newId("g_");
    const threadId = newId("solo_");
    if (!sink) fail(500, "internal_error");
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

  const list = implementer.solo.threads.list.handler(async () => {
    const user = requireUserOf(context);
    const rows = await all<SoloThreadRow>(
      ports.db,
      "SELECT id, user_id, title, created_at, updated_at FROM solo_threads WHERE user_id = $uid ORDER BY updated_at DESC",
      { uid: user.id },
    );
    return rows.map(toSoloThread);
  });

  const create = implementer.solo.threads.create.handler(async ({ input }) => {
    const user = requireUserOf(context);
    const parsed = SoloThreadCreateInputSchema.parse(input);
    const id = newId("solo_");
    const now = nowIso();
    const title = parsed.title?.trim() ?? "";
    await run(
      ports.db,
      "INSERT INTO solo_threads (id, user_id, title, created_at, updated_at) VALUES ($id, $uid, $title, $now, $now)",
      { id, uid: user.id, title, now },
    );
    return { id, title, createdAt: now, updatedAt: now };
  });

  const find = implementer.solo.threads.find.handler(async ({ input }) => {
    const user = requireUserOf(context);
    const row = await one<SoloThreadRow>(
      ports.db,
      "SELECT id, user_id, title, created_at, updated_at FROM solo_threads WHERE id = $id AND user_id = $uid",
      { id: input.id, uid: user.id },
    );
    if (!row) fail(404, "not_found");
    return toSoloThread(row);
  });

  const rename = implementer.solo.threads.rename.handler(async ({ input }) => {
    const user = requireUserOf(context);
    const parsed = SoloThreadUpdateInputSchema.extend({ id: z.string() }).parse(input);
    const { id, title } = parsed;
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

  const remove = implementer.solo.threads.remove.handler(async ({ input }) => {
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

  void lookupParticipant;
  void PARTICIPANT_COOKIE;

  return {
    get,
    start,
    threads: { list, create, find, rename, remove },
  } as {
    get: ReturnType<I["solo"]["guest"]["get"]["handler"]>;
    start: ReturnType<I["solo"]["guest"]["start"]["handler"]>;
    threads: {
      list: ReturnType<I["solo"]["threads"]["list"]["handler"]>;
      create: ReturnType<I["solo"]["threads"]["create"]["handler"]>;
      find: ReturnType<I["solo"]["threads"]["find"]["handler"]>;
      rename: ReturnType<I["solo"]["threads"]["rename"]["handler"]>;
      remove: ReturnType<I["solo"]["threads"]["remove"]["handler"]>;
    };
  };
}
