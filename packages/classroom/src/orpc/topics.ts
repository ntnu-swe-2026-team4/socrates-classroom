import { profileTextOf, runProfile } from "@socrates/agent/agents/profiles";
import { ApiError, TopicGenSchema, type Lang } from "@socrates/contract";
import { fail, newId } from "@socrates/lib";
import { CLASSROOM_PROFILES, openClassroomHarness } from "../profiles";
import { topicGenInput } from "../prompts/inputs";
import {
  classroomAccess,
  createOrGetTopic,
  listTopics,
  localizedTopicOf,
  matchSystemTopicDraft,
  parsePrompts,
  serializeAxes,
  type TopicRow,
} from "../services/members";
import { copyableTopic, topicPoolSql } from "../services/topic-visibility";
import { requireUserOf, translationContextOf, type ClassroomImplementer } from "./ports";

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

export function registerTopics(implementer: ClassroomImplementer) {
  const list = implementer.topics.list.handler(async ({ context }) => {
    const user = requireUserOf(context);
    const pool = topicPoolSql(["system", "personal"], { userId: user.id });
    return listTopics(translationContextOf(context), pool);
  });

  const copy = implementer.topics.copy.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const user = requireUserOf(context);
    const { id, ...rest } = input;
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
    const topic = await localizedTopicOf(translationContextOf(context), row.id);
    return created ? { status: 201 as const, body: topic } : { status: 200 as const, body: topic };
  });

  const create = implementer.topics.create.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const user = requireUserOf(context);
    const { row, created } = await createOrGetTopic(ports.db, {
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
    const topic = parsePrompts(row);
    return created ? { status: 201 as const, body: topic } : { status: 200 as const, body: topic };
  });

  const generate = implementer.topics.generate.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const user = requireUserOf(context);
    const matched = await matchSystemTopicDraft(translationContextOf(context), user.id, input.direction);
    if (matched) return [matched];
    if (ports.llm.LLM_PROVIDER === "mock") {
      context.resHeaders.set("X-Socrates-Fallback", "mock");
      return withGeneratedTopicIds(mockTopics(input.direction).topics, "zh");
    }
    if (!ports.llm.AI) fail(502, "llm_unavailable");
    try {
      const lang = context.lang;
      const { harness, endpoint } = await openClassroomHarness(ports.llm, "topic-gen");
      const result = await runProfile(
        harness,
        endpoint,
        CLASSROOM_PROFILES["topic-gen"],
        topicGenInput(input.direction, lang),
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

  return { list, copy, create, generate };
}
