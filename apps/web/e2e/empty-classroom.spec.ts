import { createClassroom, listMembers } from "./utils/api";
import { BASE_URL } from "./utils/env";
import { expect, test } from "./utils/fixtures";
import { uiText } from "./utils/i18n";
import { uniqueName } from "./utils/isolation";
import { goto } from "./utils/navigate";
import { closeSession, openSessionAs } from "./utils/server";

test("an empty classroom accepts members by code but asks guests to sign in (#569)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const name = uniqueName("empty");
  const classroom = await createClassroom(teacherApi, name);
  const path = `/join/${classroom.code}`;
  const guest = await browser.newContext({ baseURL: BASE_URL, locale: "zh-TW" });
  try {
    const page = await guest.newPage();
    await goto(page, path);
    await expect(page.getByText(uiText("join_no_activity"))).toBeVisible();
    await expect(page.getByText(uiText("join_option_guest"))).toHaveCount(0);
    const signIn = page.getByRole("link", { name: uiText("join_option_account_hint") });
    await expect(signIn).toBeVisible();
    await expect(signIn).toHaveAttribute("href", `/login?next=${encodeURIComponent(path)}`);
    await signIn.click();
    await expect(page).toHaveURL(/\/login/);
    expect((await listMembers(teacherApi, classroom.classroomId)).items).toHaveLength(0);
  } finally {
    await guest.close();
  }
  const student = await openSessionAs(browser, request, "student", `${path}?draft=why%20so`);
  try {
    const accept = student.page.getByRole("button", { name: uiText("room_invite_accept_classroom") });
    for (let visit = 0; visit < 2; visit++) {
      if (visit > 0) await goto(student.page, path);
      await expect(accept).toBeDisabled();
      await student.page.getByText(uiText("join_tos")).click();
      await accept.click();
      await expect(student.page).toHaveURL(`/classrooms/${classroom.classroomId}`);
      await expect(student.page.getByRole("heading", { name, exact: true })).toBeVisible();
      expect((await listMembers(teacherApi, classroom.classroomId)).items).toHaveLength(1);
    }
  } finally {
    await closeSession(student);
  }
});
