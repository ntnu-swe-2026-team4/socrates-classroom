import { createClassroom, createTopic, startActivity } from "./utils/api";
import { expect, test } from "./utils/fixtures";
import { uiText } from "./utils/i18n";
import { uniqueName } from "./utils/isolation";
import { goto } from "./utils/navigate";
import { closeSessions, openSessionAs, openStudentJoinedSession } from "./utils/server";

test("reading an announcement persists and the next one is unread (#555)", async ({ browser, request, teacherApi }) => {
  const classroom = await createClassroom(teacherApi, uniqueName("news"));
  const topic = await createTopic(teacherApi, classroom.classroomId, { title: "班會", statement: "下次活動的主題" });
  const live = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");
  const path = `/classrooms/${classroom.classroomId}?tab=announcements`;
  const student = await openStudentJoinedSession(browser, request, live, path);
  const teacher = await openSessionAs(browser, request, "teacher", path);
  try {
    const unread = student.page.getByRole("link", {
      name: `${uiText("room_tab_announcements")} ${uiText("room_announce_badge")}`,
      exact: true,
    });
    const seen = student.page.getByRole("button", { name: uiText("room_announce_seen") });
    await expect(student.page.getByText(uiText("room_announce_empty"))).toBeVisible();
    for (const body of [uniqueName("first"), uniqueName("next")]) {
      await teacher.page.getByLabel(uiText("room_announce_placeholder")).fill(body);
      await teacher.page.getByRole("button", { name: uiText("room_announce_publish") }).click();
      await expect(teacher.page.getByText(body)).toBeVisible();
      await goto(student.page, path);
      await expect(student.page.getByText(body)).toBeVisible();
      await expect(unread).toBeVisible();
      await student.page
        .getByRole("listitem")
        .filter({ hasText: body })
        .getByRole("button", { name: uiText("room_announce_seen") })
        .click();
      await expect(unread).toHaveCount(0);
      await goto(student.page, path);
      await expect(student.page.getByText(body)).toBeVisible();
      await expect(seen).toHaveCount(0);
      await expect(unread).toHaveCount(0);
    }
  } finally {
    await closeSessions([teacher, student]);
  }
});
