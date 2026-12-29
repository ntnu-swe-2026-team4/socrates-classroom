import {
  ApiError,
  AxisSchema,
  type ActivityMode,
  type Axis,
  coerceLangOrNull,
  type Lang,
  type ReportAxes,
  type Topic,
  type TopicDraft,
  type User,
} from "@socrates/contract";
import type { Db, SqlEntry } from "@socrates/lib";
import { all, batch, one, run } from "@socrates/lib";
import {
  classroomById,
  fail,
  memberOfClassroom,
  newId,
  nowIso,
  topicById,
  uniqueViolationColumns,
} from "@socrates/lib";
import type { ParticipantIdentity } from "@socrates/lib";
import type { ClassroomRow, MemberRow, TopicRow } from "@socrates/lib";

export type { ClassroomRow, MemberRow, TopicRow };
import { enqueueTopicTranslations, inheritTopicTranslations } from "./topic-translation-sql";
import {
  topicTranslationsFor,
  type TopicTranslationContext,
  type TopicTranslationRequest,
} from "./topic-translation-jobs";
import { topicPoolSql, topicScope, topicVisibleTo } from "./topic-visibility";

export interface ActivityRow {
  id: string;
  classroom_id: string;
  topic_id: string;
  mode: ActivityMode;
  report_axes: ReportAxes | null;
  topic_axes: string;
  engagement_to_class: 0 | 1;
  engagement_to_student: 0 | 1;
  join_code: string | null;
  idle_timeout_minutes: number;
  created_at: string;
  finished_at: string | null;
}

interface TranslationJobRow {
  job_status: string | null;
  job_at: number;
}

const TRANSLATION_JOB_COLUMNS = "j.status AS job_status, COALESCE(j.available_at, j.lease_until, 0) AS job_at";

interface LocalizedTopicRow extends TopicRow, TranslationJobRow {
  localized_title: string | null;
  localized_statement: string | null;
  localized_summary: string | null;
  localized_prompts: string | null;
  localized_axes: string | null;
}

const LOCALIZED_TOPIC = `SELECT topics.*, v.title AS localized_title, v.statement AS localized_statement,
  v.summary AS localized_summary, v.prompts AS localized_prompts, v.axes AS localized_axes, ${TRANSLATION_JOB_COLUMNS}
  FROM topics
  LEFT JOIN topic_translations v ON v.topic_id = topics.id AND v.lang = $lang
  LEFT JOIN topic_translation_jobs j ON j.topic_id = topics.id
    AND j.target = CASE WHEN topics.source_lang IS NULL THEN 'source' ELSE $lang END`;

export interface ParticipantRow {
  activity_id: string;
  id: string;
  user_id: string | null;
  kind: "member" | "guest" | "teacher";
  display_name: string;
  tos_accepted_at: string | null;
  joined_at: string;
}

export type ParticipantKind = "member" | "guest";

export function effectiveParticipantKind(requested: ParticipantKind, isClassroomMember: boolean): ParticipantKind {
  return requested === "member" || isClassroomMember ? "member" : "guest";
}

export function displayKindOf(kind: ParticipantRow["kind"]): ParticipantKind {
  return kind === "guest" ? "guest" : "member";
}

export function memberOfClassroomSql(classroomColumn: string, uidParam: string): string {
  return `EXISTS (SELECT 1 FROM members m WHERE m.classroom_id = ${classroomColumn} AND m.user_id = ${uidParam})`;
}

export function participantKindCaseSql(memberExistsSql: string, requestedKindParam: string): string {
  return `CASE WHEN ${requestedKindParam} = 'member' OR ${memberExistsSql} THEN 'member' ELSE 'guest' END`;
}

export function activityOpenSql(activityIdParam: string): string {
  return `EXISTS (SELECT 1 FROM activities WHERE id = ${activityIdParam} AND finished_at IS NULL)`;
}

async function activityFinished(db: Db, activityId: string): Promise<boolean> {
  const row = await one<{ finished: number }>(
    db,
    "SELECT finished_at IS NOT NULL AS finished FROM activities WHERE id = $id",
    { id: activityId },
  );
  return (row?.finished ?? 0) === 1;
}

export function parsePrompts(row: TopicRow): Topic {
  const axes = axesFromJson(row.axes);
  return {
    id: row.id,
    classroomId: row.classroom_id,
    title: row.title,
    statement: row.statement,
    ...(row.summary ? { summary: row.summary } : {}),
    prompts: readPrompts(row.prompts),
    axes,
    sourceLang: coerceLangOrNull(row.source_lang),
    axesSourceLang: coerceLangOrNull(row.axes_source_lang) ?? coerceLangOrNull(row.source_lang),
    sourceAxes: axes,
  };
}

export function axesFromJson(raw: string): Axis[] {
  return AxisSchema.array().catch([]).parse(JSON.parse(raw));
}

function translationStatus(ready: boolean, jobStatus: string | null): Topic["translationStatus"] {
  if (ready) return "ready";
  if (jobStatus === "failed") return "failed";
  if (jobStatus === "pending" || jobStatus === "running") return "pending";
}

export function topicTranslationStatus(
  topic: Topic,
  lang: Lang,
  hasText: boolean,
  hasAxes: boolean,
  jobStatus: string | null,
): Topic["translationStatus"] {
  const needsAxes = topic.axes.length > 0 && (topic.axesSourceLang ?? topic.sourceLang) !== lang;
  return translationStatus((topic.sourceLang === lang || hasText) && (!needsAxes || hasAxes), jobStatus);
}

export interface ActivityTopicRow extends TranslationJobRow {
  topic_title: string | null;
  text_ready: 0 | 1;
}

export const ACTIVITY_TOPIC_COLUMNS = `COALESCE(v.title, t.title) AS topic_title,
  (t.source_lang IS $lang OR v.title IS NOT NULL) AS text_ready, ${TRANSLATION_JOB_COLUMNS}`;

export const ACTIVITY_TOPIC_JOINS = `LEFT JOIN topic_translations v ON v.topic_id = t.id AND v.lang = $lang
  LEFT JOIN topic_translation_jobs j ON j.topic_id = t.id
    AND j.target = CASE WHEN t.source_lang IS NULL THEN 'source' ELSE $lang END`;

export function activityTopicFields(row: ActivityTopicRow, topicId: string, translations: TopicTranslationRequest) {
  return {
    topicTitle: row.topic_title ?? "",
    translationStatus: translations.request(
      topicId,
      translationStatus(row.text_ready === 1, row.job_status),
      row.job_at,
    ),
  };
}

export async function activityTopicTitle(ctx: TopicTranslationContext, topicId: string) {
  const translations = topicTranslationsFor(ctx);
  const row = await one<ActivityTopicRow>(
    ctx.env.DB,
    `SELECT ${ACTIVITY_TOPIC_COLUMNS} FROM topics t ${ACTIVITY_TOPIC_JOINS} WHERE t.id = $id`,
    { id: topicId, lang: translations.lang },
  );
  if (!row) fail(404, "not_found");
  const fields = activityTopicFields(row, topicId, translations);
  await translations.start();
  return fields;
}

function localizedTopic(row: LocalizedTopicRow, translations: TopicTranslationRequest): Topic {
  const { lang } = translations;
  const original = parsePrompts(row);
  const hasText = row.localized_title !== null;
  const needsAxes = original.axes.length > 0 && original.axesSourceLang !== lang;
  return {
    ...original,
    title: row.localized_title ?? original.title,
    statement: row.localized_statement ?? original.statement,
    summary: hasText ? (row.localized_summary ?? undefined) : original.summary,
    prompts: row.localized_prompts === null ? original.prompts : readPrompts(row.localized_prompts),
    axes: needsAxes && row.localized_axes !== null ? axesFromJson(row.localized_axes) : original.axes,
    sourceTitle: original.title,
    sourceStatement: original.statement,
    ...(original.summary ? { sourceSummary: original.summary } : {}),
    sourcePrompts: original.prompts,
    sourceAxes: original.axes,
    translationStatus: translations.request(
      row.id,
      topicTranslationStatus(original, lang, hasText, row.localized_axes !== null, row.job_status),
      row.job_at,
    ),
  };
}

export async function listTopics(ctx: TopicTranslationContext, pool: SqlEntry): Promise<Topic[]> {
  const translations = topicTranslationsFor(ctx);
  const rows = await all<LocalizedTopicRow>(
    ctx.env.DB,
    `${LOCALIZED_TOPIC} WHERE ${pool.sql} ORDER BY created_at, id`,
    {
      ...pool.params,
      lang: translations.lang,
    },
  );
  const topics = rows.map((row) => localizedTopic(row, translations));
  await translations.start();
  return topics;
}

export function normalizeTopicText(text: string): string {
  return text.toLowerCase().replaceAll(/[^\p{L}\p{N}]+/gu, "");
}

export function systemTopicMatchRank(direction: string, title: string): number {
  const needle = normalizeTopicText(direction);
  if (needle.length < 2) return 0;
  const haystack = normalizeTopicText(title);
  if (haystack === needle) return 2;
  if (haystack.includes(needle) || needle.includes(haystack)) return 1;
  return 0;
}

function topicDraftOf(topic: Topic, lang: Lang): TopicDraft {
  const localizedAxes = topic.sourceAxes !== undefined && serializeAxes(topic.axes) !== serializeAxes(topic.sourceAxes);
  return {
    id: topic.id,
    title: topic.title,
    statement: topic.statement,
    ...(topic.summary ? { summary: topic.summary } : {}),
    prompts: topic.prompts,
    axes: topic.axes,
    sourceLang: topic.sourceLang,
    axesSourceLang: localizedAxes ? lang : topic.axesSourceLang,
  };
}

export async function matchSystemTopicDraft(
  ctx: TopicTranslationContext,
  userId: string,
  direction: string,
): Promise<TopicDraft | null> {
  let best: { draft: TopicDraft; rank: number; titleLength: number } | null = null;
  for (const topic of await listTopics(ctx, topicPoolSql(["system"], { userId }))) {
    const rank = systemTopicMatchRank(direction, topic.title);
    if (rank === 0) continue;
    if (!best || rank > best.rank || (rank === best.rank && topic.title.length > best.titleLength)) {
      best = { draft: topicDraftOf(topic, ctx.lang), rank, titleLength: topic.title.length };
    }
  }
  return best?.draft ?? null;
}

export function serializeAxes(axes: Axis[]): string {
  return JSON.stringify(axes.map(({ name, left, right }) => ({ name, left, right })));
}

const FIND_CLASSROOM_TOPIC =
  "SELECT * FROM topics WHERE classroom_id = $cid AND title = $title AND statement = $statement AND axes = $axes AND deleted_at IS NULL ORDER BY created_at, id LIMIT 1";
const FIND_PERSONAL_TOPIC =
  "SELECT * FROM topics WHERE classroom_id IS NULL AND owner_id = $uid AND title = $title AND statement = $statement AND axes = $axes AND deleted_at IS NULL ORDER BY created_at, id LIMIT 1";

export interface TopicInsertInput {
  id: string;
  ownerId: string;
  classroomId: string | null;
  copiedFrom?: string | null;
  title: string;
  statement: string;
  summary?: string | null;
  prompts: string[];
  axes: Axis[];
  sourceLang?: Lang | null;
  axesLang?: Lang | null;
  inheritAxes?: boolean;
}

export function findClassroomTopicByContent(
  db: Db,
  classroomId: string,
  input: { title: string; statement: string; axes: Axis[] },
): Promise<TopicRow | null> {
  return one<TopicRow>(db, FIND_CLASSROOM_TOPIC, {
    cid: classroomId,
    title: input.title,
    statement: input.statement,
    axes: serializeAxes(input.axes),
  });
}

export async function createOrGetTopic(db: Db, input: TopicInsertInput): Promise<{ row: TopicRow; created: boolean }> {
  const classroom = input.classroomId !== null;
  const conflictTarget = classroom
    ? "(classroom_id, title, statement, axes) WHERE classroom_id IS NOT NULL AND deleted_at IS NULL"
    : "(owner_id, title, statement, axes) WHERE classroom_id IS NULL AND owner_id IS NOT NULL AND deleted_at IS NULL";
  const params = {
    id: input.id,
    uid: input.ownerId,
    cid: input.classroomId,
    from: input.copiedFrom ?? null,
    title: input.title,
    statement: input.statement,
    summary: input.summary ?? null,
    prompts: JSON.stringify(input.prompts),
    axes: serializeAxes(input.axes),
    sourceLang: input.sourceLang ?? null,
    axesLang: input.axesLang ?? null,
    at: nowIso(),
  };
  const [inserted, found] = await batch<TopicRow>(db, [
    {
      sql: `INSERT INTO topics (id, owner_id, classroom_id, copied_from, title, statement, summary, prompts, axes, source_lang, axes_source_lang, created_at) VALUES ($id, $uid, $cid, $from, $title, $statement, $summary, $prompts, $axes, $sourceLang, $axesLang, $at) ON CONFLICT ${conflictTarget} DO NOTHING`,
      params,
    },
    { sql: classroom ? FIND_CLASSROOM_TOPIC : FIND_PERSONAL_TOPIC, params },
    ...(input.copiedFrom ? [inheritTopicTranslations(input.id, input.copiedFrom, input.inheritAxes === true)] : []),
    ...enqueueTopicTranslations(input.id),
  ]);
  const row = found?.results?.[0] ?? null;
  if (!row) fail(500, "internal_error");
  return { row, created: (inserted?.meta.changes ?? 0) > 0 };
}

export function topicCopyInsert(
  source: TopicRow,
  input: { id: string; userId: string; classroomId: string; axes?: Axis[]; axesLang?: Lang },
  condition?: SqlEntry,
): SqlEntry[] {
  return [
    {
      sql: `INSERT INTO topics (id, owner_id, classroom_id, copied_from, title, statement, summary, prompts, axes, source_lang, axes_source_lang, created_at)
      SELECT $id, $uid, $cid, $from, $title, $statement, $summary, $prompts, $axes, $sourceLang, $axesLang, $at ${condition ? `WHERE ${condition.sql}` : "WHERE 1"}
      ON CONFLICT (classroom_id, title, statement, axes) WHERE classroom_id IS NOT NULL AND deleted_at IS NULL DO NOTHING`,
      params: {
        ...condition?.params,
        id: input.id,
        uid: input.userId,
        cid: input.classroomId,
        from: source.id,
        title: source.title,
        statement: source.statement,
        summary: source.summary,
        prompts: source.prompts,
        axes: input.axes ? serializeAxes(input.axes) : source.axes,
        sourceLang: coerceLangOrNull(source.source_lang),
        axesLang: (input.axes ? input.axesLang : undefined) ?? coerceLangOrNull(source.axes_source_lang),
        at: nowIso(),
      },
    },
    inheritTopicTranslations(input.id, source.id, input.axes === undefined),
    ...enqueueTopicTranslations(input.id),
  ];
}

export async function deletePersonalTopic(db: Db, topicId: string, userId: string): Promise<void> {
  const row = await one<TopicRow>(db, "SELECT * FROM topics WHERE id = $id", { id: topicId });
  if (!row || row.deleted_at !== null) fail(404, "not_found");
  if (topicScope(row) !== "personal" || row.owner_id !== userId) fail(403, "forbidden");
  await run(db, "UPDATE topics SET deleted_at = $at WHERE id = $id AND deleted_at IS NULL", {
    id: topicId,
    at: nowIso(),
  });
}

export async function deleteClassroomTopic(db: Db, classroomId: string, topicId: string): Promise<void> {
  const row = await one<TopicRow>(db, "SELECT * FROM topics WHERE id = $id AND classroom_id = $cid", {
    id: topicId,
    cid: classroomId,
  });
  if (!row) fail(404, "not_found");
  if (row.deleted_at !== null) return;
  await run(db, "UPDATE topics SET deleted_at = $at WHERE id = $id", { id: topicId, at: nowIso() });
}

function readPrompts(raw: string): string[] {
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) return [];
  return parsed.filter((prompt): prompt is string => typeof prompt === "string");
}

export async function teacherOfActivity(db: Db, activityId: string): Promise<string | null> {
  const row = await one<{ teacher_id: string }>(
    db,
    "SELECT c.teacher_id FROM activities a JOIN classrooms c ON c.id = a.classroom_id WHERE a.id = $id",
    { id: activityId },
  );
  return row?.teacher_id ?? null;
}

export async function activityOf(
  db: Db,
  activityId: string,
): Promise<{ activity: ActivityRow; classroom: ClassroomRow }> {
  const activity = await one<ActivityRow>(db, "SELECT * FROM activities WHERE id = $id", { id: activityId });
  if (!activity) fail(404, "not_found");
  const classroom = await classroomById(db, activity.classroom_id);
  if (!classroom) fail(404, "not_found");
  return { activity, classroom };
}

export async function localizedTopicOf(ctx: TopicTranslationContext, topicId: string): Promise<Topic> {
  const [topic] = await listTopics(ctx, { sql: "topics.id = $id", params: { id: topicId } });
  if (!topic) fail(404, "not_found");
  return topic;
}

export async function topicOf(db: Db, topicId: string): Promise<Topic> {
  const row = await topicById(db, topicId);
  if (!row) fail(404, "not_found");
  return parsePrompts(row);
}

export async function activityTopicText(
  db: Db,
  activityId: string,
  lang: Lang,
): Promise<{ title: string; statement: string; prompts: string[] } | null> {
  const row = await one<{ title: string; statement: string; prompts: string }>(
    db,
    `SELECT COALESCE(v.title, t.title) AS title, COALESCE(v.statement, t.statement) AS statement,
    COALESCE(v.prompts, t.prompts) AS prompts
    FROM activities a JOIN topics t ON a.topic_id = t.id
    LEFT JOIN topic_translations v ON v.topic_id = t.id AND v.lang = $lang
    WHERE a.id = $id`,
    { id: activityId, lang },
  );
  return row ? { title: row.title, statement: row.statement, prompts: readPrompts(row.prompts) } : null;
}

export interface ClassroomAccess {
  classroom: ClassroomRow;
  isTeacher: boolean;
}

export async function classroomIdsOf(db: Db, userId: string): Promise<string[]> {
  const rows = await all<{ id: string }>(
    db,
    `SELECT id FROM classrooms WHERE teacher_id = $uid OR EXISTS (
       SELECT 1 FROM members m WHERE m.classroom_id = classrooms.id AND m.user_id = $uid
     )`,
    { uid: userId },
  );
  return rows.map((row) => row.id);
}

export async function memberChatThreadsOf(
  db: Db,
  userId: string,
): Promise<Array<{ activityId: string; participantId: string }>> {
  const rows = await all<{ activity_id: string; id: string }>(
    db,
    `SELECT p.activity_id, p.id FROM activity_participants p
     JOIN activities a ON a.id = p.activity_id
     JOIN classrooms c ON c.id = a.classroom_id
     WHERE c.teacher_id = $uid OR p.user_id = $uid`,
    { uid: userId },
  );
  return rows.map((row) => ({ activityId: row.activity_id, participantId: row.id }));
}

export async function classroomAccess(db: Db, classroomId: string, user: Pick<User, "id">): Promise<ClassroomAccess> {
  const classroom = await classroomById(db, classroomId);
  if (!classroom) fail(404, "not_found");
  if (classroom.teacher_id === user.id) return { classroom, isTeacher: true };
  const member = await memberOfClassroom(db, classroom.id, user.id);
  if (!member) fail(403, "forbidden");
  return { classroom, isTeacher: false };
}

export async function topicForActivity(
  db: Db,
  topicId: string,
  classroomId: string,
  userId: string,
): Promise<TopicRow> {
  const topic = await topicById(db, topicId);
  if (!topic) fail(404, "not_found");
  if (!topicVisibleTo(topic, { userId, classroomId })) fail(404, "not_found");
  return topic;
}

export async function participantOf(db: Db, activityId: string, participantId: string): Promise<ParticipantRow | null> {
  return await one<ParticipantRow>(db, "SELECT * FROM activity_participants WHERE activity_id = $aid AND id = $pid", {
    aid: activityId,
    pid: participantId,
  });
}

export async function participantIsGuest(db: Db, activityId: string, participantId: string): Promise<boolean> {
  const row = await participantOf(db, activityId, participantId);
  return row === null || row.kind === "guest";
}

async function participantOfUser(db: Db, activityId: string, userId: string): Promise<ParticipantRow | null> {
  return await one<ParticipantRow>(
    db,
    "SELECT * FROM activity_participants WHERE activity_id = $aid AND user_id = $uid ORDER BY joined_at, id LIMIT 1",
    { aid: activityId, uid: userId },
  );
}

async function adoptParticipant(
  db: Db,
  activityId: string,
  user: Pick<User, "id" | "name">,
  kind: ParticipantKind,
  upgradeCase: string,
): Promise<ParticipantRow | null> {
  const existing = await participantOfUser(db, activityId, user.id);
  if (!existing) return null;
  if (existing.kind !== kind && existing.kind !== "teacher") {
    const updated = await one<ParticipantRow>(
      db,
      `UPDATE activity_participants SET kind = ${upgradeCase}
       WHERE activity_id = $aid AND id = $pid AND user_id = $uid RETURNING *`,
      { kind, aid: activityId, pid: existing.id, uid: user.id },
    );
    if (updated) return updated;
  }
  return existing;
}

export async function ensureParticipant(
  db: Db,
  activityId: string,
  user: Pick<User, "id" | "name">,
  tosAcceptedAt: string,
  kind: ParticipantKind = "member",
): Promise<ParticipantRow> {
  const upgradeCase = participantKindCaseSql(
    memberOfClassroomSql("(SELECT classroom_id FROM activities WHERE id = $aid)", "$uid"),
    "$kind",
  );
  const openGuard = activityOpenSql("$aid");
  let candidate = user.name;
  for (let attempt = 1; attempt <= 8; attempt++) {
    const adopted = await adoptParticipant(db, activityId, user, kind, upgradeCase);
    if (adopted) return adopted;
    const created = await one<ParticipantRow>(
      db,
      `INSERT INTO activity_participants (activity_id, id, user_id, kind, display_name, tos_accepted_at, joined_at)
       SELECT $aid, $pid, $uid, ${upgradeCase}, $name, $tos, $at
       WHERE NOT EXISTS (SELECT 1 FROM activity_participants WHERE activity_id = $aid AND user_id = $uid)
         AND ${openGuard}
       ON CONFLICT DO NOTHING RETURNING *`,
      { aid: activityId, pid: newId("p_"), uid: user.id, kind, name: candidate, tos: tosAcceptedAt, at: nowIso() },
    );
    if (created) return created;
    const lostRace = await adoptParticipant(db, activityId, user, kind, upgradeCase);
    if (lostRace) return lostRace;
    if (await activityFinished(db, activityId)) fail(409, "activity_finished");
    const holder = await one<ParticipantRow>(
      db,
      "SELECT * FROM activity_participants WHERE activity_id = $aid AND display_name = $name",
      { aid: activityId, name: candidate },
    );
    if (holder?.user_id === null && holder.kind === "guest" && (await yieldGuestName(db, activityId, candidate))) {
      continue;
    }
    candidate = `${user.name} ${attempt + 1}`;
  }
  fail(409, "name_taken");
}

async function yieldGuestName(db: Db, activityId: string, name: string): Promise<boolean> {
  for (let n = 1; n <= 9; n++) {
    const renamed = n === 1 ? `${name}（訪客）` : `${name}（訪客 ${n}）`;
    const result = await run(
      db,
      `UPDATE activity_participants SET display_name = $new
       WHERE activity_id = $aid AND display_name = $old AND user_id IS NULL AND kind = 'guest'`,
      { aid: activityId, old: name, new: renamed },
    );
    if ((result.meta?.changes ?? 0) > 0) return true;
  }
  return false;
}

export async function createGuestParticipant(
  db: Db,
  activityId: string,
  displayName: string,
  tosAcceptedAt: string,
): Promise<ParticipantRow> {
  const created = await one<ParticipantRow>(
    db,
    `INSERT INTO activity_participants (activity_id, id, user_id, kind, display_name, tos_accepted_at, joined_at)
     SELECT $aid, $pid, NULL, 'guest', $name, $tos, $at
     WHERE ${activityOpenSql("$aid")}
     ON CONFLICT DO NOTHING RETURNING *`,
    { aid: activityId, pid: newId("p_"), name: displayName, tos: tosAcceptedAt, at: nowIso() },
  );
  if (created) return created;
  if (await activityFinished(db, activityId)) fail(409, "activity_finished");
  fail(409, "name_taken");
}

export interface ActivityAccess {
  activity: ActivityRow;
  classroom: ClassroomRow;
  participant: ParticipantRow | null;
  member: MemberRow | null;
  isTeacher: boolean;
  user: Pick<User, "id"> | null;
}

export interface ActivityAccessor {
  user: Pick<User, "id"> | null;
  participant: ParticipantIdentity | null;
}

export async function activityAccess(db: Db, activityId: string, accessor: ActivityAccessor): Promise<ActivityAccess> {
  const { activity, classroom } = await activityOf(db, activityId);
  if (activity.mode === "test" && classroom.teacher_id !== accessor.user?.id) fail(403, "forbidden");
  if (accessor.user) {
    if (classroom.teacher_id === accessor.user.id) {
      return { activity, classroom, participant: null, member: null, isTeacher: true, user: accessor.user };
    }
    const member = await memberOfClassroom(db, classroom.id, accessor.user.id);
    const participant = await participantOfUser(db, activityId, accessor.user.id);
    if (!member && participant?.kind !== "guest") fail(403, "forbidden");
    return {
      activity,
      classroom,
      participant,
      member,
      isTeacher: false,
      user: accessor.user,
    };
  }
  if (accessor.participant && accessor.participant.activityId === activityId) {
    const participant = await participantOf(db, activityId, accessor.participant.participantId);
    if (participant?.kind === "guest" && participant.user_id === null) {
      return { activity, classroom, participant, member: null, isTeacher: false, user: null };
    }
  }
  fail(401, "unauthorized");
}

export interface InviteRow {
  token: string;
  activity_id: string;
  created_by: string;
  created_at: string;
  expires_at: string | null;
  revoked_at: string | null;
}

export async function resolveInvite(
  db: Db,
  token: string,
): Promise<{ invite: InviteRow; activity: ActivityRow; classroom: ClassroomRow }> {
  const invite = await one<InviteRow>(db, "SELECT * FROM activity_invites WHERE token = $token", { token });
  if (!invite) fail(404, "invite_invalid");
  if (invite.revoked_at) fail(410, "invite_revoked");
  if (invite.expires_at && invite.expires_at <= nowIso()) fail(410, "invite_expired");
  const { activity, classroom } = await activityOf(db, invite.activity_id);
  return { invite, activity, classroom };
}

export function nextRosterName(taken: ReadonlySet<string>, base: string): string {
  if (!taken.has(base)) return base;
  for (let attempt = 2; ; attempt += 1) {
    const candidate = `${base} ${attempt}`;
    if (!taken.has(candidate)) return candidate;
  }
}

export interface DisplayNameSyncPlan {
  readonly entries: readonly SqlEntry[];
  readonly classrooms: readonly string[];
}

interface MemberNameRow {
  classroom_id: string;
  name: string;
}

interface ParticipantNameRow {
  activity_id: string;
  id: string;
  display_name: string;
}

export async function planDisplayNameSync(db: Db, userId: string, name: string): Promise<DisplayNameSyncPlan> {
  const memberships = await all<MemberNameRow>(
    db,
    "SELECT classroom_id, name FROM members WHERE user_id = $uid ORDER BY classroom_id",
    { uid: userId },
  );
  const otherMembers = await all<MemberNameRow>(
    db,
    `SELECT classroom_id, name FROM members
     WHERE classroom_id IN (SELECT classroom_id FROM members WHERE user_id = $uid)
       AND user_id IS NOT $uid`,
    { uid: userId },
  );
  const takenByClassroom = new Map<string, Set<string>>();
  for (const row of otherMembers) {
    const taken = takenByClassroom.get(row.classroom_id) ?? new Set<string>();
    taken.add(row.name);
    takenByClassroom.set(row.classroom_id, taken);
  }
  const entries: SqlEntry[] = [];
  const classrooms: string[] = [];
  for (const member of memberships) {
    const assigned = nextRosterName(takenByClassroom.get(member.classroom_id) ?? new Set<string>(), name);
    if (assigned === member.name) continue;
    entries.push({
      sql: "UPDATE members SET name = $name WHERE classroom_id = $cid AND user_id = $uid",
      params: { name: assigned, cid: member.classroom_id, uid: userId },
    });
    classrooms.push(member.classroom_id);
  }

  const participants = await all<ParticipantNameRow>(
    db,
    `SELECT p.activity_id, p.id, p.display_name
     FROM activity_participants p
     WHERE p.user_id = $uid AND p.kind IS NOT 'teacher'
     ORDER BY p.activity_id, p.joined_at, p.id`,
    { uid: userId },
  );
  if (participants.length === 0) return { entries, classrooms };
  const otherParticipants = await all<{ activity_id: string; display_name: string }>(
    db,
    `SELECT p.activity_id, p.display_name FROM activity_participants p
     WHERE p.activity_id IN (
       SELECT activity_id FROM activity_participants WHERE user_id = $uid AND kind IS NOT 'teacher'
     ) AND (p.user_id IS NOT $uid OR p.kind = 'teacher')`,
    { uid: userId },
  );
  const takenByActivity = new Map<string, Set<string>>();
  for (const row of otherParticipants) {
    const taken = takenByActivity.get(row.activity_id) ?? new Set<string>();
    taken.add(row.display_name);
    takenByActivity.set(row.activity_id, taken);
  }
  for (const participant of participants) {
    const taken = takenByActivity.get(participant.activity_id) ?? new Set<string>();
    const assigned = nextRosterName(taken, name);
    taken.add(assigned);
    takenByActivity.set(participant.activity_id, taken);
    if (assigned === participant.display_name) continue;
    entries.push({
      sql: "UPDATE activity_participants SET display_name = $name WHERE activity_id = $aid AND id = $pid",
      params: { name: assigned, aid: participant.activity_id, pid: participant.id },
    });
  }
  return { entries, classrooms };
}

interface DefaultClassroomRow {
  id: string;
  activityId: string;
}

const DEFAULT_CLASSROOM_SQL = `SELECT c.id,
    (SELECT a.id FROM activities a
     WHERE a.classroom_id = c.id AND a.finished_at IS NULL AND a.mode = 'live'
     ORDER BY a.created_at DESC, a.id DESC LIMIT 1) AS activityId
  FROM classrooms c
  LEFT JOIN members m ON m.classroom_id = c.id
  WHERE c.is_default = 1
    AND EXISTS (SELECT 1 FROM activities a WHERE a.classroom_id = c.id AND a.finished_at IS NULL AND a.mode = 'live')
  GROUP BY c.id
  ORDER BY COUNT(m.user_id), c.created_at, c.id
  LIMIT 1`;

export async function enrollDefaultClassroom(
  db: Db,
  user: Pick<User, "id" | "name">,
  now: string,
): Promise<string | null> {
  const classroom = await one<DefaultClassroomRow>(db, DEFAULT_CLASSROOM_SQL);
  if (!classroom?.activityId) return null;
  let enrolledName: string | null = null;
  let insertedByUs = false;
  for (let attempt = 0; attempt < 8 && enrolledName === null; attempt += 1) {
    const roster = await all<{ name: string }>(db, "SELECT name FROM members WHERE classroom_id = $cid", {
      cid: classroom.id,
    });
    const name = nextRosterName(new Set(roster.map((row) => row.name)), user.name);
    const inserted = await run(
      db,
      `INSERT INTO members (classroom_id, user_id, name, tos_accepted_at, joined_at)
       VALUES ($cid, $uid, $name, $at, $at)
       ON CONFLICT(classroom_id, user_id) DO NOTHING`,
      { cid: classroom.id, uid: user.id, name, at: now },
    ).catch((error: unknown) => {
      if (uniqueViolationColumns(error).some(([table, column]) => table === "members" && column === "name"))
        return null;
      throw error;
    });
    if (inserted === null) continue;
    if (inserted.meta.changes) {
      enrolledName = name;
      insertedByUs = true;
      continue;
    }
    const member = await one<{ name: string }>(
      db,
      "SELECT name FROM members WHERE classroom_id = $cid AND user_id = $uid",
      { cid: classroom.id, uid: user.id },
    );
    if (member) enrolledName = member.name;
  }
  if (enrolledName === null) return null;
  try {
    await ensureParticipant(db, classroom.activityId, { id: user.id, name: enrolledName }, now);
  } catch (error) {
    if (error instanceof ApiError && error.code === "activity_finished") return classroom.id;
    if (insertedByUs) {
      await run(db, "DELETE FROM members WHERE classroom_id = $cid AND user_id = $uid", {
        cid: classroom.id,
        uid: user.id,
      }).catch(() => null);
    }
    console.warn("default classroom enrollment failed", error);
    return null;
  }
  return classroom.id;
}
