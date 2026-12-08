export interface ChatThreadName {
  readonly activityId: string;
  readonly participantId: string;
}

export type SoloThreadName =
  | { readonly kind: "member"; readonly userId: string; readonly threadId: string }
  | { readonly kind: "guest"; readonly guestId: string; readonly threadId: string };

export function parseChatThreadName(raw: string | undefined): ChatThreadName | null {
  const [activityId, participantId, extra] = raw?.split(":") ?? [];
  return activityId && participantId && extra === undefined ? { activityId, participantId } : null;
}

export function parseSoloThreadName(raw: string | undefined): SoloThreadName | null {
  const parts = raw?.split(":") ?? [];
  if (parts.length === 2) {
    const [userId, threadId] = parts;
    return userId && userId !== "guest" && threadId ? { kind: "member", userId, threadId } : null;
  }
  if (parts.length === 3 && parts[0] === "guest") {
    const [, guestId, threadId] = parts;
    return guestId && threadId ? { kind: "guest", guestId, threadId } : null;
  }
  return null;
}
