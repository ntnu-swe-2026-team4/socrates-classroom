import { resolve } from "node:path";
import {
  createClassroom,
  createTopic,
  finishActivity,
  joinByCode,
  startActivity,
  STRONG_E2E_PASSWORD,
} from "./utils/api";
import { expect, test } from "./utils/fixtures";
import { escapeRegExp, uiText } from "./utils/i18n";
import { uniqueName } from "./utils/isolation";
import { goto, reload } from "./utils/navigate";
import { closeSession, openSessionAs } from "./utils/server";

const TAB_LABELS = () => [
  uiText("room_tab_activity"),
  uiText("room_tab_topics"),
  uiText("room_tab_announcements"),
  uiText("room_tab_board"),
  uiText("room_tab_calendar"),
  uiText("room_tab_members"),
];

test("six classroom channels render for the teacher", async ({ browser, request, teacherApi }) => {
  const classroom = await createClassroom(teacherApi, uniqueName("tabs"));
  const teacher = await openSessionAs(browser, request, "teacher", `/classrooms/${classroom.classroomId}`);
  await teacher.page.getByRole("button", { name: uiText("first_topic_skip") }).click();
  const tabs = teacher.page.getByRole("navigation", { name: uiText("room_tabs") });
  await expect(tabs).toBeVisible();
  for (const label of TAB_LABELS()) await expect(tabs.getByText(label)).toBeVisible();
  await closeSession(teacher);
});

test("teacher creates a classroom through the dialog and sees its invite code", async ({ browser, request }) => {
  const teacher = await openSessionAs(browser, request, "teacher", "/classrooms?view=teaching");
  const name = uniqueName("開課");
  await teacher.page.getByRole("button", { name: uiText("nav_setup") }).click();
  await teacher.page.getByLabel(uiText("setup_class_label")).fill(name);
  await teacher.page.getByRole("button", { name: uiText("setup_create") }).click();
  await expect(teacher.page).toHaveURL(/\/classrooms\/c_/);
  await expect(teacher.page.getByRole("heading", { name })).toBeVisible();
  await expect(teacher.page.getByRole("button", { name: uiText("classroom_code_copy") })).toBeVisible();
  await closeSession(teacher);
});

test("teacher adds a custom topic and it appears in the classroom library", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("topic"));
  const teacher = await openSessionAs(browser, request, "teacher", `/classrooms/${classroom.classroomId}?tab=topics`);
  const topicTitle = `圓形監獄與監視 ${uniqueName("t")}`;
  await teacher.page.getByLabel(uiText("setup_topic_title")).fill(topicTitle);
  await teacher.page.getByLabel(uiText("setup_topic_statement")).fill("被全面監視的社會還有正義嗎？");
  await teacher.page.getByRole("button", { name: uiText("setup_topic_add") }).click();
  await expect(teacher.page.getByText(topicTitle).first()).toBeVisible({ timeout: 15_000 });
  await closeSession(teacher);
});

test("AI topic generation produces candidates from the mock LLM (#629)", async ({ browser, request, teacherApi }) => {
  const classroom = await createClassroom(teacherApi, uniqueName("ai-topic"));
  const teacher = await openSessionAs(browser, request, "teacher", `/classrooms/${classroom.classroomId}?tab=topics`);
  await teacher.page.getByRole("tab", { name: uiText("setup_topic_ai") }).click();
  const generate = teacher.page.getByRole("button", { name: uiText("setup_topic_generate") });
  await teacher.page.getByPlaceholder(uiText("setup_topic_direction")).fill("友誼與誠實的兩難");
  await generate.click();
  await expect(generate).toBeEnabled({ timeout: 60_000 });

  const candidate = teacher.page.getByRole("button", { name: /友誼與誠實的兩難（提案 1）/ });
  await expect(candidate).toBeVisible({ timeout: 15_000 });
  await candidate.click();
  const addGenerated = teacher.page.getByRole("button", { name: uiText("setup_topic_add") });
  await expect(addGenerated).toBeVisible();
  await addGenerated.click();
  await expect(teacher.page.getByText(/友誼與誠實的兩難（提案 1）/).first()).toBeVisible({ timeout: 15_000 });
  await closeSession(teacher);
});

test("AI-generated candidates preview their value axes and persist them on add (#1057)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("ai-axes"));
  const direction = `AI 軸預覽 ${uniqueName("a")}`;
  const title = `${direction}（提案 1）`;
  const teacher = await openSessionAs(browser, request, "teacher", `/classrooms/${classroom.classroomId}?tab=topics`);
  await teacher.page.setViewportSize({ width: 375, height: 812 });
  await teacher.page.getByRole("tab", { name: uiText("setup_topic_ai") }).click();
  await teacher.page.getByPlaceholder(uiText("setup_topic_direction")).fill(direction);
  await teacher.page.getByRole("button", { name: uiText("setup_topic_generate") }).click();
  const candidate = teacher.page.getByRole("button", { name: new RegExp(escapeRegExp(title)) });
  await expect(candidate).toBeVisible({ timeout: 30_000 });
  await expect(candidate).toContainText("價值取捨");
  await expect(candidate).toContainText("重視原則與規則");
  await expect(candidate).toContainText("重視結果與福祉");
  await expect.poll(() => teacher.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await candidate.click();
  await teacher.page.getByRole("button", { name: uiText("setup_topic_add") }).click();
  const editButton = teacher.page.getByRole("button", {
    name: uiText("topic_edit_label", { title }),
  });
  await expect(editButton).toBeVisible({ timeout: 15_000 });
  await editButton.click();
  const dialog = teacher.page.getByRole("dialog");
  await expect(dialog.getByLabel(`${uiText("setup_axis_name")} 1`)).toHaveValue("價值取捨");
  await expect(dialog.getByLabel(`${uiText("setup_axis_left")} 1`)).toHaveValue("重視原則與規則");
  await expect(dialog.getByLabel(`${uiText("setup_axis_right")} 1`)).toHaveValue("重視結果與福祉");
  await expect(dialog.getByLabel(`${uiText("setup_axis_name")} 2`)).toHaveValue("情境考量 1");
  await closeSession(teacher);
});

test("AI generation returns the seeded default topic when the direction names it (#123)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("default-topic"));
  const teacher = await openSessionAs(browser, request, "teacher", `/classrooms/${classroom.classroomId}?tab=topics`);
  const add = teacher.page
    .locator("section")
    .filter({ has: teacher.page.getByRole("heading", { name: uiText("classroom_topics"), exact: true }) });
  await add.getByRole("tab", { name: uiText("setup_topic_ai") }).click();
  await add.getByPlaceholder(uiText("setup_topic_direction")).fill("電車難題");
  await add.getByRole("button", { name: uiText("setup_topic_generate") }).click();
  const candidate = add.getByRole("button", { name: /電車難題：你會拉桿嗎？/ });
  await expect(candidate).toBeVisible({ timeout: 15_000 });
  await candidate.click();
  await expect(add.getByLabel(`${uiText("setup_axis_name")} 1`)).toHaveCount(0);
  const addGenerated = add.getByRole("button", { name: uiText("setup_topic_add") });
  await expect(addGenerated).toBeEnabled();
  await addGenerated.click();
  await expect(add.getByText(/電車難題：你會拉桿嗎？/).first()).toBeVisible({ timeout: 15_000 });
  await closeSession(teacher);
});

test("trilingual AI-homework system topic seeded by migration appears in the topic picker (#629)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("system-topic"));
  const teacher = await openSessionAs(browser, request, "teacher", `/classrooms/${classroom.classroomId}`);
  await teacher.page.getByRole("button", { name: uiText("first_topic_skip") }).click();
  const systemTopic = teacher.page.getByRole("button", { name: "作業與考試的 AI 使用" });
  await expect(systemTopic).toBeVisible({ timeout: 15_000 });
  await expect(systemTopic).toContainText("當今業界已逐漸整合 AI 共同協作");
  await closeSession(teacher);
});

test("teacher starts a live activity from a picked topic and enters the live board", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("start-live"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "在場直播題",
    statement: "直播中的討論",
  });
  const teacher = await openSessionAs(browser, request, "teacher", `/classrooms/${classroom.classroomId}`);
  const startSection = teacher.page
    .locator("section")
    .filter({ has: teacher.page.getByRole("heading", { name: uiText("classroom_new_topic"), exact: true }) });
  await startSection.getByRole("button", { name: topic.title }).click();
  await teacher.page.getByRole("button", { name: uiText("setup_activity_start") }).click();
  await expect(teacher.page).toHaveURL(/\/t\/live\//);
  await expect(teacher.page.getByRole("heading", { name: uiText("live_roster_title") })).toBeVisible();
  await expect(teacher.page.getByText(uiText("live_empty"))).toBeVisible();
  await closeSession(teacher);
});

test("value axes live on the topic and are inherited by the start-activity flow (#932)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("axes"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "軸單一入口題",
    statement: "開始活動沿用題目上的軸",
    axes: [{ name: "正義", left: "規則", right: "結果" }],
  });
  const noAxes = await createTopic(teacherApi, classroom.classroomId, {
    title: `無軸題 ${uniqueName("n")}`,
    statement: "先在題目編輯設定軸",
    axes: [],
  });
  const teacher = await openSessionAs(browser, request, "teacher", `/classrooms/${classroom.classroomId}`);
  const startSection = () =>
    teacher.page
      .locator("section")
      .filter({ has: teacher.page.getByRole("heading", { name: uiText("classroom_new_topic"), exact: true }) });

  await startSection()
    .getByRole("button", { name: new RegExp(topic.title) })
    .click();
  const start = startSection().getByRole("button", { name: uiText("setup_activity_start"), exact: true });
  await expect(start).toBeEnabled();
  await expect(teacher.page.getByRole("textbox", { name: `${uiText("setup_axis_name")} 1` })).toHaveCount(0);
  await expect(teacher.page.getByRole("button", { name: uiText("setup_axis_add") })).toHaveCount(0);

  await startSection()
    .getByRole("button", { name: new RegExp(noAxes.title) })
    .click();
  await expect(start).toBeDisabled();
  await expect(teacher.page.getByText(uiText("setup_axes_needed"))).toBeVisible();

  const tabs = teacher.page.getByRole("navigation", { name: uiText("room_tabs") });
  await tabs.getByRole("link", { name: uiText("room_tab_topics") }).click();
  await teacher.page.getByRole("button", { name: uiText("topic_edit_label", { title: noAxes.title }) }).click();
  const dialog = teacher.page.getByRole("dialog");
  await dialog.getByRole("button", { name: uiText("setup_axis_add") }).click();
  await dialog.getByLabel(`${uiText("setup_axis_name")} 1`).fill("公平");
  await dialog.getByLabel(`${uiText("setup_axis_left")} 1`).fill("相同");
  await dialog.getByLabel(`${uiText("setup_axis_right")} 1`).fill("因人而異");
  await dialog.getByRole("button", { name: uiText("topic_edit_save") }).click();
  await expect(teacher.page.getByText(uiText("topic_edit_saved"))).toBeVisible({ timeout: 15_000 });

  await tabs.getByRole("link", { name: uiText("room_tab_activity") }).click();
  await startSection()
    .getByRole("button", { name: new RegExp(noAxes.title) })
    .click();
  await expect(start).toBeEnabled();
  await expect(teacher.page.getByText(uiText("setup_axes_needed"))).toBeHidden();
  await start.click();
  await expect(teacher.page).toHaveURL(/\/t\/live\//);
  await expect(teacher.page.getByRole("heading", { name: uiText("live_title") })).toBeVisible();
  await closeSession(teacher);
});

test("test-mode activity creates capped, all-or-nothing slots (#776)", async ({ browser, request, teacherApi }) => {
  const classroom = await createClassroom(teacherApi, uniqueName("slots"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "測試模式題",
    statement: "測試模式的討論",
  });
  const teacher = await openSessionAs(browser, request, "teacher", `/classrooms/${classroom.classroomId}`);
  const startSection = teacher.page
    .locator("section")
    .filter({ has: teacher.page.getByRole("heading", { name: uiText("classroom_new_topic"), exact: true }) });
  await startSection.getByRole("button", { name: topic.title }).click();
  await teacher.page.getByText(uiText("classroom_mode_test")).click();
  await expect(teacher.page.getByText(uiText("classroom_mode_test_hint"))).toBeVisible();
  await teacher.page.getByRole("button", { name: uiText("classroom_start_test") }).click();
  await expect(teacher.page).toHaveURL(/\/t\/live\//);
  await expect(teacher.page.getByText(uiText("live_test_badge"), { exact: true })).toBeVisible();
  await expect(teacher.page.getByText(uiText("live_slots_empty"))).toBeVisible();

  const countInput = teacher.page.getByLabel(uiText("live_slots_count"));
  await countInput.fill("7");
  await expect(teacher.page.getByRole("alert").filter({ hasText: "1 到 6" })).toBeVisible();
  await expect(teacher.page.getByRole("button", { name: uiText("live_slots_create") })).toBeDisabled();

  await countInput.fill("6");
  await teacher.page.getByRole("button", { name: uiText("live_slots_create") }).click();
  await expect(teacher.page.getByText(uiText("live_slots_cap", { max: 6 }))).toBeVisible({ timeout: 15_000 });
  await expect(teacher.page.getByRole("link", { name: /開啟.*的對話/ })).toHaveCount(6);
  await expect(teacher.page.getByRole("button", { name: uiText("live_slots_create") })).toBeDisabled();
  await closeSession(teacher);
});

test("announcements posted by the teacher appear in the community feed", async ({ browser, request, teacherApi }) => {
  const classroom = await createClassroom(teacherApi, uniqueName("announce"));
  const teacher = await openSessionAs(
    browser,
    request,
    "teacher",
    `/classrooms/${classroom.classroomId}?tab=announcements`,
  );
  const body = `本週暫停一次討論 ${uniqueName("a")}`;
  await teacher.page.getByLabel(uiText("room_announce_placeholder")).fill(body);
  await teacher.page.getByRole("button", { name: uiText("room_announce_publish") }).click();
  await expect(teacher.page.getByText(body)).toBeVisible({ timeout: 15_000 });
  await closeSession(teacher);
});

test("discussion board supports posting and threaded replies (#490)", async ({ browser, request, teacherApi }) => {
  const classroom = await createClassroom(teacherApi, uniqueName("board"));
  const teacher = await openSessionAs(browser, request, "teacher", `/classrooms/${classroom.classroomId}?tab=board`);
  const post = `如果正義就是強者的利益呢？ ${uniqueName("p")}`;
  await teacher.page.getByLabel(uiText("room_board_placeholder")).fill(post);
  await teacher.page.getByRole("button", { name: uiText("room_board_post") }).click();
  await expect(teacher.page.getByText(post)).toBeVisible({ timeout: 15_000 });

  await teacher.page
    .getByRole("button", { name: uiText("room_board_reply") })
    .first()
    .click();
  const reply = "可是弱者也有遵守規則的理由。";
  await teacher.page.getByLabel(uiText("room_board_reply_placeholder")).fill(reply);
  await teacher.page.getByRole("button", { name: uiText("room_send") }).click();
  await expect(teacher.page.getByText(reply)).toBeVisible({ timeout: 15_000 });
  await closeSession(teacher);
});

test("a teacher sees a member's saved avatar on the board and roster (#1040)", async ({
  adminApi,
  browser,
  page,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("board-avatar"));
  const email = `${uniqueName("member")}@socrates.tw`;
  const name = "小林同學";
  const password = STRONG_E2E_PASSWORD;
  const created = await adminApi.post("/api/admin/users", { data: { name, email, password } });
  expect(created.status()).toBe(201);
  expect((await page.request.post("/api/auth/login", { data: { email, password } })).status()).toBe(200);
  expect((await page.request.patch("/api/me/preferences", { data: { tourSeen: true } })).status()).toBe(200);
  await joinByCode(page.request, classroom.code);
  await goto(page, "/settings?section=account");
  const form = page.locator("form").filter({ has: page.getByLabel(uiText("profile_name")) });
  await form
    .getByLabel(uiText("profile_avatar_upload"))
    .setInputFiles(resolve(import.meta.dirname, "../public/apple-touch-icon.png"));
  await form.getByRole("button", { name: uiText("profile_avatar_apply") }).click();
  await form.getByRole("button", { name: uiText("common_save"), exact: true }).click();
  await expect(form.getByText(uiText("profile_saved"))).toBeVisible();

  const board = `/classrooms/${classroom.classroomId}?tab=board`;
  const post = "法律和正義有什麼不同？";
  await goto(page, board);
  await page.getByLabel(uiText("room_board_placeholder")).fill(post);
  await page.getByRole("button", { name: uiText("room_board_post") }).click();
  await expect(page.getByText(post)).toBeVisible();
  const teacher = await openSessionAs(browser, request, "teacher", board);
  const article = teacher.page.getByRole("article").filter({ hasText: post });
  await expect(article.getByText(name)).toBeVisible();
  await expect(article.locator("img")).toHaveJSProperty("naturalWidth", 128);
  const tabs = teacher.page.getByRole("navigation", { name: uiText("room_tabs") });
  await tabs.getByText(uiText("room_tab_members")).click();
  const row = teacher.page.getByRole("listitem").filter({ hasText: name });
  await expect(row.locator("img")).toHaveJSProperty("naturalWidth", 128);
  expect((await page.request.delete("/api/me/avatar")).status()).toBe(204);
  await reload(teacher.page);
  await expect(row.getByText("小", { exact: true })).toBeVisible();
  await tabs.getByText(uiText("room_tab_board")).click();
  await expect(article.getByText("小", { exact: true })).toBeVisible();
  await expect(article.locator("img")).toHaveCount(0);
  await closeSession(teacher);
});

test("calendar supports creating and deleting a scheduled event", async ({ browser, request, teacherApi }) => {
  const classroom = await createClassroom(teacherApi, uniqueName("calendar"));
  const teacher = await openSessionAs(browser, request, "teacher", `/classrooms/${classroom.classroomId}?tab=calendar`);
  const eventTitle = `公民課辯論 ${uniqueName("e")}`;
  await teacher.page.getByRole("button", { name: uiText("calendar_add") }).click();
  const dialog = teacher.page.getByRole("dialog");
  await dialog.getByLabel(uiText("calendar_event_title")).fill(eventTitle);
  await dialog.getByRole("button", { name: uiText("common_save") }).click();
  await expect(teacher.page.getByText(eventTitle).first()).toBeVisible({ timeout: 15_000 });

  await teacher.page.getByRole("button", { name: `${uiText("room_delete")} · ${eventTitle}` }).click();
  const confirmDialog = teacher.page.getByRole("alertdialog");
  await confirmDialog.getByRole("button", { name: uiText("room_delete") }).click();
  await expect(teacher.page.getByText(eventTitle)).toHaveCount(0);
  await closeSession(teacher);
});

test("a topic scheduled from the calendar starts as the classroom's current activity (#792)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("sched"));
  const topic = await createTopic(teacherApi, classroom.classroomId, { title: "排定題", statement: "排定的討論" });
  const teacher = await openSessionAs(browser, request, "teacher", `/classrooms/${classroom.classroomId}?tab=topics`);
  await teacher.page
    .getByRole("listitem")
    .filter({ hasText: topic.title })
    .getByRole("button", { name: uiText("calendar_schedule_discussion") })
    .click();
  await expect(teacher.page).toHaveURL(/tab=calendar/);
  const dialog = teacher.page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByLabel(uiText("calendar_event_note")).fill("準時開始");
  await dialog.getByRole("button", { name: uiText("common_save") }).click();
  await expect(teacher.page.getByRole("button", { name: uiText("calendar_start_discussion") })).toBeVisible({
    timeout: 15_000,
  });
  await expect(teacher.page.getByText(topic.title).first()).toBeVisible();
  await teacher.page.getByRole("button", { name: uiText("calendar_start_discussion") }).click();
  await teacher.page.getByRole("button", { name: uiText("setup_activity_start") }).click();
  await expect(teacher.page).toHaveURL(/\/t\/live\//);
  await teacher.page.getByRole("link", { name: uiText("classroom_back_to_room") }).click();
  await expect(teacher.page).toHaveURL(new RegExp(`/classrooms/${classroom.classroomId}`));
  await expect(teacher.page.getByRole("heading", { name: uiText("classroom_current") })).toBeVisible({
    timeout: 15_000,
  });
  await expect(teacher.page.getByText(topic.title).first()).toBeVisible();
  await closeSession(teacher);
});

test("the teacher demo path: start a live activity from the topic list lands on its panel with a way back (#571)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("walkthrough"));
  const teacher = await openSessionAs(browser, request, "teacher", `/classrooms/${classroom.classroomId}?tab=topics`);
  const topicTitle = `無知之幕 ${uniqueName("w")}`;
  await teacher.page.getByLabel(uiText("setup_topic_title")).fill(topicTitle);
  await teacher.page.getByLabel(uiText("setup_topic_statement")).fill("正義的原則能在無知之幕後達成嗎？");

  await teacher.page.getByRole("button", { name: uiText("setup_topic_add") }).click();
  await expect(teacher.page.getByText(uiText("setup_topic_added"))).toBeVisible();

  await teacher.page.getByRole("button", { name: uiText("topic_edit_label", { title: topicTitle }) }).click();
  const dialog = teacher.page.getByRole("dialog");
  await dialog.getByRole("button", { name: uiText("setup_axis_add") }).click();
  await dialog.getByLabel(`${uiText("setup_axis_name")} 1`).fill("自由 ↔ 平等");
  await dialog.getByLabel(`${uiText("setup_axis_left")} 1`).fill("自由");
  await dialog.getByLabel(`${uiText("setup_axis_right")} 1`).fill("平等");
  await dialog.getByRole("button", { name: uiText("topic_edit_save") }).click();
  await expect(teacher.page.getByText(uiText("topic_edit_saved"))).toBeVisible({ timeout: 15_000 });

  await teacher.page
    .getByRole("navigation", { name: uiText("room_tabs") })
    .getByRole("link", { name: uiText("room_tab_activity") })
    .click();
  const startSection = teacher.page
    .locator("section")
    .filter({ has: teacher.page.getByRole("heading", { name: uiText("classroom_new_topic"), exact: true }) });
  const start = startSection.getByRole("button", { name: uiText("setup_activity_start"), exact: true });
  await startSection.getByRole("button", { name: new RegExp(topicTitle) }).click();
  await expect(start).toBeEnabled();
  await expect(teacher.page.getByText(uiText("setup_axes_needed"))).toBeHidden();

  await start.click();
  await expect(teacher.page).toHaveURL(/\/t\/live\//);
  await expect(teacher.page.getByRole("heading", { name: uiText("live_title") })).toBeVisible();

  const back = teacher.page.getByRole("link", { name: uiText("classroom_back_to_room") });
  await expect(back).toBeVisible();
  await back.click();
  await expect(teacher.page).toHaveURL(new RegExp(`/classrooms/${classroom.classroomId}`));
  await closeSession(teacher);
});

test("teacher visiting their own join link is not enrolled as a student (#772)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("teacher-join"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: `老師拜訪自己的班級 ${uniqueName("t")}`,
    statement: "老師開自己的邀請連結不會變成學生。",
    prompts: ["你覺得老師需要加入自己的班嗎？"],
  });
  await startActivity(teacherApi, classroom.classroomId, topic.id, "live");

  const teacher = await openSessionAs(browser, request, "teacher", `/join/${classroom.code}`);
  await expect(teacher.page.getByRole("heading", { name: topic.title })).toBeVisible();
  const startButton = teacher.page.getByRole("button", { name: uiText("join_start") });
  await teacher.page.getByText(uiText("join_tos")).click();
  await startButton.click();
  await expect(teacher.page.getByRole("heading", { name: uiText("join_teacher_title") })).toBeVisible();
  await teacher.page.getByRole("button", { name: uiText("join_teacher_goto") }).click();
  await expect(teacher.page).toHaveURL(new RegExp(`/classrooms/${classroom.classroomId}`));
  const tabs = teacher.page.getByRole("navigation", { name: uiText("room_tabs") });
  await tabs.getByText(uiText("room_tab_members")).click();
  await expect(teacher.page.getByText(uiText("room_members_empty"))).toBeVisible();
  await closeSession(teacher);
});

test("an empty classroom can go back from copying a topic without losing keyboard focus (#781)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const name = uniqueName("onboard");
  const classroom = await createClassroom(teacherApi, name);
  const teacher = await openSessionAs(browser, request, "teacher", `/classrooms/${classroom.classroomId}`);
  try {
    const copy = teacher.page.getByRole("button", { name: uiText("classroom_copy_from") });
    const choose = teacher.page.getByRole("heading", { name: uiText("first_topic_title") });
    await expect(choose).toBeVisible();
    await expect(choose).toHaveAccessibleDescription(uiText("first_topic_step", { n: 1 }));
    await copy.press("Enter");
    const edit = teacher.page.getByRole("heading", { name: uiText("classroom_copy_from") });
    await expect(edit).toBeFocused();
    await expect(edit).toHaveAccessibleDescription(uiText("first_topic_step", { n: 2 }));
    await teacher.page.getByRole("button", { name: uiText("common_back") }).press("Enter");
    await expect(copy).toBeFocused();
    await expect(copy).toHaveAccessibleDescription(uiText("first_topic_step", { n: 1 }));
    await teacher.page.getByRole("button", { name: uiText("first_topic_skip") }).press("Enter");
    await expect(teacher.page.getByRole("heading", { level: 1, name })).toBeFocused();
    await expect(teacher.page.getByRole("navigation", { name: uiText("room_tabs") })).toBeVisible();
    await reload(teacher.page);
    await expect(choose).toBeVisible();
  } finally {
    await closeSession(teacher);
  }
});

test("activity history skips the active current activity and lists it with a report link once finished (#928)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("history"));
  const topicTitle = `活動紀錄題 ${uniqueName("h")}`;
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: topicTitle,
    statement: "進行中的活動只出現在目前的主題。",
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");
  const teacher = await openSessionAs(browser, request, "teacher", `/classrooms/${classroom.classroomId}`);
  const current = teacher.page
    .locator("section")
    .filter({ has: teacher.page.getByRole("heading", { name: uiText("classroom_current"), exact: true }) });
  await expect(current.getByText(topicTitle)).toBeVisible({ timeout: 15_000 });
  const history = teacher.page
    .locator("section")
    .filter({ has: teacher.page.getByRole("heading", { name: uiText("room_activity_history"), exact: true }) });
  await expect(history.getByText(uiText("room_activity_empty"))).toBeVisible({ timeout: 15_000 });
  await expect(history.getByText(topicTitle)).toHaveCount(0);

  await finishActivity(teacherApi, started.activityId);
  await reload(teacher.page);
  await expect(history.getByText(topicTitle)).toBeVisible({ timeout: 15_000 });
  await expect(history.getByText(uiText("classroom_finished")).first()).toBeVisible();
  const reportLink = history.getByRole("link", { name: uiText("classroom_view_report") });
  await expect(reportLink).toBeVisible();
  await expect(reportLink).toHaveAttribute("href", `/report/${started.activityId}`);
  await closeSession(teacher);
});

test("classroom home finishes an active activity through a danger confirmation dialog (#929)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("finish-home"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: `結束並查看報告題 ${uniqueName("f")}`,
    statement: "進行中的活動以紅色按鈕結束。",
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");
  const teacher = await openSessionAs(browser, request, "teacher", `/classrooms/${classroom.classroomId}`, {
    localStorage: { theme: "light" },
  });
  const current = teacher.page
    .locator("section")
    .filter({ has: teacher.page.getByRole("heading", { name: uiText("classroom_current"), exact: true }) });
  const finish = current.getByRole("button", { name: uiText("live_finish") });
  await expect(finish).toBeVisible({ timeout: 15_000 });
  await expect(finish).toHaveCSS("background-color", "rgb(163, 36, 31)");

  await finish.click();
  const dialog = teacher.page.getByRole("alertdialog");
  await expect(dialog).toContainText(uiText("live_finish_title"));
  await dialog.getByRole("button", { name: uiText("common_cancel") }).click();
  await expect(dialog).toBeHidden();
  await expect(teacher.page).toHaveURL(new RegExp(`/classrooms/${classroom.classroomId}`));

  await finish.click();
  await teacher.page
    .getByRole("alertdialog")
    .getByRole("button", { name: uiText("live_finish") })
    .click();
  await expect(teacher.page).toHaveURL(new RegExp(`/report/${started.activityId}`));
  await expect(
    teacher.page
      .getByText(uiText("report_generating"))
      .or(teacher.page.getByRole("heading", { name: uiText("report_title") })),
  ).toBeVisible();

  await goto(teacher.page, `/classrooms/${classroom.classroomId}`);
  const history = teacher.page
    .locator("section")
    .filter({ has: teacher.page.getByRole("heading", { name: uiText("room_activity_history"), exact: true }) });
  const viewReport = history
    .getByRole("listitem")
    .filter({ hasText: topic.title })
    .getByRole("link", { name: uiText("classroom_view_report") });
  await expect(viewReport).toBeVisible({ timeout: 15_000 });
  await expect(viewReport).not.toHaveCSS("background-color", "rgb(163, 36, 31)");
  await expect(teacher.page.getByRole("button", { name: uiText("live_finish"), exact: true })).toHaveCount(0);
  await viewReport.click();
  await expect(teacher.page).toHaveURL(new RegExp(`/report/${started.activityId}`));
  await closeSession(teacher);
});

test("classroom activity and topic tabs keep deep links and reloads working (#933)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("tabs-split"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: `分頁主題 ${uniqueName("t")}`,
    statement: "活動與主題分開管理",
  });
  const teacher = await openSessionAs(browser, request, "teacher", `/classrooms/${classroom.classroomId}`);
  const tabs = teacher.page.getByRole("navigation", { name: uiText("room_tabs") });
  await expect(tabs.getByRole("link", { name: uiText("room_tab_activity") })).toHaveAttribute("aria-current", "page");
  await expect(teacher.page.getByRole("heading", { name: uiText("classroom_current") })).toBeVisible();
  await expect(teacher.page.getByRole("heading", { name: uiText("room_activity_history") })).toBeVisible();
  await expect(teacher.page.getByRole("heading", { name: uiText("classroom_new_topic") })).toBeVisible();
  await expect(teacher.page.getByLabel(uiText("setup_topic_title"))).toHaveCount(0);

  await tabs.getByRole("link", { name: uiText("room_tab_topics") }).click();
  await expect(teacher.page).toHaveURL(/tab=topics/);
  await expect(teacher.page.getByRole("heading", { name: uiText("classroom_topics"), exact: true })).toBeVisible();
  await expect(teacher.page.getByLabel(uiText("setup_topic_title"))).toBeVisible();
  await expect(
    teacher.page.getByRole("button", { name: uiText("topic_edit_label", { title: topic.title }) }),
  ).toBeVisible();
  await expect(teacher.page.getByRole("heading", { name: uiText("classroom_current") })).toHaveCount(0);

  await reload(teacher.page);
  await expect(teacher.page.getByRole("heading", { name: uiText("classroom_topics"), exact: true })).toBeVisible();
  await teacher.page
    .getByRole("navigation", { name: uiText("room_tabs") })
    .getByRole("link", { name: uiText("room_tab_activity") })
    .click();
  await expect(teacher.page).not.toHaveURL(/tab=topics/);
  await expect(teacher.page.getByRole("heading", { name: uiText("classroom_current") })).toBeVisible();
  await closeSession(teacher);
});

test("one classroom runs two live activities and finishing one leaves the other active (#931)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("multi-live"));
  const topicA = await createTopic(teacherApi, classroom.classroomId, {
    title: `同時活動甲 ${uniqueName("a")}`,
    statement: "第一場同時進行的討論",
    axes: [{ name: "甲軸", left: "左甲", right: "右甲" }],
  });
  const topicB = await createTopic(teacherApi, classroom.classroomId, {
    title: `同時活動乙 ${uniqueName("b")}`,
    statement: "第二場同時進行的討論",
    axes: [{ name: "乙軸", left: "左乙", right: "右乙" }],
  });
  const startedA = await startActivity(teacherApi, classroom.classroomId, topicA.id, "live");
  const startedB = await startActivity(teacherApi, classroom.classroomId, topicB.id, "live");
  const teacher = await openSessionAs(browser, request, "teacher", `/classrooms/${classroom.classroomId}`);
  const current = teacher.page
    .locator("section")
    .filter({ has: teacher.page.getByRole("heading", { name: uiText("classroom_current"), exact: true }) });
  await expect(current.getByRole("heading", { name: topicA.title })).toBeVisible({ timeout: 15_000 });
  await expect(current.getByRole("heading", { name: topicB.title })).toBeVisible();
  const cardA = current.getByRole("heading", { name: topicA.title }).locator("..");
  const cardB = current.getByRole("heading", { name: topicB.title }).locator("..");
  await expect(cardA.getByRole("button", { name: uiText("nav_live"), exact: true })).toBeVisible();
  await expect(cardB.getByRole("button", { name: uiText("nav_live"), exact: true })).toBeVisible();
  await cardB.getByRole("button", { name: uiText("nav_live"), exact: true }).click();
  await expect(teacher.page).toHaveURL(new RegExp(`/t/live/${startedB.activityId}`));
  await goto(teacher.page, `/classrooms/${classroom.classroomId}`);

  const currentAfterLive = teacher.page
    .locator("section")
    .filter({ has: teacher.page.getByRole("heading", { name: uiText("classroom_current"), exact: true }) });
  const cardAAgain = currentAfterLive.getByRole("heading", { name: topicA.title }).locator("..");
  await expect(cardAAgain.getByRole("button", { name: uiText("live_finish"), exact: true })).toHaveCSS(
    "background-color",
    "rgb(163, 36, 31)",
  );

  await cardAAgain.getByRole("button", { name: uiText("live_finish"), exact: true }).click();
  const dialog = teacher.page.getByRole("alertdialog");
  await expect(dialog).toContainText(uiText("live_finish_title"));
  await dialog.getByRole("button", { name: uiText("live_finish") }).click();
  await expect(teacher.page).toHaveURL(new RegExp(`/report/${startedA.activityId}`));

  await goto(teacher.page, `/classrooms/${classroom.classroomId}`);
  await expect(current.getByRole("heading", { name: topicA.title })).toHaveCount(0);
  await expect(current.getByRole("heading", { name: topicB.title })).toBeVisible({ timeout: 15_000 });
  await reload(teacher.page);
  await expect(current.getByRole("heading", { name: topicB.title })).toBeVisible({ timeout: 15_000 });
  await expect(current.getByRole("heading", { name: topicA.title })).toHaveCount(0);
  const history = teacher.page
    .locator("section")
    .filter({ has: teacher.page.getByRole("heading", { name: uiText("room_activity_history"), exact: true }) });
  await expect(history.getByText(topicA.title)).toBeVisible();
  await closeSession(teacher);
});
