import { describe, expect, it } from "vitest";
import {
  classroomById,
  classroomByJoinCode,
  memberOfClassroom,
  topicById,
  USER_PROFILE_COLUMNS,
  userProfileOf,
  type UserProfileRow,
} from "../src/rows";

interface RecordedQuery {
  sql: string;
  values: unknown[];
}

function dbReturning(rows: Array<object | null>): { db: D1Database; queries: RecordedQuery[] } {
  const queries: RecordedQuery[] = [];
  const unsupported = async (): Promise<never> => {
    throw new Error("unsupported in rows test fake");
  };
  const unsupportedSync = (): never => {
    throw new Error("unsupported in rows test fake");
  };
  const statement = (sql: string): D1PreparedStatement => {
    const bound: D1PreparedStatement = {
      bind(...values: unknown[]) {
        queries.push({ sql, values });
        return bound;
      },
      first: async () => rows[queries.length - 1] ?? null,
      run: unsupported,
      all: unsupported,
      raw: unsupported,
    };
    return bound;
  };
  const db: D1Database = {
    prepare: (query) => statement(query),
    batch: unsupported,
    exec: unsupported,
    withSession: unsupportedSync,
    dump: unsupported,
  };
  return { db, queries };
}

const profileRow: UserProfileRow = {
  name: "老師",
  email: "teacher@example.com",
  lang: "zh",
  avatar: "image:v1",
};

describe("rows: users profile reader", () => {
  it("selects the single converged profile column list by primary key", async () => {
    const { db, queries } = dbReturning([profileRow]);
    const row = await userProfileOf(db, "u_1");
    expect(queries).toEqual([
      {
        sql: `SELECT ${USER_PROFILE_COLUMNS} FROM users WHERE id = ?`,
        values: ["u_1"],
      },
    ]);
    expect(row).toEqual(profileRow);
  });

  it("locks the converged profile column definition", () => {
    expect(USER_PROFILE_COLUMNS).toBe("name, email, lang, avatar");
  });

  it("returns null when the user does not exist", async () => {
    const { db, queries } = dbReturning([null]);
    const row = await userProfileOf(db, "missing");
    expect(row).toBeNull();
    expect(queries).toEqual([{ sql: `SELECT ${USER_PROFILE_COLUMNS} FROM users WHERE id = ?`, values: ["missing"] }]);
  });
});

describe("rows: classrooms readers", () => {
  const classroom = {
    id: "c_1",
    name: "班級",
    teacher_id: "u_1",
    join_code: "ABC123",
    join_code_enabled: 1,
  };

  it("reads a classroom by id", async () => {
    const { db, queries } = dbReturning([classroom]);
    const row = await classroomById(db, "c_1");
    expect(queries).toEqual([{ sql: "SELECT * FROM classrooms WHERE id = ?", values: ["c_1"] }]);
    expect(row).toEqual(classroom);
  });

  it("reads a classroom by join code", async () => {
    const { db, queries } = dbReturning([classroom]);
    const row = await classroomByJoinCode(db, "ABC123");
    expect(queries).toEqual([
      { sql: "SELECT * FROM classrooms WHERE join_code = ? AND join_code_enabled = 1", values: ["ABC123"] },
    ]);
    expect(row).toEqual(classroom);
  });

  it("returns null when no classroom matches", async () => {
    const { db } = dbReturning([null]);
    expect(await classroomById(db, "nope")).toBeNull();
    expect(await classroomByJoinCode(db, "nope")).toBeNull();
  });
});

describe("rows: members reader", () => {
  it("reads a membership by classroom and user", async () => {
    const member = {
      classroom_id: "c_1",
      user_id: "u_2",
      name: "學生",
      tos_accepted_at: "2026-01-01T00:00:00Z",
      joined_at: "2026-01-01T00:00:00Z",
    };
    const { db, queries } = dbReturning([member]);
    const row = await memberOfClassroom(db, "c_1", "u_2");
    expect(queries).toEqual([
      { sql: "SELECT * FROM members WHERE classroom_id = ? AND user_id = ?", values: ["c_1", "u_2"] },
    ]);
    expect(row).toEqual(member);
  });

  it("returns null when the user is not a member", async () => {
    const { db } = dbReturning([null]);
    expect(await memberOfClassroom(db, "c_1", "u_2")).toBeNull();
  });
});

describe("rows: topics reader", () => {
  it("reads a topic by id", async () => {
    const topic = {
      id: "t_1",
      owner_id: null,
      classroom_id: null,
      copied_from: null,
      title: "電車難題",
      statement: "你會拉桿嗎？",
      summary: null,
      prompts: "[]",
      axes: "[]",
      source_lang: null,
      axes_source_lang: null,
      deleted_at: null,
    };
    const { db, queries } = dbReturning([topic]);
    const row = await topicById(db, "t_1");
    expect(queries).toEqual([{ sql: "SELECT * FROM topics WHERE id = ?", values: ["t_1"] }]);
    expect(row).toEqual(topic);
  });

  it("returns null when the topic does not exist", async () => {
    const { db } = dbReturning([null]);
    expect(await topicById(db, "nope")).toBeNull();
  });
});
