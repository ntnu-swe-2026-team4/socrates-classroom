import { createClassroom, createTopic } from "./utils/api";
import { expect, test } from "./utils/fixtures";
import { uiText } from "./utils/i18n";
import { uniqueName } from "./utils/isolation";
import { reload } from "./utils/navigate";
import { closeSession, openSessionAs } from "./utils/server";

test("teacher edits every source field of a classroom topic and the change persists (#930)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("topic-edit"));
  const title = `可編輯題目 ${uniqueName("e")}`;
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title,
    statement: "原始敘述",
    summary: "原始摘要",
    prompts: ["原始提問"],
    axes: [{ name: "原始軸", left: "原始左", right: "原始右" }],
    sourceLang: "zh",
  });
  const teacher = await openSessionAs(browser, request, "teacher", `/classrooms/${classroom.classroomId}?tab=manage`);
  await teacher.page.getByRole("button", { name: new RegExp(title) }).click();
  const editButton = teacher.page.getByRole("button", { name: uiText("topic_edit_action") });
  await expect(editButton).toBeEnabled();
  await editButton.click();
  const dialog = teacher.page.getByRole("dialog");
  await expect(dialog.getByLabel(uiText("topic_edit_title_label"))).toHaveValue(title);
  await expect(dialog.getByLabel(uiText("setup_topic_statement"))).toHaveValue("原始敘述");
  await expect(dialog.getByLabel(uiText("topic_edit_summary"))).toHaveValue("原始摘要");
  await expect(dialog.getByLabel(uiText("topic_edit_prompt", { number: 1 }))).toHaveValue("原始提問");
  await expect(dialog.getByLabel(`${uiText("setup_axis_name")} 1`)).toHaveValue("原始軸");

  const newTitle = `更新後題目 ${uniqueName("u")}`;
  await dialog.getByLabel(uiText("topic_edit_title_label")).fill(newTitle);
  await dialog.getByLabel(uiText("setup_topic_statement")).fill("更新後敘述");
  await dialog.getByLabel(uiText("topic_edit_summary")).fill("更新後摘要");
  await dialog.getByLabel(uiText("topic_edit_prompt", { number: 1 })).fill("更新後提問");
  await dialog.getByLabel(`${uiText("setup_axis_name")} 1`).fill("更新後軸");
  await dialog.getByLabel(`${uiText("setup_axis_left")} 1`).fill("更新左");
  await dialog.getByLabel(`${uiText("setup_axis_right")} 1`).fill("更新右");
  await dialog.getByRole("button", { name: uiText("topic_edit_save") }).click();
  await expect(teacher.page.getByText(uiText("topic_edit_saved"))).toBeVisible({ timeout: 15_000 });
  await expect(teacher.page.getByText(newTitle).first()).toBeVisible({ timeout: 15_000 });
  await reload(teacher.page);
  await expect(teacher.page.getByText(newTitle).first()).toBeVisible({ timeout: 15_000 });
  await expect(teacher.page.getByText("更新後敘述").first()).toBeVisible();
  expect(topic.id).toMatch(/^t_/);
  await closeSession(teacher);
});
