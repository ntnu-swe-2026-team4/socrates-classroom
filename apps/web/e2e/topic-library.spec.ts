import { createClassroom, createPersonalTopic } from "./utils/api";
import { expect, test } from "./utils/fixtures";
import { uiText } from "./utils/i18n";
import { uniqueName } from "./utils/isolation";
import { goto, reload } from "./utils/navigate";
import { closeSession, openSessionAs } from "./utils/server";

test("teacher manages personal topics in the library and imports them into a classroom (#978)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("topic-library"));
  const titleA = `個人題目甲 ${uniqueName("a")}`;
  const editedA = `編輯後個人題目 ${uniqueName("ea")}`;
  const titleB = `個人題目乙 ${uniqueName("b")}`;
  const teacher = await openSessionAs(browser, request, "teacher", "/library");
  const page = teacher.page;

  await expect(page.getByRole("heading", { name: uiText("library_title") })).toBeVisible();
  await page.getByRole("button", { name: uiText("library_new") }).click();
  const createDialog = page.getByRole("dialog", { name: uiText("topic_create_title") });
  await createDialog.getByLabel(uiText("topic_edit_title_label")).fill(titleA);
  await createDialog.getByLabel(uiText("setup_topic_statement")).fill("個人題目庫的原始敘述");
  await createDialog.getByLabel(uiText("topic_edit_summary")).fill("個人題目庫摘要");
  await createDialog.getByRole("button", { name: uiText("topic_create_save") }).click();
  await expect(page.getByText(uiText("library_saved"))).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(titleA).first()).toBeVisible({ timeout: 15_000 });

  await page.getByRole("button", { name: uiText("topic_edit_label", { title: titleA }) }).click();
  const editDialog = page.getByRole("dialog", { name: uiText("topic_edit_title") });
  await editDialog.getByLabel(uiText("topic_edit_title_label")).fill(editedA);
  await editDialog.getByRole("button", { name: uiText("topic_edit_save") }).click();
  await expect(page.getByText(editedA).first()).toBeVisible({ timeout: 15_000 });
  await reload(page);
  await expect(page.getByText(editedA).first()).toBeVisible({ timeout: 15_000 });

  await createPersonalTopic(teacherApi, { title: titleB, statement: "批次與單題帶入的來源" });

  await goto(page, `/classrooms/${classroom.classroomId}?tab=topics`);
  await page.getByText(uiText("classroom_copy_from")).click();
  const rowB = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("checkbox", { name: uiText("library_copy_select", { title: titleB }) }) });
  await expect(rowB).toBeVisible({ timeout: 15_000 });
  await rowB.getByRole("button", { name: uiText("setup_topic_add") }).click();
  await expect(page.getByText(uiText("setup_topic_added"))).toBeVisible({ timeout: 15_000 });

  await page.getByRole("checkbox", { name: uiText("library_copy_select", { title: editedA }) }).check();
  await page.getByRole("button", { name: uiText("library_copy_selected", { n: 1 }) }).click();
  await expect(page.getByText(uiText("library_copy_done", { created: 1, existing: 0 }))).toBeVisible({
    timeout: 15_000,
  });
  await reload(page);
  await expect(page.getByRole("heading", { name: uiText("classroom_topics") })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(editedA).first()).toBeVisible();
  await expect(page.getByText(titleB).first()).toBeVisible();

  await goto(page, "/library");
  await expect(page.getByRole("heading", { name: uiText("library_title") })).toBeVisible();
  await page.getByRole("button", { name: uiText("topic_delete_label", { title: editedA }) }).click();
  const confirmation = page.getByRole("alertdialog", { name: uiText("topic_delete_title", { title: editedA }) });
  await confirmation.getByRole("button", { name: uiText("topic_delete_confirm") }).click();
  await expect(page.getByText(uiText("library_deleted"))).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(editedA)).toHaveCount(0);
  await closeSession(teacher);
});
