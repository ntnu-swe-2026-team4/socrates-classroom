import { Hono } from "hono";
import {
  GenerateTopicsInputSchema,
  TopicCopyInputSchema,
  TopicCreateInputSchema,
  TopicGenSchema,
  ApiError,
  type Lang,
  type TopicDraft,
} from "@socrates/contract";
import { fail, guardUser, langOf, newId, rateLimit, requireUser, validateJson } from "@socrates/lib";
import type { AppEnv } from "../env";
import {
  classroomAccess,
  createOrGetTopic,
  listTopics,
  parsePrompts,
  serializeAxes,
  topicOf,
  type TopicRow,
} from "../services/members";
import { copyableTopic, topicPoolSql } from "../services/topic-visibility";
import { profileTextOf, runProfile } from "@socrates/agent/agents/profiles";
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

function withGeneratedTopicIds(
  topics: Array<{ title: string; statement: string; prompts: string[] }>,
  sourceLang: Lang,
): TopicDraft[] {
  return topics.map((topic, index) => ({
    id: `gen_${Date.now()}_${index}`,
    ...topic,
    axes: [],
    sourceLang,
  }));
}

export function topicsRoutes() {
  return new Hono<AppEnv>()
    .get("/topics", async (c) => {
      const user = requireUser(c);
      const pool = topicPoolSql(["system", "personal"], { userId: user.id });
      return c.json(await listTopics(c.env.DB, pool, langOf(c)));
    })
    .post("/topics/:id/copy", guardUser(), validateJson(TopicCopyInputSchema), async (c) => {
      const user = requireUser(c);
      const input = c.req.valid("json");
      const { classroom, isTeacher } = await classroomAccess(c.env.DB, input.classroomId, user);
      if (!isTeacher) fail(403, "forbidden");
      const source = await copyableTopic<TopicRow>(c.env.DB, c.req.param("id"), user.id);
      const original = parsePrompts(source);
      const axes = input.axes ?? original.axes;
      const inheritAxes = serializeAxes(axes) === serializeAxes(original.axes);
      const { row, created } = await createOrGetTopic(c.env.DB, {
        id: newId("t_"),
        ownerId: user.id,
        classroomId: classroom.id,
        copiedFrom: source.id,
        title: source.title,
        statement: source.statement,
        summary: source.summary,
        prompts: original.prompts,
        axes,
        sourceLang: source.source_lang,
        axesLang: (inheritAxes ? undefined : input.axesLang) ?? source.axes_source_lang,
        inheritAxes,
      });
      return c.json(await topicOf(c.env.DB, row.id, langOf(c)), created ? 201 : 200);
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
        sourceLang: input.sourceLang,
        axesLang: input.axesLang,
      });
      return c.json(parsePrompts(row), created ? 201 : 200);
    })
    .post("/topics/generate", rateLimit("topics-generate", 10), validateJson(GenerateTopicsInputSchema), async (c) => {
      const input = c.req.valid("json");
      requireUser(c);
      if (c.env.LLM_PROVIDER === "mock") {
        return c.json(withGeneratedTopicIds(mockTopics(input.direction).topics, "zh"), 200, {
          "X-Socrates-Fallback": "mock",
        });
      }
      if (!c.env.AI) fail(502, "llm_unavailable");
      try {
        const user = requireUser(c);
        const lang = langOf(c);
        const { harness, endpoint } = await openClassroomHarness(c.env, "topic-gen");
        const result = await runProfile(
          harness,
          endpoint,
          CLASSROOM_PROFILES["topic-gen"],
          topicGenInput(input.direction, lang),
          user.id,
        );
        const parsed = TopicGenSchema.safeParse(JSON.parse(profileTextOf(result)));
        if (!parsed.success) throw new Error("schema_mismatch");
        return c.json(withGeneratedTopicIds(parsed.data.topics, lang));
      } catch (error) {
        if (error instanceof ApiError) throw error;
        console.error("[topics/generate] failed", error instanceof Error ? error.name : typeof error);
        fail(502, "llm_unavailable");
      }
    });
}
