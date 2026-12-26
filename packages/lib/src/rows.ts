import type { Lang } from "@socrates/contract";
import { one, type Db } from "./d1";

export interface UserProfileRow {
  name: string;
  email: string | null;
  lang: Lang;
  avatar: string | null;
}

export const USER_PROFILE_COLUMNS = "name, email, lang, avatar";

export function userProfileOf(db: Db, id: string): Promise<UserProfileRow | null> {
  return one<UserProfileRow>(db, `SELECT ${USER_PROFILE_COLUMNS} FROM users WHERE id = $id`, { id });
}

export interface ClassroomRow {
  id: string;
  name: string;
  teacher_id: string;
  join_code: string;
  current_activity_id: string | null;
}

export function classroomById(db: Db, id: string): Promise<ClassroomRow | null> {
  return one<ClassroomRow>(db, "SELECT * FROM classrooms WHERE id = $id", { id });
}

export function classroomByJoinCode(db: Db, code: string): Promise<ClassroomRow | null> {
  return one<ClassroomRow>(db, "SELECT * FROM classrooms WHERE join_code = $code", { code });
}

export interface MemberRow {
  classroom_id: string;
  user_id: string;
  name: string;
  tos_accepted_at: string;
  joined_at: string;
}

export function memberOfClassroom(db: Db, classroomId: string, userId: string): Promise<MemberRow | null> {
  return one<MemberRow>(db, "SELECT * FROM members WHERE classroom_id = $cid AND user_id = $uid", {
    cid: classroomId,
    uid: userId,
  });
}

export interface TopicRow {
  id: string;
  owner_id: string | null;
  classroom_id: string | null;
  copied_from: string | null;
  title: string;
  statement: string;
  summary: string | null;
  prompts: string;
  axes: string;
  source_lang: Lang | null;
  axes_source_lang: Lang | null;
  deleted_at: string | null;
}

export function topicById(db: Db, id: string): Promise<TopicRow | null> {
  return one<TopicRow>(db, "SELECT * FROM topics WHERE id = $id", { id });
}
