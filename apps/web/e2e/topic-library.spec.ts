import { createClassroom, createPersonalTopic, deletePersonalTopic } from "./utils/api";
import { expect, test } from "./utils/fixtures";
import { uiText } from "./utils/i18n";
import { uniqueName } from "./utils/isolation";
import { goto } from "./utils/navigate";
import { closeSession, openSessionAs } from "./utils/server";

test("teacher maintains a personal topic library and imports topics into a classroom", async ({
  browser,
  request,
  teacherApi,
}) => {
  const firstTitle = uniqueName("library-a");
  const secondTitle = uniqueName("library-b");
  const editedTitle = uniqueName("library-edited");
  const first = await createPersonalTopic(teacherApi, {
    title: firstTitle,
    statement: "第一個跨班題目敘述",
    prompts: ["你的判斷是什麼？"],
  });
  const second = await createPersonalTopic(teacherApi, {
    title: secondTitle,
    statement: "第二個跨班題目敘述",
    prompts: [],
  });
  const classroom = await createClassroom(teacherApi, uniqueName("library-class"));
  const teacher = await openSessionAs(browser, request, "teacher", "/topics");
  try {
    await expect(teacher.page.getByRole("heading", { name: uiText("topic_library_title") })).toBeVisible();
    await expect(teacher.page.getByText(firstTitle).first()).toBeVisible({ timeout: 15_000 });
    await expect(teacher.page.getByText(secondTitle).first()).toBeVisible();

    await teacher.page.getByRole("button", { name: uiText("topic_library_new") }).click();
    const createDialog = teacher.page.getByRole("dialog");
    const createdTitle = uniqueName("library-c");
    await createDialog.getByLabel(uiText("topic_edit_title_label")).fill(createdTitle);
    await createDialog.getByLabel(uiText("setup_topic_statement")).fill("在題目庫中新增的題目");
    await createDialog.getByRole("button", { name: uiText("topic_library_create_save") }).click();
    await expect(teacher.page.getByText(createdTitle).first()).toBeVisible({ timeout: 15_000 });

    await teacher.page.getByRole("button", { name: uiText("topic_edit_label", { title: createdTitle }) }).click();
    const editDialog = teacher.page.getByRole("dialog");
    await editDialog.getByLabel(uiText("topic_edit_title_label")).fill(editedTitle);
    await editDialog.getByRole("button", { name: uiText("topic_edit_save") }).click();
    await expect(teacher.page.getByText(editedTitle).first()).toBeVisible({ timeout: 15_000 });

    await teacher.page
      .getByRole("button", { name: uiText("topic_library_delete_label", { title: editedTitle }) })
      .click();
    const confirm = teacher.page.getByRole("alertdialog");
    await confirm.getByRole("button", { name: uiText("topic_library_delete_confirm") }).click();
    await expect(teacher.page.getByText(editedTitle)).toHaveCount(0, { timeout: 15_000 });
    await expect(teacher.page.getByText(uiText("topic_library_deleted"))).toBeVisible();

    await goto(teacher.page, `/classrooms/${classroom.classroomId}?tab=topics`);
    await teacher.page.getByText(uiText("classroom_copy_from")).click();
    await expect(teacher.page.getByText(uiText("classroom_copy_personal"))).toBeVisible({ timeout: 15_000 });
    const personalSection = teacher.page
      .locator("details")
      .filter({ has: teacher.page.getByText(uiText("classroom_copy_personal")) });
    await personalSection.getByText(firstTitle, { exact: true }).click();
    await personalSection.getByText(secondTitle, { exact: true }).click();
    await expect(personalSection.getByRole("checkbox", { name: firstTitle })).toBeChecked();
    await expect(personalSection.getByRole("checkbox", { name: secondTitle })).toBeChecked();
    await personalSection.getByRole("button", { name: uiText("classroom_copy_batch_selected", { n: 2 }) }).click();
    await expect(teacher.page.getByText(uiText("classroom_copy_batch_added", { n: 2 }))).toBeVisible({
      timeout: 15_000,
    });
    await expect(teacher.page.getByText(firstTitle).first()).toBeVisible();
    await expect(teacher.page.getByText(secondTitle).first()).toBeVisible();

    await personalSection
      .getByRole("button", { name: uiText("setup_topic_add") })
      .first()
      .click();
    await expect(teacher.page.getByText(uiText("setup_topic_added"))).toBeVisible({ timeout: 15_000 });
  } finally {
    await closeSession(teacher);
    await deletePersonalTopic(teacherApi, first.id);
    await deletePersonalTopic(teacherApi, second.id);
  }
});
