import {
  listBackgroundTasks,
  retryForgottenTopicTask,
  retryReportTask,
  retrySoloReportTask,
  runTopicGenerationTask,
  topicTaskById,
} from "../services/background-tasks";
import { requireUserOf, type ClassroomImplementer } from "./ports";

export function registerBackgroundTasks(implementer: ClassroomImplementer) {
  const list = implementer.backgroundTasks.list.handler(async ({ context }) => {
    const user = requireUserOf(context);
    return listBackgroundTasks(context.classroomPorts.db, user.id, context.lang);
  });

  const retry = implementer.backgroundTasks.retry.handler(async ({ input, context }) => {
    const ports = context.classroomPorts;
    const user = requireUserOf(context);
    if (input.kind === "report_generation") {
      return retryReportTask(ports, user, input.id, context.lang);
    }
    if (input.kind === "solo_report") {
      return retrySoloReportTask(ports, user.id, input.id, context.lang);
    }
    const task = await retryForgottenTopicTask(ports.db, user.id, input.id);
    const work = runTopicGenerationTask(ports.llm, task.id);
    if (context.waitUntil) {
      context.waitUntil(work);
      return task;
    }
    await work;
    return (await topicTaskById(ports.db, user.id, task.id)) ?? task;
  });

  return { list, retry };
}
