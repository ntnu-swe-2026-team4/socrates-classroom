import { Hono } from "hono";
import {
  GenerateTopicsInputSchema,
  TopicCopyInputSchema,
  TopicCreateInputSchema,
  TopicGenSchema,
  ApiError,
  type TopicDraft,
} from "@socrates/contract";
import { all } from "@socrates/lib";
import { fail, guardUser, langOf, newId, rateLimit, requireUser, validateJson } from "@socrates/lib";
import type { AppEnv } from "../env";
import { classroomAccess, createOrGetTopic, parsePrompts, type TopicRow } from "../services/members";
import { copyableTopic, topicPoolSql } from "../services/topic-visibility";
import { runProfile } from "@socrates/agent/agents/profiles";
import { CLASSROOM_PROFILES, openClassroomHarness } from "../profiles";
import { topicGenInput } from "../prompts/inputs";

function mockTopics(direction: string) {
  return {
    topics: [1, 2, 3].map((n) => ({
      title: `${direction}（提案 ${n}）`,
      statement: `針對「${direction}」設計的蘇格拉底式討論提案 ${n}：先給定一個具體兩難情境，再邀請學生表態與辯護。`,
      prompts: ["你的直覺判斷是什麼？為什麼？", "如果條件改變，你的判斷還成立嗎？"],
    })),
  };
}

function withGeneratedTopicIds(topics: Array<{ title: string; statement: string; prompts: string[] }>): TopicDraft[] {
  return topics.map((topic, index) => ({
    id: `gen_${Date.now()}_${index}`,
    ...topic,
    axes: [],
  }));
}

export function topicsRoutes() {
  return new Hono<AppEnv>()
    .get("/topics", async (c) => {
      const user = requireUser(c);
      const pool = topicPoolSql(["system", "personal"], { userId: user.id });
      const rows = await all<TopicRow>(
        c.env.DB,
        `SELECT * FROM topics WHERE ${pool.sql} ORDER BY created_at, id`,
        pool.params,
      );
      return c.json(rows.map(parsePrompts));
    })
    .post("/topics/:id/copy", guardUser(), validateJson(TopicCopyInputSchema), async (c) => {
      const user = requireUser(c);
      const input = c.req.valid("json");
      const { classroom, isTeacher } = await classroomAccess(c.env.DB, input.classroomId, user);
      if (!isTeacher) fail(403, "forbidden");
      const source = await copyableTopic<TopicRow>(c.env.DB, c.req.param("id"), user.id);
      const original = parsePrompts(source);
      const { row, created } = await createOrGetTopic(c.env.DB, {
        id: newId("t_"),
        ownerId: user.id,
        classroomId: classroom.id,
        copiedFrom: source.id,
        title: source.title,
        statement: source.statement,
        summary: source.summary,
        prompts: original.prompts,
        axes: input.axes ?? original.axes,
      });
      return c.json(parsePrompts(row), created ? 201 : 200);
    })
    .post("/topics", guardUser(), validateJson(TopicCreateInputSchema), async (c) => {
      const user = requireUser(c);
      const input = c.req.valid("json");
      const { row, created } = await createOrGetTopic(c.env.DB, {
        id: newId("t_"),
        ownerId: user.id,
        classroomId: null,
        title: input.title,
        statement: input.statement,
        summary: input.summary,
        prompts: input.prompts,
        axes: input.axes,
      });
      return c.json(parsePrompts(row), created ? 201 : 200);
    })
    .post("/topics/generate", rateLimit("topics-generate", 10), validateJson(GenerateTopicsInputSchema), async (c) => {
      const input = c.req.valid("json");
      requireUser(c);
      if (c.env.LLM_PROVIDER === "mock") {
        return c.json(withGeneratedTopicIds(mockTopics(input.direction).topics), 200, {
          "X-Socrates-Fallback": "mock",
        });
      }
      if (!c.env.AI) fail(502, "llm_unavailable");
      try {
        const user = requireUser(c);
        const { harness, endpoint } = await openClassroomHarness(c.env, "topic-gen");
        const result = await runProfile(
          harness,
          endpoint,
          CLASSROOM_PROFILES["topic-gen"],
          topicGenInput(input.direction, langOf(c)),
          user.id,
        );
        if (result.kind !== "text") {
          throw new Error(result.kind === "failed" ? `profile_${result.reason}` : "profile_unexpected_payload");
        }
        const parsed = TopicGenSchema.safeParse(JSON.parse(result.text));
        if (!parsed.success) throw new Error("schema_mismatch");
        return c.json(withGeneratedTopicIds(parsed.data.topics));
      } catch (error) {
        if (error instanceof ApiError) throw error;
        console.error("[topics/generate] failed", error instanceof Error ? error.name : typeof error);
        fail(502, "llm_unavailable");
      }
    });
}
