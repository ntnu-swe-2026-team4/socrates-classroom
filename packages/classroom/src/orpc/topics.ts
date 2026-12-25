import { fail, newId } from "@socrates/lib";
import { createTopicGenerationTask, runTopicGenerationTask, topicTaskById } from "../services/background-tasks";
import {
  classroomAccess,
  createOrGetTopic,
  listTopics,
  localizedTopicOf,
  parsePrompts,
  serializeAxes,
  type TopicRow,
} from "../services/members";
import { updateTopic } from "../services/topic-edit";
import { copyableTopic, topicPoolSql } from "../services/topic-visibility";
import { requireUserOf, translationContextOf, type ClassroomImplementer } from "./ports";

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

  const update = implementer.topics.update.handler(async ({ input, context }) => {
    const user = requireUserOf(context);
    const { id, ...fields } = input;
    return updateTopic(translationContextOf(context), id, user.id, fields);
  });

  const generate = implementer.topics.generate.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const user = requireUserOf(context);
    const task = await createTopicGenerationTask(ports, user, input, context.lang);
    const work = runTopicGenerationTask(ports.llm, task.id);
    if (context.waitUntil) {
      context.waitUntil(work);
      return task;
    }
    await work;
    return (await topicTaskById(ports.db, user.id, task.id)) ?? task;
  });

  return { list, copy, create, update, generate };
}
