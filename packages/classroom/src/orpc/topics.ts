import { fail, newId } from "@socrates/lib";
import { createTopicGenerationTask, runTopicGenerationTask, topicTaskById } from "../services/background-tasks";
import type { Topic } from "@socrates/contract";
import type { TopicRow } from "@socrates/lib";
import {
  classroomAccess,
  createOrGetTopic,
  deletePersonalTopic,
  listTopics,
  localizedTopicOf,
  parsePrompts,
  serializeAxes,
} from "../services/members";
import { updateTopic } from "../services/topic-edit";
import { copyableTopic, topicListScopes, topicPoolSql } from "../services/topic-visibility";
import { requireUserOf, translationContextOf, type ClassroomImplementer } from "./ports";

export function registerTopics(implementer: ClassroomImplementer) {
  const list = implementer.topics.list.handler(async ({ input, context }) => {
    const user = requireUserOf(context);
    const pool = topicPoolSql(topicListScopes(input.scope), { userId: user.id });
    return listTopics(translationContextOf(context), pool);
  });

  const copy = implementer.topics.copy.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const user = requireUserOf(context);
    const { id, ...rest } = input;
    const { classroom, isTeacher } = await classroomAccess(ports.db, rest.classroomId, user);
    if (!isTeacher) fail(403, "forbidden");
    const source = await copyableTopic(ports.db, id, user.id);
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
      sourceLang: original.sourceLang,
      axesLang: (inheritAxes ? undefined : rest.axesLang) ?? original.axesSourceLang,
      inheritAxes,
    });
    const topic = await localizedTopicOf(translationContextOf(context), row.id);
    return created ? { status: 201 as const, body: topic } : { status: 200 as const, body: topic };
  });

  const copyMany = implementer.topics.copyMany.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const user = requireUserOf(context);
    const { classroom, isTeacher } = await classroomAccess(ports.db, input.classroomId, user);
    if (!isTeacher) fail(403, "forbidden");
    const ids = [...new Set(input.topicIds)];
    const sources: TopicRow[] = [];
    for (const id of ids) sources.push(await copyableTopic(ports.db, id, user.id));
    const translations = translationContextOf(context);
    const topics: Topic[] = [];
    let created = 0;
    for (const source of sources) {
      const original = parsePrompts(source);
      const result = await createOrGetTopic(ports.db, {
        id: newId("t_"),
        ownerId: user.id,
        classroomId: classroom.id,
        copiedFrom: source.id,
        title: source.title,
        statement: source.statement,
        summary: source.summary,
        prompts: original.prompts,
        axes: original.axes,
        sourceLang: original.sourceLang,
        axesLang: original.axesSourceLang,
        inheritAxes: true,
      });
      if (result.created) created += 1;
      topics.push(await localizedTopicOf(translations, result.row.id));
    }
    return { topics, created };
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

  const remove = implementer.topics.remove.handler(async ({ input, context }) => {
    const user = requireUserOf(context);
    await deletePersonalTopic(context.classroomPorts.db, input.id, user.id);
    return undefined;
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

  return { list, copy, copyMany, create, update, remove, generate };
}
