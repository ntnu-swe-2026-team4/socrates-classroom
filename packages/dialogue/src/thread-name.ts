export interface ChatThreadName {
  readonly activityId: string;
  readonly participantId: string;
}

export interface SoloThreadName {
  readonly userId: string;
  readonly threadId: string;
}

export function parseChatThreadName(raw: string | undefined): ChatThreadName | null {
  const [activityId, participantId, extra] = raw?.split(":") ?? [];
  return activityId && participantId && extra === undefined ? { activityId, participantId } : null;
}

export function parseSoloThreadName(raw: string | undefined): SoloThreadName | null {
  const [userId, threadId, extra] = raw?.split(":") ?? [];
  return userId && threadId && extra === undefined ? { userId, threadId } : null;
}
