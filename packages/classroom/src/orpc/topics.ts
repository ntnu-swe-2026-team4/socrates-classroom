import { ApiError } from "@socrates/contract";
import {
  GenerateTopicsInputSchema,
  TopicCopyInputSchema,
  TopicCreateInputSchema,
  TopicGenSchema,
  type Lang,
  type Topic,
} from "@socrates/contract";
import { fail, newId } from "@socrates/lib";

import type { RestContext } from "@socrates/contract/orpc";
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
import type { ClassroomPorts } from "./ports";
import { requireUserOf } from "./ports";
import { z } from "zod";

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
) {
  return topics.map((topic, index) => ({
    id: `gen_${Date.now()}_${index}`,
    ...topic,
    axes: [],
    sourceLang,
  }));
}

/** Structural surface of the classroom implementer this module needs. */
interface TopicsImplementer {
  topics: {
    list: { handler(h: (options: { input: unknown }) => unknown): unknown };
    copy: { handler(h: (options: { input: unknown }) => unknown): unknown };
    create: { handler(h: (options: { input: unknown }) => unknown): unknown };
    generate: { handler(h: (options: { input: unknown }) => unknown): unknown };
  };
}

export function registerTopics<I extends TopicsImplementer>(
  implementer: I,
  ports: ClassroomPorts,
  context: RestContext,
) {
  const list = implementer.topics.list.handler(async (): Promise<Topic[]> => {
    const user = requireUserOf(context);
    const pool = topicPoolSql(["system", "personal"], { userId: user.id });
    return listTopics(ports.db, pool, context.lang);
  });

  const copy = implementer.topics.copy.handler(async ({ input }) => {
    const user = requireUserOf(context);
    const { id, ...rest } = TopicCopyInputSchema.extend({ id: z.string() }).parse(input);
    const { classroom, isTeacher } = await classroomAccess(ports.db, rest.classroomId, user);
    if (!isTeacher) fail(403, "forbidden");
    const source = await copyableTopic<TopicRow>(ports.db, id, user.id);
    const original = parsePrompts(source);
    const axes = rest.axes ?? original.axes;
    const inheritAxes = serializeAxes(axes) === serializeAxes(original.axes);
    const { row, created } = await createOrGetTopic(ports.db, {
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
      axesLang: (inheritAxes ? undefined : rest.axesLang) ?? source.axes_source_lang,
      inheritAxes,
    });
    return { status: created ? 201 : 200, body: await topicOf(ports.db, row.id, context.lang) };
  });

  const create = implementer.topics.create.handler(async ({ input }) => {
    const user = requireUserOf(context);
    const parsed = TopicCreateInputSchema.parse(input);
    const { row, created } = await createOrGetTopic(ports.db, {
      id: newId("t_"),
      ownerId: user.id,
      classroomId: null,
      title: parsed.title,
      statement: parsed.statement,
      summary: parsed.summary,
      prompts: parsed.prompts,
      axes: parsed.axes,
      sourceLang: parsed.sourceLang,
      axesLang: parsed.axesLang,
    });
    return { status: created ? 201 : 200, body: parsePrompts(row) };
  });

  const generate = implementer.topics.generate.handler(async ({ input }) => {
    const parsed = GenerateTopicsInputSchema.parse(input);
    requireUserOf(context);
    if (ports.llm.LLM_PROVIDER === "mock") {
      context.resHeaders?.set("X-Socrates-Fallback", "mock");
      return withGeneratedTopicIds(mockTopics(parsed.direction).topics, "zh");
    }
    if (!ports.llm.AI) fail(502, "llm_unavailable");
    try {
      const user = requireUserOf(context);
      const lang = context.lang;
      const { harness, endpoint } = await openClassroomHarness(ports.llm, "topic-gen");
      const result = await runProfile(
        harness,
        endpoint,
        CLASSROOM_PROFILES["topic-gen"],
        topicGenInput(parsed.direction, lang),
        user.id,
      );
      const gen = TopicGenSchema.safeParse(JSON.parse(profileTextOf(result)));
      if (!gen.success) throw new Error("schema_mismatch");
      return withGeneratedTopicIds(gen.data.topics, lang);
    } catch (error) {
      if (error instanceof ApiError) throw error;
      console.error("[topics/generate] failed", error instanceof Error ? error.name : typeof error);
      fail(502, "llm_unavailable");
    }
  });

  return {
    list: list as ReturnType<I["topics"]["list"]["handler"]>,
    copy: copy as ReturnType<I["topics"]["copy"]["handler"]>,
    create: create as ReturnType<I["topics"]["create"]["handler"]>,
    generate: generate as ReturnType<I["topics"]["generate"]["handler"]>,
  };
}
