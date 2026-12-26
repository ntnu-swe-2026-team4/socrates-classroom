import { DialogueGuidanceSchema, type DialogueGuidance } from "@socrates/contract";
import { one } from "@socrates/lib";
import type { SocketIdentity } from "./ws/sockets";

const GUIDANCE_KEY = "dialogueGuidance";

export function guidanceOf(storage: DurableObjectStorage) {
  return storage.get<DialogueGuidance>(GUIDANCE_KEY);
}

async function accountChoice(db: D1Database, userId: string) {
  const row = await one<{ choice: unknown }>(
    db,
    "SELECT CASE WHEN json_valid(preferences) THEN json_extract(preferences, '$.dialogueGuidance') END AS choice FROM users WHERE id = $uid",
    { uid: userId },
  );
  return row?.choice;
}

export async function rememberGuidance(
  storage: DurableObjectStorage,
  db: D1Database,
  identity: SocketIdentity,
  request: Request,
  activityId?: string,
) {
  if (await guidanceOf(storage)) return;
  const requested =
    identity.kind === "guest"
      ? new URL(request.url).searchParams.get("guidance")
      : await accountChoice(db, identity.userId);
  const choice = DialogueGuidanceSchema.safeParse(requested);
  if (!choice.success) return;
  if (activityId) {
    const pinned = await one<{ dialogue_guidance: DialogueGuidance }>(
      db,
      "UPDATE activity_participants SET dialogue_guidance = COALESCE(dialogue_guidance, $choice) WHERE activity_id = $aid AND id = $pid AND EXISTS (SELECT 1 FROM activities WHERE id = $aid AND finished_at IS NULL) RETURNING dialogue_guidance",
      { aid: activityId, pid: identity.participantId, choice: choice.data },
    );
    if (pinned) await storage.put(GUIDANCE_KEY, pinned.dialogue_guidance);
    return;
  }
  await storage.transaction(async (tx) => {
    if ((await tx.get(GUIDANCE_KEY)) === undefined) await tx.put(GUIDANCE_KEY, choice.data);
  });
}
