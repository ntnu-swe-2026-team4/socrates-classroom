import { goto } from "./utils/navigate";
import { ClassroomInviteCreatedSchema } from "@socrates/contract";
import {
  createClassroom,
  createTopic,
  joinByCode,
  listClassrooms,
  listMembers,
  mintActivityInvite,
  startActivity,
} from "./utils/api";
import { BASE_URL } from "./utils/env";
import { uiText } from "./utils/i18n";
import { uniqueName } from "./utils/isolation";
import { expect, test } from "./utils/fixtures";
import { closeSession, openSessionAs } from "./utils/server";

test("student joins a classroom by code through the UI with consent", async ({ browser, request, teacherApi }) => {
  const classroom = await createClassroom(teacherApi, uniqueName("join-code"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "正義是什麼？",
    statement: "一個城市該如何分配資源才稱得上正義？",
    prompts: ["你覺得公平是什麼？"],
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");
  expect(started.code).toBe(classroom.code);

  const student = await openSessionAs(browser, request, "student", `/join/${classroom.code}`);
  await expect(student.page.getByRole("heading", { name: topic.title })).toBeVisible();
  const startButton = student.page.getByRole("button", { name: uiText("join_start") });
  await expect(startButton).toBeDisabled();
  await student.page.getByText(uiText("join_tos")).click();
  await startButton.click();
  await expect(student.page).toHaveURL(new RegExp(`/classrooms/${classroom.classroomId}`));
  await expect(student.page.getByRole("heading", { name: topic.title })).toBeVisible();
  await closeSession(student);
});

test("pasting the full join URL into the code field is parsed (#517)", async ({ browser, teacherApi }) => {
  const classroom = await createClassroom(teacherApi, uniqueName("paste-url"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "貼上連結題",
    statement: "完整的邀請連結也可以貼進邀請碼欄。",
  });
  await startActivity(teacherApi, classroom.classroomId, topic.id, "live");
  const guest = await browser.newContext({ baseURL: BASE_URL });
  const page = await guest.newPage();
  await goto(page, "/login");
  const codeInput = page.getByLabel(uiText("login_have_code"));
  await codeInput.fill(`${BASE_URL}/join/${classroom.code}`);
  await page.getByRole("button", { name: uiText("login_code_go") }).click();
  await expect(page).toHaveURL(new RegExp(`/join/${classroom.code}$`));
  await expect(page.getByText(uiText("join_choose"))).toBeVisible();
  await guest.close();
});

test("re-joining by code is idempotent for the same participant", async ({ request, teacherApi }) => {
  const classroom = await createClassroom(teacherApi, uniqueName("join-again"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "勇敢的定義",
    statement: "冒不必要的險算勇敢嗎？",
  });
  await startActivity(teacherApi, classroom.classroomId, topic.id, "live");
  const first = await joinByCode(request, classroom.code, { name: "訪客同學" });
  expect(first.kind).toBe("guest");
  const second = await joinByCode(request, classroom.code, { name: "訪客同學" });
  expect(second.kind).toBe("guest");
  if (first.kind !== "guest" || second.kind !== "guest") throw new Error("expected guest joins");
  expect(second.participantId).toBe(first.participantId);
  expect(second.activityId).toBe(first.activityId);
});

test("guest joins an activity invite with a display name and lands in the dialogue", async ({
  browser,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("join-guest"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "誠實的代價",
    statement: "說真話可能傷人，還該說嗎？",
    prompts: [],
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");
  const invite = await mintActivityInvite(teacherApi, started.activityId);
  const guestPath = invite.url.replace(/^https?:\/\/[^/]+/, "");

  const guest = await browser.newContext({ baseURL: BASE_URL });
  const page = await guest.newPage();
  await goto(page, guestPath);
  await expect(page.getByRole("heading", { name: topic.title })).toBeVisible();
  await page.getByLabel(uiText("join_name_label")).fill("訪客同學");
  await page.getByText(uiText("join_tos")).click();
  await page.getByRole("button", { name: uiText("join_start") }).click();
  await expect(page).toHaveURL(/\/dialogue\?activityId=/);
  await expect(page.getByRole("status").filter({ hasText: uiText("guest_mode_classroom_hint") })).toBeVisible();
  await guest.close();
});

test("unknown join code shows the unavailable title and Back returns to the landing page", async ({ page }) => {
  await goto(page, "/join/no-such-code");
  await expect(page.getByRole("heading", { level: 1, name: uiText("join_unavailable_title") })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: uiText("join_title") })).toHaveCount(0);
  await expect(page.getByText(uiText("join_invalid"))).toBeVisible();
  await page.getByRole("button", { name: uiText("common_back") }).click();
  await expect(page).toHaveURL(`${BASE_URL}/`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("signed-in student back out of an invalid join page into the classroom list", async ({ browser, request }) => {
  const student = await openSessionAs(browser, request, "student", "/join/no-such-code");
  await expect(student.page.getByRole("heading", { level: 1, name: uiText("join_unavailable_title") })).toBeVisible();
  await student.page.getByRole("button", { name: uiText("common_back") }).click();
  await expect(student.page).toHaveURL(/\/classrooms\?view=enrolled$/);
  await closeSession(student);
});

test("a malformed activity-invite token shows the unavailable title with a Back button", async ({ page }) => {
  await goto(page, "/join/i/not-a-valid-token");
  await expect(page.getByRole("heading", { level: 1, name: uiText("join_unavailable_title") })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveText(uiText("invite_invalid"));
  await expect(page.getByRole("button", { name: uiText("common_back") })).toBeVisible();
});

test("revoked classroom invite no longer joins", async ({ request, teacherApi }) => {
  const classroom = await createClassroom(teacherApi, uniqueName("revoked"));
  const minted = await teacherApi.post(`/api/classrooms/${classroom.classroomId}/invites`, {
    data: { scope: "classroom" },
  });
  expect(minted.status()).toBe(201);
  const invite = ClassroomInviteCreatedSchema.parse(await minted.json());
  const revoked = await teacherApi.delete(`/api/classrooms/${classroom.classroomId}/invites/${invite.id}`);
  expect(revoked.status()).toBe(204);
  const preview = await request.get(`/api/classroom-invites/${invite.token}`);
  expect(preview.status()).toBe(410);
});

test("a join code with two live activities requires choosing and joins the selected one (#931)", async ({
  browser,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("join-multi"));
  const topicA = await createTopic(teacherApi, classroom.classroomId, {
    title: `加入選項甲 ${uniqueName("a")}`,
    statement: "第一場活動",
    axes: [{ name: "甲", left: "左", right: "右" }],
  });
  const topicB = await createTopic(teacherApi, classroom.classroomId, {
    title: `加入選項乙 ${uniqueName("b")}`,
    statement: "第二場活動",
    axes: [{ name: "乙", left: "左", right: "右" }],
  });
  await startActivity(teacherApi, classroom.classroomId, topicA.id, "live");
  const startedB = await startActivity(teacherApi, classroom.classroomId, topicB.id, "live");

  const guest = await browser.newContext({ baseURL: BASE_URL });
  const page = await guest.newPage();
  await goto(page, `/join/${classroom.code}`);
  await page.getByRole("button", { name: uiText("join_option_guest") }).click();
  const picker = page.getByLabel(uiText("join_pick_activity"));
  await expect(picker).toBeVisible();
  await expect(page.getByRole("button", { name: uiText("join_start") })).toBeDisabled();
  await picker.selectOption({ label: topicB.title });
  await expect(page.getByRole("heading", { name: topicB.title })).toBeVisible();
  await page.getByLabel(uiText("join_name_label")).fill("選乙訪客");
  await page.getByText(uiText("join_tos")).click();
  await page.getByRole("button", { name: uiText("join_start") }).click();
  await expect(page).toHaveURL(new RegExp(`/dialogue\\?activityId=${startedB.activityId}`));
  await expect(page.getByRole("heading", { name: topicB.title })).toBeVisible();
  await guest.close();
});

test("a guest returns from the terms and privacy pages to the join page", async ({ page, teacherApi }) => {
  const classroom = await createClassroom(teacherApi, uniqueName("legal-back"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "正義是什麼？",
    statement: "一個城市該如何分配資源才稱得上正義？",
  });
  await startActivity(teacherApi, classroom.classroomId, topic.id, "live");
  await goto(page, `/join/${classroom.code}`);
  const guestOption = page.getByRole("button", { name: uiText("join_option_guest") });

  for (const link of ["legal_terms_link", "legal_privacy_link"] as const) {
    await guestOption.click();
    await page.getByRole("link", { name: uiText(link) }).click();
    await expect(page.getByRole("heading", { level: 1, name: uiText(link) })).toBeVisible();
    await page.getByRole("button", { name: uiText("common_back"), exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/join/${classroom.code}$`));
    await expect(guestOption).toBeVisible();
  }
});

test("the teacher projects the class join code in a modal from the members tab (#569)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("class-project"));
  const teacher = await openSessionAs(browser, request, "teacher", `/classrooms/${classroom.classroomId}?tab=members`);
  try {
    await teacher.page
      .getByRole("button", { name: uiText("classroom_code_project") })
      .first()
      .click();
    const dialog = teacher.page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("heading", { name: uiText("classroom_code_title") })).toBeVisible();
    await expect(dialog.getByText(classroom.code, { exact: true })).toBeVisible();
    await dialog.getByRole("button", { name: uiText("common_close") }).click();
    await expect(dialog).toHaveCount(0);
  } finally {
    await closeSession(teacher);
  }
});

test("a live activity code joins that exact activity as a guest and as a signed-in student (#569)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("activity-code"));
  const topicA = await createTopic(teacherApi, classroom.classroomId, {
    title: `活動碼甲題 ${uniqueName("a")}`,
    statement: "第一場活動",
    axes: [{ name: "甲", left: "左", right: "右" }],
  });
  const topicB = await createTopic(teacherApi, classroom.classroomId, {
    title: `活動碼乙題 ${uniqueName("b")}`,
    statement: "第二場活動",
    axes: [{ name: "乙", left: "左", right: "右" }],
  });
  await startActivity(teacherApi, classroom.classroomId, topicA.id, "live");
  const startedB = await startActivity(teacherApi, classroom.classroomId, topicB.id, "live");
  if (!startedB.joinCode) throw new Error("expected activity join code");
  const sharePath = `/join/${startedB.joinCode}`;

  const guestContext = await browser.newContext({ baseURL: BASE_URL, locale: "zh-TW" });
  try {
    const page = await guestContext.newPage();
    await goto(page, sharePath);
    await expect(page.getByText(uiText("join_scope_activity"))).toBeVisible();
    await expect(page.getByRole("heading", { name: topicB.title })).toBeVisible();
    await page.getByRole("button", { name: uiText("join_option_guest") }).click();
    await page.getByLabel(uiText("join_name_label")).fill("活動碼訪客");
    await page.getByText(uiText("join_tos")).click();
    await page.getByRole("button", { name: uiText("join_start") }).click();
    await expect(page).toHaveURL(new RegExp(`/dialogue\\?activityId=${startedB.activityId}`));
    await expect(page.getByRole("heading", { name: topicB.title })).toBeVisible();
  } finally {
    await guestContext.close();
  }

  const student = await openSessionAs(browser, request, "student", sharePath);
  try {
    await expect(student.page.getByText(uiText("join_scope_activity"))).toBeVisible();
    await student.page.getByText(uiText("join_tos")).click();
    await student.page.getByRole("button", { name: uiText("join_start") }).click();
    await expect(student.page).toHaveURL(new RegExp(`/dialogue\\?activityId=${startedB.activityId}`));
    await expect(student.page.getByRole("heading", { name: topicB.title })).toBeVisible();
  } finally {
    await closeSession(student);
  }
});

test("the live board projects the activity six-code in an invite dialog (#569)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("activity-invite"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "活動邀請題",
    statement: "投影模式",
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");
  if (!started.joinCode) throw new Error("expected activity join code");
  const teacher = await openSessionAs(browser, request, "teacher", `/t/live/${started.activityId}`);
  try {
    await teacher.page.getByRole("button", { name: uiText("live_invite_students") }).click();
    const dialog = teacher.page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(uiText("activity_code_title"), { exact: true })).toBeVisible();
    await expect(dialog.getByText(started.joinCode, { exact: true })).toBeVisible();
    await expect(dialog.getByRole("button", { name: uiText("classroom_code_copy") })).toBeVisible();
    await expect(dialog.getByRole("button", { name: uiText("join_link_copy") })).toBeVisible();
    await dialog.getByRole("button", { name: uiText("common_close") }).click();
    await expect(dialog).toHaveCount(0);
  } finally {
    await closeSession(teacher);
  }
});

test("an empty classroom accepts signed-in members by code and asks guests to sign in (#569)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const name = uniqueName("empty");
  const classroom = await createClassroom(teacherApi, name);
  const path = `/join/${classroom.code}`;
  const guestContext = await browser.newContext({ baseURL: BASE_URL, locale: "zh-TW" });
  try {
    const page = await guestContext.newPage();
    await goto(page, path);
    await expect(page.getByText(uiText("join_no_activity"))).toBeVisible();
    await expect(page.getByRole("button", { name: uiText("join_option_guest") })).toHaveCount(0);
    const signIn = page.getByRole("link", { name: uiText("join_option_account_hint") });
    await expect(signIn).toBeVisible();
    await expect(signIn).toHaveAttribute("href", `/login?next=${encodeURIComponent(path)}`);
    expect((await listMembers(teacherApi, classroom.classroomId)).items).toHaveLength(0);
  } finally {
    await guestContext.close();
  }
  const student = await openSessionAs(browser, request, "student", `${path}?draft=why%20so`);
  try {
    await expect(student.page.getByText(uiText("join_no_activity"))).toBeVisible();
    const enroll = student.page.getByRole("button", { name: uiText("room_invite_accept_classroom") });
    await expect(enroll).toBeDisabled();
    await student.page.getByText(uiText("join_tos")).click();
    await enroll.click();
    await expect(student.page).toHaveURL(new RegExp(`/classrooms/${classroom.classroomId}$`));
    await expect(student.page.getByRole("heading", { name, exact: true })).toBeVisible();
    expect((await listMembers(teacherApi, classroom.classroomId)).items).toHaveLength(1);

    await goto(student.page, path);
    await student.page.getByText(uiText("join_tos")).click();
    await student.page.getByRole("button", { name: uiText("room_invite_accept_classroom") }).click();
    await expect(student.page).toHaveURL(new RegExp(`/classrooms/${classroom.classroomId}$`));
    expect((await listMembers(teacherApi, classroom.classroomId)).items).toHaveLength(1);
  } finally {
    await closeSession(student);
  }
});

test("the teacher can disable, re-enable and reset the classroom invite code (#569)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("code-controls"));
  const teacher = await openSessionAs(browser, request, "teacher", `/classrooms/${classroom.classroomId}?tab=members`);
  const section = teacher.page
    .locator("section")
    .filter({ has: teacher.page.getByRole("heading", { name: uiText("classroom_code_title") }) });
  try {
    await expect(section.getByText(classroom.code, { exact: true })).toBeVisible();
    await section.getByRole("button", { name: uiText("classroom_code_disable") }).click();
    await expect(section.getByText(uiText("classroom_code_disabled"))).toBeVisible({ timeout: 15_000 });
    await expect(section.getByText(classroom.code, { exact: true })).toHaveCount(0);
    expect((await request.get(`/api/join/${classroom.code}`)).status()).toBe(404);

    await section.getByRole("button", { name: uiText("classroom_code_enable") }).click();
    await expect(section.getByText(classroom.code, { exact: true })).toBeVisible({ timeout: 15_000 });
    expect((await request.get(`/api/join/${classroom.code}`)).status()).toBe(200);

    await section.getByRole("button", { name: uiText("classroom_code_reset") }).click();
    const dialog = teacher.page.getByRole("alertdialog");
    await expect(dialog).toContainText(uiText("classroom_code_reset_title"));
    await dialog.getByRole("button", { name: uiText("classroom_code_reset") }).click();
    await expect
      .poll(async () => (await listClassrooms(teacherApi)).find((room) => room.id === classroom.classroomId)?.code)
      .not.toBe(classroom.code);
    const fresh = (await listClassrooms(teacherApi)).find((room) => room.id === classroom.classroomId)?.code;
    if (!fresh) throw new Error("expected a fresh classroom code");
    await expect(section.getByText(fresh, { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(section.getByText(classroom.code, { exact: true })).toHaveCount(0);
    expect((await request.get(`/api/join/${classroom.code}`)).status()).toBe(404);
    expect((await request.get(`/api/join/${fresh}`)).status()).toBe(200);
  } finally {
    await closeSession(teacher);
  }
});

test("a signed-in student with two live activities joins the classroom page instead of picking (#569)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const name = uniqueName("empty-multi");
  const classroom = await createClassroom(teacherApi, name);
  const topicA = await createTopic(teacherApi, classroom.classroomId, {
    title: `多場甲 ${uniqueName("a")}`,
    statement: "第一場活動",
    axes: [{ name: "甲", left: "左", right: "右" }],
  });
  const topicB = await createTopic(teacherApi, classroom.classroomId, {
    title: `多場乙 ${uniqueName("b")}`,
    statement: "第二場活動",
    axes: [{ name: "乙", left: "左", right: "右" }],
  });
  await startActivity(teacherApi, classroom.classroomId, topicA.id, "live");
  await startActivity(teacherApi, classroom.classroomId, topicB.id, "live");
  const student = await openSessionAs(browser, request, "student", `/join/${classroom.code}`);
  try {
    await expect(student.page.getByText(uiText("join_multiple_activities"))).toBeVisible();
    await expect(student.page.getByLabel(uiText("join_pick_activity"))).toHaveCount(0);
    const enroll = student.page.getByRole("button", { name: uiText("room_invite_accept_classroom") });
    await student.page.getByText(uiText("join_tos")).click();
    await enroll.click();
    await expect(student.page).toHaveURL(new RegExp(`/classrooms/${classroom.classroomId}$`));
    await expect(student.page.getByRole("heading", { name, exact: true })).toBeVisible();
    expect((await listMembers(teacherApi, classroom.classroomId)).items).toHaveLength(1);
  } finally {
    await closeSession(student);
  }
});
