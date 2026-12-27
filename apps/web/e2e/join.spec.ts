import { chooseGuidance } from "./utils/dialogue";
import { goto } from "./utils/navigate";
import { ClassroomInviteCreatedSchema } from "@socrates/contract";
import { createClassroom, createTopic, joinByCode, mintActivityInvite, startActivity } from "./utils/api";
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
  await chooseGuidance(page);
  await expect(page.getByRole("heading", { name: topicB.title })).toBeVisible();
  await guest.close();
});
