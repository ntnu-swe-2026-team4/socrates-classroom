import { createClassroom, createTopic, finishActivity, startActivity } from "./utils/api";
import { expect, test } from "./utils/fixtures";
import { uiText } from "./utils/i18n";
import { uniqueName } from "./utils/isolation";
import { goto, reload } from "./utils/navigate";
import { closeSession, openSessionAs } from "./utils/server";

const PRIMARY_TABS = () => [uiText("room_tab_general"), uiText("room_tab_members"), uiText("room_tab_manage")];
const GENERAL_LINKS = () => [uiText("room_tab_announcements"), uiText("room_tab_board"), uiText("room_tab_calendar")];

test("teacher sees General, Members, and Manage tabs plus General sub-view links", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("tabs"));
  const teacher = await openSessionAs(browser, request, "teacher", `/classrooms/${classroom.classroomId}`);
  const tabs = teacher.page.getByRole("navigation", { name: uiText("room_tabs") });
  await expect(tabs).toBeVisible();
  for (const label of PRIMARY_TABS()) await expect(tabs.getByRole("link", { name: label })).toBeVisible();
  for (const label of GENERAL_LINKS()) await expect(teacher.page.getByRole("link", { name: label })).toBeVisible();
  await closeSession(teacher);
});

test("teacher creates a classroom through the dialog and sees its invite code in Manage", async ({
  browser,
  request,
}) => {
  const teacher = await openSessionAs(browser, request, "teacher", "/classrooms?view=teaching");
  const name = uniqueName("開課");
  await teacher.page.getByRole("button", { name: uiText("nav_setup") }).click();
  await teacher.page.getByLabel(uiText("setup_class_label")).fill(name);
  await teacher.page.getByRole("button", { name: uiText("setup_create") }).click();
  await expect(teacher.page).toHaveURL(/\/classrooms\/c_/);
  await expect(teacher.page.getByRole("heading", { name })).toBeVisible();
  await teacher.page
    .getByRole("navigation", { name: uiText("room_tabs") })
    .getByRole("link", { name: uiText("room_tab_manage") })
    .click();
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

test("AI generation returns the seeded default topic when the direction names it (#123)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("default-topic"));
  const teacher = await openSessionAs(browser, request, "teacher", `/classrooms/${classroom.classroomId}?tab=manage`);
  const add = teacher.page
    .locator("section")
    .filter({ has: teacher.page.getByRole("heading", { name: uiText("room_topic_management"), exact: true }) });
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

test("trilingual AI-homework system topic seeded by migration appears in Topic Management (#629)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("system-topic"));
  const teacher = await openSessionAs(browser, request, "teacher", `/classrooms/${classroom.classroomId}?tab=manage`);
  const systemTopic = teacher.page.getByRole("listitem").filter({ hasText: "作業與考試的 AI 使用" });
  await expect(systemTopic).toBeVisible({ timeout: 15_000 });
  await expect(systemTopic).toContainText("當今業界已逐漸整合 AI 共同協作");
  await closeSession(teacher);
});

test("teacher starts a live activity from Topic Management and enters the live board", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("start-live"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "在場直播題",
    statement: "直播中的討論",
  });
  const teacher = await openSessionAs(browser, request, "teacher", `/classrooms/${classroom.classroomId}?tab=manage`);
  const item = teacher.page.getByRole("listitem").filter({ hasText: topic.title });
  await item.getByRole("button", { name: uiText("topic_launch_action") }).click();
  await item.getByRole("button", { name: uiText("topic_launch_go") }).click();
  await expect(teacher.page).toHaveURL(/\/t\/live\//);
  await expect(teacher.page.getByRole("heading", { name: uiText("live_roster_title") })).toBeVisible();
  await expect(teacher.page.getByText(uiText("live_empty"))).toBeVisible();
  await closeSession(teacher);
});

test("value axes live on the topic and are inherited by the launch flow (#932)", async ({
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
  const teacher = await openSessionAs(browser, request, "teacher", `/classrooms/${classroom.classroomId}?tab=manage`);

  const withAxesItem = teacher.page.getByRole("listitem").filter({ hasText: topic.title });
  await withAxesItem.getByRole("button", { name: uiText("topic_launch_action") }).click();
  await expect(withAxesItem.getByRole("button", { name: uiText("topic_launch_go") })).toBeEnabled();
  await expect(teacher.page.getByRole("textbox", { name: `${uiText("setup_axis_name")} 1` })).toHaveCount(0);
  await expect(teacher.page.getByRole("button", { name: uiText("setup_axis_add") })).toHaveCount(0);

  const noAxesItem = teacher.page.getByRole("listitem").filter({ hasText: noAxes.title });
  await noAxesItem.getByRole("button", { name: uiText("topic_launch_action") }).click();
  await expect(noAxesItem.getByRole("button", { name: uiText("topic_launch_go") })).toBeDisabled();
  await expect(noAxesItem.getByText(uiText("setup_axes_needed"))).toBeVisible();

  await teacher.page.getByRole("button", { name: uiText("topic_edit_label", { title: noAxes.title }) }).click();
  const dialog = teacher.page.getByRole("dialog");
  await dialog.getByRole("button", { name: uiText("setup_axis_add") }).click();
  await dialog.getByLabel(`${uiText("setup_axis_name")} 1`).fill("公平");
  await dialog.getByLabel(`${uiText("setup_axis_left")} 1`).fill("相同");
  await dialog.getByLabel(`${uiText("setup_axis_right")} 1`).fill("因人而異");
  await dialog.getByRole("button", { name: uiText("topic_edit_save") }).click();
  await expect(teacher.page.getByText(uiText("topic_edit_saved"))).toBeVisible({ timeout: 15_000 });

  await expect(noAxesItem.getByRole("button", { name: uiText("topic_launch_go") })).toBeEnabled();
  await expect(noAxesItem.getByText(uiText("setup_axes_needed"))).toBeHidden();
  await noAxesItem.getByRole("button", { name: uiText("topic_launch_go") }).click();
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
  const teacher = await openSessionAs(browser, request, "teacher", `/classrooms/${classroom.classroomId}?tab=manage`);
  const item = teacher.page.getByRole("listitem").filter({ hasText: topic.title });
  await item.getByRole("button", { name: uiText("topic_launch_action") }).click();
  await item.getByText(uiText("classroom_mode_test")).click();
  await expect(item.getByText(uiText("classroom_mode_test_hint"))).toBeVisible();
  await item.getByRole("button", { name: uiText("topic_launch_go") }).click();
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

test("teacher mints and revokes a classroom invite in the Manage tab", async ({ browser, request, teacherApi }) => {
  const classroom = await createClassroom(teacherApi, uniqueName("invites"));
  await createTopic(teacherApi, classroom.classroomId, { title: "邀請題", statement: "主題" });
  const teacher = await openSessionAs(browser, request, "teacher", `/classrooms/${classroom.classroomId}?tab=members`);
  await teacher.page.getByRole("link", { name: uiText("room_members_invite") }).click();
  await expect(teacher.page).toHaveURL(/tab=manage/);
  const mintButton = teacher.page.getByRole("button", { name: uiText("classroom_activity_invite") });
  await expect(mintButton).toBeVisible();
  await mintButton.click();
  const joinLink = teacher.page.getByText(/\/join\//).first();
  await expect(joinLink).toBeVisible({ timeout: 15_000 });
  await expect(teacher.page.getByText(uiText("room_invite_once"))).toBeVisible();
  await teacher.page.getByRole("button", { name: uiText("room_invite_revoke") }).click();
  const confirmDialog = teacher.page.getByRole("alertdialog");
  await expect(confirmDialog).toContainText(uiText("room_invite_revoke_title"));
  await confirmDialog.getByRole("button", { name: uiText("room_invite_revoke") }).click();
  await expect(teacher.page.getByText(uiText("room_invite_revoked"))).toBeVisible({ timeout: 15_000 });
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
  await expect(teacher.page.getByRole("button", { name: uiText("classroom_current_activities") })).toBeVisible({
    timeout: 15_000,
  });
  await expect(teacher.page.getByText(topic.title).first()).toBeVisible();
  await closeSession(teacher);
});

test("the teacher demo path: start a live activity from Topic Management lands on its panel with a way back (#571)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("walkthrough"));
  const teacher = await openSessionAs(browser, request, "teacher", `/classrooms/${classroom.classroomId}?tab=manage`);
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

  const item = teacher.page.getByRole("listitem").filter({ hasText: topicTitle });
  await item.getByRole("button", { name: uiText("topic_launch_action") }).click();
  const start = item.getByRole("button", { name: uiText("topic_launch_go") });
  await expect(start).toBeEnabled();
  await expect(item.getByText(uiText("setup_axes_needed"))).toBeHidden();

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

test("activity history starts collapsed, skips active current activity, and links finished items to report (#928)", async ({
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
  const currentCard = teacher.page.getByRole("link", { name: new RegExp(topicTitle) });
  await expect(currentCard).toBeVisible({ timeout: 15_000 });
  await expect(currentCard).toHaveAttribute("href", `/t/live/${started.activityId}`);

  const historyToggle = teacher.page.getByRole("button", { name: uiText("room_activity_history") });
  await expect(historyToggle).toHaveAttribute("aria-expanded", "false");
  await historyToggle.click();
  const history = teacher.page.locator("section").filter({ has: historyToggle });
  await expect(history.getByText(uiText("room_activity_empty"))).toBeVisible({ timeout: 15_000 });
  await expect(history.getByText(topicTitle)).toHaveCount(0);

  await finishActivity(teacherApi, started.activityId);
  await reload(teacher.page);
  const historyToggleAfter = teacher.page.getByRole("button", { name: uiText("room_activity_history") });
  await historyToggleAfter.click();
  const historyAfter = teacher.page.locator("section").filter({ has: historyToggleAfter });
  const reportLink = historyAfter.getByRole("link", { name: new RegExp(topicTitle) });
  await expect(reportLink).toBeVisible({ timeout: 15_000 });
  await expect(reportLink).toHaveAttribute(
    "href",
    `/report/${started.activityId}?classroomId=${classroom.classroomId}`,
  );
  await reportLink.click();
  await expect(teacher.page).toHaveURL(new RegExp(`/report/${started.activityId}`));
  await expect(teacher.page.getByRole("link", { name: uiText("classroom_back_to_room") })).toBeVisible();
  await closeSession(teacher);
});

test("classroom General and Manage tabs keep deep links and reloads working (#933)", async ({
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
  await expect(tabs.getByRole("link", { name: uiText("room_tab_general") })).toHaveAttribute("aria-current", "page");
  await expect(teacher.page.getByRole("button", { name: uiText("classroom_current_activities") })).toBeVisible();
  await expect(teacher.page.getByRole("button", { name: uiText("room_activity_history") })).toBeVisible();
  await expect(teacher.page.getByLabel(uiText("setup_topic_title"))).toHaveCount(0);

  await teacher.page.getByRole("link", { name: uiText("room_start_activity_link") }).click();
  await expect(teacher.page).toHaveURL(/tab=manage/);
  await expect(teacher.page.getByRole("heading", { name: uiText("room_topic_management"), exact: true })).toBeVisible();
  await expect(teacher.page.getByLabel(uiText("setup_topic_title"))).toBeVisible();
  await expect(
    teacher.page.getByRole("button", { name: uiText("topic_edit_label", { title: topic.title }) }),
  ).toBeVisible();

  await reload(teacher.page);
  await expect(teacher.page.getByRole("heading", { name: uiText("room_topic_management"), exact: true })).toBeVisible();
  await teacher.page
    .getByRole("navigation", { name: uiText("room_tabs") })
    .getByRole("link", { name: uiText("room_tab_general") })
    .click();
  await expect(teacher.page).not.toHaveURL(/tab=manage/);
  await expect(teacher.page.getByRole("button", { name: uiText("classroom_current_activities") })).toBeVisible();
  await closeSession(teacher);
});

test("one classroom runs two live activities and clicking a card opens its live board (#931)", async ({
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
  const cardA = teacher.page.getByRole("link", { name: new RegExp(topicA.title) });
  const cardB = teacher.page.getByRole("link", { name: new RegExp(topicB.title) });
  await expect(cardA).toBeVisible({ timeout: 15_000 });
  await expect(cardB).toBeVisible();
  await cardB.click();
  await expect(teacher.page).toHaveURL(new RegExp(`/t/live/${startedB.activityId}`));

  await goto(teacher.page, `/classrooms/${classroom.classroomId}`);
  await teacher.page.getByRole("link", { name: new RegExp(topicA.title) }).click();
  await expect(teacher.page).toHaveURL(new RegExp(`/t/live/${startedA.activityId}`));
  await teacher.page.getByRole("button", { name: uiText("live_finish") }).click();
  const dialog = teacher.page.getByRole("alertdialog");
  await expect(dialog).toContainText(uiText("live_finish_title"));
  await dialog.getByRole("button", { name: uiText("live_finish") }).click();
  await expect(teacher.page).toHaveURL(new RegExp(`/report/${startedA.activityId}`));

  await goto(teacher.page, `/classrooms/${classroom.classroomId}`);
  await expect(teacher.page.getByRole("link", { name: new RegExp(topicA.title) })).toHaveCount(0);
  await expect(teacher.page.getByRole("link", { name: new RegExp(topicB.title) })).toBeVisible({ timeout: 15_000 });
  await reload(teacher.page);
  await expect(teacher.page.getByRole("link", { name: new RegExp(topicB.title) })).toBeVisible({ timeout: 15_000 });
  const historyToggle = teacher.page.getByRole("button", { name: uiText("room_activity_history") });
  await historyToggle.click();
  await expect(teacher.page.getByRole("link", { name: new RegExp(topicA.title) })).toBeVisible();
  await closeSession(teacher);
});
