import { DurableObject } from "cloudflare:workers";
import type { ClassroomEvent, ClassroomEventResource } from "@socrates/contract";
import { fail, PRINCIPAL_HEADER, parsePrincipal, principalRequest, type Principal } from "@socrates/lib";
import type { Db } from "@socrates/lib/d1";
import { classroomAccess } from "./services/members";
import type { ClassroomEnv, ClassroomEventsNamespace, ClassroomEventsPublisher } from "./env";

interface ConnectionIdentity {
  userId: string;
  version: number;
  expiresAt: number;
}

function connectionIdentityOf(attachment: unknown): ConnectionIdentity | null {
  if (typeof attachment !== "object" || attachment === null || Array.isArray(attachment)) return null;
  const userId: unknown = Reflect.get(attachment, "userId");
  const version: unknown = Reflect.get(attachment, "version");
  const expiresAt: unknown = Reflect.get(attachment, "expiresAt");
  if (typeof userId !== "string" || typeof version !== "number" || typeof expiresAt !== "number") return null;
  return { userId, version, expiresAt };
}

export class ClassroomEvents extends DurableObject<ClassroomEnv> {
  async fetch(request: Request): Promise<Response> {
    const origin = new URL(request.url).origin;
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") return new Response(null, { status: 426 });
    if (request.headers.get("Origin") !== origin) return new Response(null, { status: 403 });

    const principal = parsePrincipal(request.headers.get(PRINCIPAL_HEADER));
    if (principal?.kind !== "member" || principal.grantedFor !== this.ctx.id.name) {
      return new Response(null, { status: 401 });
    }

    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server, [principal.userId]);
    server.serializeAttachment({
      userId: principal.userId,
      version: principal.version,
      expiresAt: principal.expiresAt,
    } satisfies ConnectionIdentity);
    server.send(JSON.stringify({ type: "ready" } satisfies ClassroomEvent));
    return new Response(null, { status: 101, webSocket: client });
  }

  async publish(resource: ClassroomEventResource, removedUserId?: string): Promise<void> {
    if (removedUserId) this.#closeUser(removedUserId);
    const now = Date.now();
    const event = JSON.stringify({ type: "classroom.changed", resource } satisfies ClassroomEvent);
    for (const socket of this.ctx.getWebSockets()) {
      if (socket.readyState !== WebSocket.OPEN) continue;
      const identity = connectionIdentityOf(socket.deserializeAttachment());
      if (identity === null || identity.expiresAt <= now) {
        socket.close(1008, "Classroom access revoked");
        continue;
      }
      socket.send(event);
    }
  }

  async disconnectUser(userId: string): Promise<void> {
    this.#closeUser(userId);
  }

  #closeUser(userId: string): void {
    for (const socket of this.ctx.getWebSockets(userId)) {
      socket.close(1008, "Classroom access revoked");
    }
  }

  webSocketMessage(socket: WebSocket): void {
    socket.close(1008, "Classroom events are server-to-client");
  }
}

export async function classroomEventsUpgrade(
  ports: { db: Db; classroomEvents: ClassroomEventsNamespace },
  classroomId: string,
  user: { id: string; emailVerified: boolean },
  session: { version: number; expiresAt: number },
  request: Request,
): Promise<Response> {
  if (!user.emailVerified) fail(403, "email_unverified");
  const { classroom } = await classroomAccess(ports.db, classroomId, user);
  const principal: Principal = {
    kind: "member",
    userId: user.id,
    version: session.version,
    expiresAt: session.expiresAt,
    grantedFor: classroom.id,
    maySubmit: false,
  };
  return ports.classroomEvents.getByName(classroom.id).fetch(principalRequest(request, principal));
}

export async function publishClassroom(
  env: { ClassroomEvents?: ClassroomEventsPublisher },
  classroomId: string,
  resource: ClassroomEventResource,
  removedUserId?: string,
) {
  const namespace = env.ClassroomEvents;
  if (!namespace) return;
  try {
    await namespace.getByName(classroomId).publish(resource, removedUserId);
  } catch (error) {
    console.warn("classroom event delivery failed", error);
  }
}
