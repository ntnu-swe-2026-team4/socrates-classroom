import type { ClassroomInviteScope } from "@socrates/contract";

export const inviteScopeLabels = {
  classroom: "room_invite_classroom",
  activity_guest: "room_invite_guest",
  classroom_activity: "room_invite_classroom_activity",
} as const satisfies Record<ClassroomInviteScope, string>;

export function isClassroomInviteScope(value: string): value is ClassroomInviteScope {
  return value in inviteScopeLabels;
}

const pendingInviteKey = "socrates:classroom-invite-return";
function isInvitePath(path: string) {
  if (/^\/join\/i\/[a-f0-9]{32}$/.test(path)) return true;
  const match = /^\/join\/[a-z0-9]{6}(?:\?draft=(.+))?$/.exec(path);
  if (!match) return false;
  const draft = match[1];
  if (!draft) return true;
  try {
    return encodeURIComponent(decodeURIComponent(draft)) === draft;
  } catch {
    return false;
  }
}

export function rememberClassroomInvite(next: string) {
  try {
    if (isInvitePath(next)) {
      sessionStorage.setItem(pendingInviteKey, JSON.stringify({ next, expiresAt: Date.now() + 15 * 60_000 }));
    } else {
      sessionStorage.removeItem(pendingInviteKey);
    }
  } catch {
    return;
  }
}

export function takeClassroomInvite(): string | undefined {
  try {
    const raw = sessionStorage.getItem(pendingInviteKey);
    if (!raw) return undefined;
    sessionStorage.removeItem(pendingInviteKey);
    const saved: unknown = JSON.parse(raw);
    if (typeof saved !== "object" || saved === null) return undefined;
    const next: unknown = Reflect.get(saved, "next");
    const expiresAt: unknown = Reflect.get(saved, "expiresAt");
    if (typeof next === "string" && isInvitePath(next) && typeof expiresAt === "number" && expiresAt > Date.now()) {
      return next;
    }
  } catch {
    return undefined;
  }
  return undefined;
}
