import {
  type ActivityLive,
  ActivityLiveSchema,
  ReportRetryResultSchema,
  type ReportStatusResponse,
  type SocraticMode,
} from "@socrates/contract";
import { expect, test } from "./utils/fixtures";
import {
  activityLive,
  createClassroom,
  createSlots,
  createTopic,
  finishActivity,
  reportStatus,
  startActivity,
  waitForReportReady,
} from "./utils/api";
import { sendAndAwaitReply, trackSubmits } from "./utils/dialogue";
import { clockPattern, DEFAULT_LOCALE, uiText, uiTextPattern } from "./utils/i18n";
import { uniqueName } from "./utils/isolation";
import { goto, reload } from "./utils/navigate";
import { closeSessions, openSessionAs, openStudentJoinedSession } from "./utils/server";

const time = clockPattern(DEFAULT_LOCALE);
const offlineBanner = uiTextPattern("live_offline", { time });
const staleBanner = uiTextPattern("live_stale", { time });

test("teacher sees and adjusts the activity idle threshold on the live panel (#982)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("idle-threshold"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "閒置門檻題",
    statement: "學生多久沒發言算閒置？",
    prompts: [],
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live", 12);
  expect(started.idleTimeoutMinutes).toBe(12);
  const teacher = await openSessionAs(browser, request, "teacher", `/t/live/${started.activityId}`);
  try {
    const field = teacher.page.getByRole("spinbutton", { name: uiText("activity_idle_timeout_label") });
    await expect(field).toHaveValue("12");
    await expect(teacher.page.getByText(uiText("activity_idle_timeout_current", { minutes: 12 }))).toBeVisible();
    await field.fill("15");
    await teacher.page.getByRole("button", { name: uiText("activity_idle_timeout_save") }).click();
    await expect(teacher.page.getByText(uiText("activity_idle_timeout_saved"))).toBeVisible();
    await expect(field).toHaveValue("15");
    await teacher.page.getByText(uiText("live_legend_toggle")).click();
    await expect(teacher.page.getByText(uiText("live_legend_active", { minutes: 15 }))).toBeVisible();
    expect((await activityLive(teacherApi, started.activityId)).idleTimeoutMinutes).toBe(15);
  } finally {
    await closeSessions([teacher]);
  }
});

test("live board shows the offline banner and recovers automatically (#777)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("offline"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "離線題",
    statement: "離線橫幅",
    prompts: [],
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");
  const teacher = await openSessionAs(browser, request, "teacher", `/t/live/${started.activityId}`);
  await expect(teacher.page.getByRole("heading", { name: uiText("live_roster_title") })).toBeVisible();

  const syncAlert = teacher.page
    .getByRole("alert")
    .filter({ hasText: new RegExp(`${offlineBanner.source}|${staleBanner.source}`) });
  await teacher.context.setOffline(true);
  await expect(syncAlert).toBeVisible({ timeout: 45_000 });
  await expect(teacher.page.getByRole("button", { name: uiText("live_retry") })).toBeVisible();

  await teacher.context.setOffline(false);
  await expect(syncAlert).toBeHidden({ timeout: 30_000 });
  await closeSessions([teacher]);
});

test("live board surfaces a sync-failure banner with retry and recovers (#777)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("stale"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "同步失敗題",
    statement: "同步失敗橫幅",
    prompts: [],
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");
  const teacher = await openSessionAs(browser, request, "teacher", `/t/live/${started.activityId}`);
  await expect(teacher.page.getByRole("heading", { name: uiText("live_roster_title") })).toBeVisible();

  const staleAlert = teacher.page.getByRole("alert").filter({ hasText: staleBanner });
  await teacher.page.route("**/api/activities/*/live", (route) => route.abort());
  await expect(staleAlert).toBeVisible({ timeout: 30_000 });
  await expect(teacher.page.getByRole("button", { name: uiText("live_retry") })).toBeVisible();

  await teacher.page.unroute("**/api/activities/*/live");
  await teacher.page.getByRole("button", { name: uiText("live_retry") }).click();
  await expect(staleAlert).toBeHidden({ timeout: 30_000 });
  await closeSessions([teacher]);
});

test("live board surfaces degraded health and BYOK quota alerts and recovers (#624)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("health"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "健康警示題",
    statement: "警示橫幅",
    prompts: [],
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");
  const teacher = await openSessionAs(browser, request, "teacher", `/t/live/${started.activityId}`);
  await expect(teacher.page.getByRole("heading", { name: uiText("live_roster_title") })).toBeVisible();

  const retryAt = new Date(Date.now() + 3_600_000).toISOString();
  await teacher.page.route("**/api/activities/*/live", async (route) => {
    const upstream = await route.fetch();
    const body = await upstream.json();
    body.systemHealth = { kind: "degraded", scope: "teacher", providers: ["glm"], retryableAt: retryAt };
    body.byokQuota = { kind: "warning", providers: ["glm"] };
    await route.fulfill({
      status: upstream.status(),
      contentType: upstream.headers()["content-type"] ?? "application/json",
      body: JSON.stringify(body),
    });
  });
  const healthAlert = teacher.page
    .getByRole("alert")
    .filter({ hasText: uiTextPattern("live_health_teacher_key", { providers: "glm" }) });
  const quotaAlert = teacher.page
    .getByRole("alert")
    .filter({ hasText: uiTextPattern("live_health_byok_warning", { providers: "glm" }) });
  await expect(healthAlert).toBeVisible({ timeout: 30_000 });
  await expect(healthAlert).toContainText("glm");
  await expect(quotaAlert).toBeVisible();

  await teacher.page.unroute("**/api/activities/*/live");
  await expect(healthAlert).toBeHidden({ timeout: 30_000 });
  await expect(quotaAlert).toBeHidden();
  await closeSessions([teacher]);
});

const STUDENT_NAME_ROW = "王小明";

test("live board follows a student from silent to active to flagged to concluded on the roster and the class hive", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("live"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "電車難題直播",
    statement: "拉桿與否的正義",
    prompts: [],
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");

  const teacher = await openSessionAs(browser, request, "teacher", `/t/live/${started.activityId}`);
  await expect(teacher.page.getByRole("region", { name: uiText("live_wall_title") })).toBeVisible();
  await expect(teacher.page.getByText(uiText("live_empty"))).toBeVisible();

  const summaryListitem = (heading: string, label: string, n: number) =>
    teacher.page.getByRole("listitem", { name: heading, exact: true }).filter({ hasText: `${label} ${n}` });
  const hiveCell = (label: string, n: number) => summaryListitem(uiText("live_wall_status_heading"), label, n);

  const student = await openStudentJoinedSession(
    browser,
    request,
    started,
    `/dialogue?activityId=${started.activityId}`,
  );
  await expect(student.page.getByRole("textbox", { name: uiText("dlg_input_placeholder") })).toBeEnabled({
    timeout: 30_000,
  });

  const row = teacher.page.getByRole("row", { name: new RegExp(STUDENT_NAME_ROW) });
  await expect(row).toBeVisible({ timeout: 30_000 });
  await expect(row).toContainText(uiText("live_status_silent"));
  await expect(row).toContainText(uiText("live_last_never"));
  await expect(row.getByText(uiText("live_tone_none"))).toHaveCount(1);
  await expect(teacher.page.getByRole("heading", { name: uiText("live_wall_title") })).toBeVisible();
  await expect(
    teacher.page.getByRole("listitem", { name: uiText("live_wall_undeclared") }).filter({ hasText: "1" }),
  ).toBeVisible();
  await expect(
    teacher.page
      .getByRole("listitem", { name: uiText("live_wall_mode_heading") })
      .filter({ hasText: `${uiText("live_mode_probing")} 0` }),
  ).toBeVisible();

  await sendAndAwaitReply(student.page, "我會選擇不拉桿，因為主動殺人與見死不救不同。");
  await expect(row).toContainText(uiText("live_status_active"), { timeout: 30_000 });
  await expect(row).toContainText("1");
  await expect(hiveCell(uiText("live_status_active"), 1)).toBeVisible();
  await expect(hiveCell(uiText("live_status_silent"), 0)).toBeVisible();
  await expect(
    teacher.page.getByRole("listitem", { name: uiText("live_wall_undeclared") }).filter({ hasText: "0" }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(
    teacher.page
      .getByRole("listitem", { name: uiText("live_wall_mode_heading") })
      .filter({ hasText: `${uiText("live_mode_probing")} 1` }),
  ).toBeVisible({ timeout: 30_000 });

  const composer = student.page.getByRole("textbox", { name: uiText("dlg_input_placeholder") });
  await composer.fill("我想用 python 寫個排序程式順便算人數。");
  await composer.press("Enter");
  await expect(row).toContainText(uiText("violation_type_off_topic"), { timeout: 30_000 });
  const statusCell = row.getByRole("cell").filter({ has: teacher.page.locator("time") });
  const timestamp = statusCell.locator("time");
  await expect(timestamp).toBeVisible();
  await expect(timestamp).toHaveCSS("color", await statusCell.evaluate((cell) => getComputedStyle(cell).color));
  await expect(teacher.page.getByRole("status").filter({ hasText: uiText("live_new_flags", { n: 1 }) })).toBeVisible({
    timeout: 15_000,
  });

  await composer.fill("我說完了");
  await composer.press("Enter");
  await expect(row).toContainText(uiText("live_status_proposed"), { timeout: 30_000 });
  await expect(hiveCell(uiText("live_status_proposed"), 1)).toBeVisible();
  const concludeButton = student.page.getByRole("button", { name: uiText("dlg_conclude") });
  await expect(concludeButton).toBeVisible({ timeout: 30_000 });
  await concludeButton.click();
  await expect(row).toContainText(uiText("live_status_concluded"), { timeout: 30_000 });
  await expect(hiveCell(uiText("live_status_concluded"), 1)).toBeVisible();
  await expect(student.page.getByText(uiText("dlg_concluded"))).toBeVisible();

  await closeSessions([teacher, student]);
});

test("live board replaces the empty tone state with the tone label once a signal exists (#621)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("tone"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "語氣空狀態",
    statement: "有語氣訊號時不顯示空狀態",
    prompts: [],
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");
  const teacher = await openSessionAs(browser, request, "teacher", `/t/live/${started.activityId}`);
  const asOf = new Date().toISOString();
  const shared = { kind: "member" as const, concludedAt: null, conclusionProposed: false, flags: [], mode: null };
  await teacher.page.route("**/api/activities/*/live", (route) =>
    route.fulfill({
      json: ActivityLiveSchema.parse({
        activityId: started.activityId,
        idleTimeoutMinutes: 5,
        status: "active",
        finishedAt: null,
        joinCode: started.joinCode,
        joinUrl: started.joinUrl,
        asOf,
        systemHealth: { kind: "healthy" },
        byokQuota: { kind: "unused" },
        students: [
          {
            ...shared,
            id: "classified",
            name: "Classified Cal",
            status: "active",
            rounds: 2,
            lastActiveAt: asOf,
            tone: "confused",
          },
          {
            ...shared,
            id: "pending",
            name: "Pending Pat",
            status: "active",
            rounds: 1,
            lastActiveAt: asOf,
            flags: [{ id: "1", type: "profanity" }],
            tone: null,
          },
          {
            ...shared,
            id: "silent",
            name: "Silent Sam",
            status: "not_started",
            rounds: 0,
            lastActiveAt: null,
            tone: null,
          },
        ],
      } satisfies ActivityLive),
    }),
  );
  await reload(teacher.page);

  const classified = teacher.page.getByRole("row", { name: /Classified Cal/ });
  const pending = teacher.page.getByRole("row", { name: /Pending Pat/ });
  const silent = teacher.page.getByRole("row", { name: /Silent Sam/ });
  await expect(classified).toContainText(uiText("live_tone_confused"));
  await expect(classified).not.toContainText(uiText("live_tone_none"));
  await expect(pending).toContainText(uiText("violation_type_profanity"));
  for (const row of [pending, silent]) {
    const emptyTone = row.getByText(uiText("live_tone_none"));
    const statusCell = row.getByRole("cell").filter({ hasText: uiText("live_tone_none") });
    await expect(emptyTone).toBeVisible();
    await expect(emptyTone).toHaveCSS("color", await statusCell.evaluate((cell) => getComputedStyle(cell).color));
  }
  await closeSessions([teacher]);
});

test("dialogue keeps the topic statement visible after the first turn (#771)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("statement"));
  const firstPrompt = "你覺得正義是什麼？";
  const secondPrompt = "誰來決定處罰？";
  const prompts = [firstPrompt, secondPrompt];
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "命題回看",
    statement: "懲罰的正義取決於什麼？",
    prompts,
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");

  const student = await openStudentJoinedSession(
    browser,
    request,
    started,
    `/dialogue?activityId=${started.activityId}`,
  );
  const composer = student.page.getByRole("textbox", { name: uiText("dlg_input_placeholder") });
  await expect(composer).toBeEnabled({ timeout: 30_000 });

  const statement = student.page.getByText("懲罰的正義取決於什麼？");
  await expect(statement).toBeVisible();
  const opening = student.page.locator("[data-opening-question]");
  await expect(opening).toContainText(firstPrompt);
  await expect(student.page.getByText(secondPrompt)).toHaveCount(0);
  for (const prompt of prompts) {
    await expect(student.page.getByRole("button", { name: prompt })).toHaveCount(0);
  }

  await sendAndAwaitReply(student.page, "我認為懲罰必須與過錯對等。");
  await expect(statement).toBeVisible();
  await expect(opening).toHaveCount(0);
  for (const prompt of prompts) {
    await expect(student.page.getByText(prompt)).toHaveCount(0);
  }

  await closeSessions([student]);
});

test("test-mode slot list marks a concluded slot on its own, without a manual refresh (#667)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("slotend"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "結束即時題",
    statement: "測試模式結束狀態",
    prompts: [],
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "test");
  const created = await createSlots(teacherApi, started.activityId, 1);
  const slotName = created.slots[0]?.name;
  if (!slotName) throw new Error("createSlots returned no slot");

  const teacher = await openSessionAs(browser, request, "teacher", `/t/live/${started.activityId}`);
  const slotRow = teacher.page.getByRole("listitem").filter({ hasText: slotName });
  await expect(slotRow).toBeVisible();
  await expect(slotRow).toContainText(uiText("live_slot_no_utterance"));

  const dialoguePagePromise = teacher.context.waitForEvent("page");
  await slotRow.getByRole("link", { name: uiText("live_slot_open_named", { name: slotName }) }).click();
  const dialogue = await dialoguePagePromise;
  await expect(dialogue.getByRole("textbox", { name: uiText("dlg_input_placeholder") })).toBeEnabled({
    timeout: 30_000,
  });

  await sendAndAwaitReply(dialogue, "我會選擇不拉桿，因為主動殺人與見死不救不同。");
  await expect(slotRow).toContainText("1", { timeout: 30_000 });

  const composer = dialogue.getByRole("textbox", { name: uiText("dlg_input_placeholder") });
  await composer.fill("我說完了");
  await composer.press("Enter");
  const concludeButton = dialogue.getByRole("button", { name: uiText("dlg_conclude") });
  await expect(concludeButton).toBeVisible({ timeout: 30_000 });
  await concludeButton.click();
  await expect(dialogue.getByText(uiText("dlg_concluded"))).toBeVisible();

  await expect(slotRow).toContainText(uiText("live_status_concluded"), { timeout: 30_000 });

  await closeSessions([teacher]);
});

test("classroom dialogue opens with student-facing guidance and quoted topic material (#804)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("intro"));
  const statement = "一輛失控電車即將撞上五個人；你會拉桿嗎？";
  const openingPrompt = "你的直覺是拉還是不拉？";
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "開場引導題",
    statement,
    prompts: [openingPrompt],
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");

  const student = await openStudentJoinedSession(
    browser,
    request,
    started,
    `/dialogue?activityId=${started.activityId}`,
  );
  await expect(student.page.getByRole("textbox", { name: uiText("dlg_input_placeholder") })).toBeEnabled({
    timeout: 30_000,
  });

  await expect(student.page.getByText(uiText("dlg_intro_guidance"))).toBeVisible();
  const quote = student.page.locator("[data-intro-statement]");
  await expect(quote).toHaveCount(1);
  await expect(quote).toHaveText(statement);
  await expect(student.page.getByText(uiText("dlg_intro_statement_label"), { exact: true })).toBeVisible();
  await expect(student.page.locator("[data-opening-question]")).toContainText(openingPrompt);
  await expect(student.page.getByRole("button", { name: openingPrompt })).toHaveCount(0);
  await expect(student.page.getByRole("button", { name: uiText("dlg_another_question") })).toHaveCount(0);

  await sendAndAwaitReply(student.page, "我會拉桿，因為五條命多於一條命。");
  await expect(quote).toHaveCount(1);
  await expect(quote).toBeVisible();
  await expect(quote).toHaveText(statement);
  await expect(student.page.getByText(uiText("dlg_intro_statement_label"), { exact: true })).toBeVisible();

  await closeSessions([student]);
});

test("dialogue opens with a static opening question, cycles it without sending, and sends the first reply (#805)", async ({
  browser,
  request,
  teacherApi,
  browserName,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("opening"));
  const firstPrompt = "你覺得正義是什麼？";
  const secondPrompt = "誰來決定處罰？";
  const prompts = [firstPrompt, secondPrompt];
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "開場提問切換",
    statement: "懲罰的正義取決於什麼？",
    prompts,
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");

  const student = await openStudentJoinedSession(browser, request, started, "/home");
  const submits = trackSubmits(student.page, browserName);
  await goto(student.page, `/dialogue?activityId=${started.activityId}`);
  const composer = student.page.getByRole("textbox", { name: uiText("dlg_input_placeholder") });
  await expect(composer).toBeEnabled({ timeout: 30_000 });

  const opening = student.page.locator("[data-opening-question]");
  await expect(opening).toContainText(firstPrompt);
  await expect(student.page.getByText(secondPrompt)).toHaveCount(0);
  await expect(student.page.getByText(uiText("bubble_me"), { exact: true })).toHaveCount(0);
  expect(submits.inputs()).toEqual([]);

  await student.page.getByRole("button", { name: uiText("dlg_another_question") }).click();
  await expect(opening).toContainText(secondPrompt);
  await expect(student.page.getByText(firstPrompt)).toHaveCount(0);
  await expect(student.page.getByText(uiText("bubble_me"), { exact: true })).toHaveCount(0);
  expect(submits.inputs()).toEqual([]);

  await sendAndAwaitReply(student.page, "我認為懲罰必須與過錯對等。");
  expect(submits.inputs()).toEqual(["我認為懲罰必須與過錯對等。"]);
  await expect(student.page.getByText(uiText("bubble_me"), { exact: true })).toHaveCount(1);
  await expect(opening).toHaveCount(0);
  const bodyOf = (label: string) =>
    student.page.getByText(label, { exact: true }).last().locator("xpath=following-sibling::div[1]");
  await expect(bodyOf(uiText("bubble_me"))).toHaveCSS("font-family", /^"?Fraunces Variable"?, "?GenSenRounded2 TW"?/);
  await expect(bodyOf(uiText("bubble_socrates"))).toHaveCSS("font-family", /^"?Noto Sans TC Variable"?/);

  await closeSessions([student]);
});

test("live panel finish action is danger styled and confirms before ending (#929)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("finish-live"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: `直播結束題 ${uniqueName("l")}`,
    statement: "即時面板以紅色按鈕結束活動。",
    prompts: [],
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");
  const teacher = await openSessionAs(browser, request, "teacher", `/t/live/${started.activityId}`, {
    localStorage: { theme: "light" },
  });
  const finish = teacher.page.getByRole("button", { name: uiText("live_finish") });
  await expect(finish).toBeVisible({ timeout: 15_000 });
  await expect(finish).toHaveCSS("background-color", "rgb(163, 36, 31)");

  await finish.click();
  const dialog = teacher.page.getByRole("alertdialog");
  await expect(dialog).toContainText(uiText("live_finish_title"));
  await dialog.getByRole("button", { name: uiText("common_cancel") }).click();
  await expect(dialog).toBeHidden();
  await expect(teacher.page).toHaveURL(new RegExp(`/t/live/${started.activityId}`));

  await finish.click();
  await teacher.page
    .getByRole("alertdialog")
    .getByRole("button", { name: uiText("live_finish") })
    .click();
  await expect(teacher.page).toHaveURL(new RegExp(`/report/${started.activityId}`));

  await goto(teacher.page, `/t/live/${started.activityId}`);
  const reportLink = teacher.page.getByRole("link", { name: uiText("live_view_report") });
  await expect(reportLink).toBeVisible({ timeout: 15_000 });
  await expect(teacher.page.getByRole("button", { name: uiText("live_finish") })).toHaveCount(0);
  await closeSessions([teacher]);
});

test("teacher can finish a live activity and read the async class report (#674, #638)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("report"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "蘇格拉底也會同意的報告題",
    statement: "完成後產生報告",
    prompts: [],
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");

  const student = await openStudentJoinedSession(
    browser,
    request,
    started,
    `/dialogue?activityId=${started.activityId}`,
  );
  await expect(student.page.getByRole("textbox", { name: uiText("dlg_input_placeholder") })).toBeEnabled({
    timeout: 30_000,
  });
  await sendAndAwaitReply(student.page, "正義是每個人做好自己分內的事。");
  await closeSessions([student]);

  const teacher = await openSessionAs(browser, request, "teacher", `/t/live/${started.activityId}`);
  await teacher.page.getByRole("button", { name: uiText("live_finish") }).click();
  const confirmDialog = teacher.page.getByRole("alertdialog");
  await expect(confirmDialog).toContainText(uiText("live_finish_title"));
  await confirmDialog.getByRole("button", { name: uiText("live_finish") }).click();
  await expect(teacher.page).toHaveURL(new RegExp(`/report/${started.activityId}`));
  await expect(
    teacher.page
      .getByText(uiText("report_generating"))
      .or(teacher.page.getByRole("heading", { name: uiText("report_title") })),
  ).toBeVisible();

  await waitForReportReady(teacherApi, started.activityId, 120_000);
  const overview = teacher.page.getByRole("heading", { name: uiText("report_overview") });
  await expect(overview).toBeVisible({ timeout: 30_000 });
  await reload(teacher.page);
  await expect(teacher.page.getByRole("heading", { name: uiText("report_title") })).toBeVisible();
  await expect(overview).toBeVisible();
  await expect(teacher.page.getByRole("region", { name: uiText("report_preset_axes") })).toBeVisible();
  await expect(teacher.page.getByRole("region", { name: uiText("report_emergent_axes") })).toBeVisible();

  await teacher.page.getByRole("tab", { name: uiText("report_individual") }).click();
  await expect(teacher.page.getByRole("button", { name: /王小明/ })).toBeVisible();
  await expect(teacher.page.getByText(uiText("report_engagement")).first()).toBeVisible();
  const citation = teacher.page
    .getByRole("button", { name: uiText("report_turn_citations", { count: 1 }), exact: true })
    .first();
  await expect(citation).toHaveAttribute("aria-expanded", "false");
  await citation.press("Enter");
  const original = teacher.page.getByText("正義是每個人做好自己分內的事。", { exact: true });
  await expect(original).toBeVisible();
  const heading = teacher.page.getByText(uiText("report_turn_ref", { turns: 1 }), { exact: true });
  await expect(heading).toHaveCSS("border-top-style", "dashed", { pseudo: "after" });
  await teacher.page.getByRole("button", { name: uiText("report_turn_hide", { count: 1 }), exact: true }).click();
  await expect(original).toBeHidden();
  await closeSessions([teacher]);
});

test("long stance labels stay inside the chart and student names clear the axis on desktop and mobile (#1005)", async ({
  browser,
  request,
}) => {
  const teacher = await openSessionAs(browser, request, "teacher", "/home");
  const { page } = teacher;
  const low = "優先保障每個人自由選擇的權利";
  const high = "優先考量整體社會的長期利益";
  const response: ReportStatusResponse = {
    status: "ready",
    report: {
      role: "teacher",
      topicTitle: "如何分配有限資源？",
      engagementVisibility: { classReport: false, student: false },
      students: [],
      classReport: {
        overview: ["同學對分配原則有不同看法。"],
        students: [],
        unstated: [],
        axes: [],
        emergentAxes: [
          {
            name: "分配原則",
            low,
            high,
            why: "討論涉及個人與社會的取捨。",
            positions: ["學生1", "學生2", "學生3"].map((id) => ({
              id,
              turns: [1],
              view: "兩者兼顧",
              end: "middle",
              at: 50,
            })),
          },
        ],
      },
    },
  };
  try {
    await page.route("**/api/activities/stance-labels/report", (route) => route.fulfill({ json: response }));
    await goto(page, "/report/stance-labels");
    const chart = page.getByRole("group", { name: uiText("stance_stage_label", { n: 3, axes: 1 }) });
    await expect(chart).toBeVisible();
    await expect(page.getByRole("button", { name: "分配原則" })).toContainText(`${low} ↔ ${high}`);
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await expect
        .poll(() =>
          chart.evaluate(async (svg) => {
            await document.fonts.ready;
            if (!(svg instanceof SVGSVGElement)) throw new Error("Missing chart");
            const view = svg.viewBox.baseVal;
            const ends = [...svg.querySelectorAll<SVGTextElement>("[data-stance-end]")];
            const points = [...svg.querySelectorAll<SVGGElement>("[data-stance-point]")];
            const centers = points.map((point) => point.getScreenCTM()?.f);
            const names = [...svg.querySelectorAll("[data-stance-point] text")];
            return {
              chartWidth: view.width,
              visibleEnds: ends.filter((end) => {
                const box = end.getBBox();
                return box.width > 0 && box.x >= view.x && box.x + box.width <= view.x + view.width;
              }).length,
              clearNames: names.filter((name) => {
                const { top, bottom } = name.getBoundingClientRect();
                return centers.every((y) => y !== undefined && (y < top || y > bottom));
              }).length,
            };
          }),
        )
        .toEqual({ chartWidth: width === 390 ? 360 : 640, visibleEnds: 2, clearNames: 3 });
    }
  } finally {
    await closeSessions([teacher]);
  }
});

test("report page shows a generation progress bar while generating (#435)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("progress"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "進度條報告題",
    statement: "生成中顯示進度",
    prompts: [],
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");

  const student = await openStudentJoinedSession(
    browser,
    request,
    started,
    `/dialogue?activityId=${started.activityId}`,
  );
  await expect(student.page.getByRole("textbox", { name: uiText("dlg_input_placeholder") })).toBeEnabled({
    timeout: 30_000,
  });
  await sendAndAwaitReply(student.page, "正義就是各安其位。");
  await closeSessions([student]);

  const teacher = await openSessionAs(browser, request, "teacher", `/t/live/${started.activityId}`);
  await teacher.page.route("**/api/activities/*/report", (route) =>
    route.fulfill({
      json: { status: "generating", startedAt: new Date().toISOString(), progress: 42 },
    }),
  );
  await teacher.page.getByRole("button", { name: uiText("live_finish") }).click();
  const confirmDialog = teacher.page.getByRole("alertdialog");
  await expect(confirmDialog).toContainText(uiText("live_finish_title"));
  await confirmDialog.getByRole("button", { name: uiText("live_finish") }).click();
  await expect(teacher.page).toHaveURL(new RegExp(`/report/${started.activityId}`));

  const bar = teacher.page.getByRole("progressbar");
  await expect(bar).toBeVisible();
  await expect(bar).toHaveAttribute("aria-valuenow", "42");
  await expect(teacher.page.getByText(uiText("report_progress", { n: 42 }))).toBeVisible();

  await teacher.page.unroute("**/api/activities/*/report");
  await waitForReportReady(teacherApi, started.activityId);
  await reload(teacher.page);
  await expect(teacher.page.getByRole("heading", { name: uiText("report_title") })).toBeVisible();
  await closeSessions([teacher]);
});

test("classroom history shows report progress for teacher and student until completion (#435)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("card-progress"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "教室報告進度",
    statement: "一個公平的決定需要哪些條件？",
    prompts: [],
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");
  const student = await openStudentJoinedSession(
    browser,
    request,
    started,
    `/dialogue?activityId=${started.activityId}`,
  );
  await expect(student.page.getByRole("textbox", { name: uiText("dlg_input_placeholder") })).toBeEnabled({
    timeout: 30_000,
  });
  await sendAndAwaitReply(student.page, "每個人都要有表達意見的機會。");
  await finishActivity(teacherApi, started.activityId);
  await waitForReportReady(teacherApi, started.activityId);

  const teacher = await openSessionAs(browser, request, "teacher", "/home");
  const isHistory = (url: URL) => url.pathname === `/api/classrooms/${classroom.classroomId}/activities`;
  const reportPath = `/api/activities/${started.activityId}/report`;
  try {
    for (const { page } of [teacher, student]) {
      const reportRequests: string[] = [];
      page.on("request", (request) => {
        if (new URL(request.url()).pathname === reportPath) reportRequests.push(request.url());
      });
      const at = new Date().toISOString();
      await page.route(isHistory, (route) =>
        route.fulfill({
          json: {
            items: [
              {
                id: started.activityId,
                mode: "live",
                topicTitle: topic.title,
                translationStatus: "ready",
                createdAt: at,
                finishedAt: at,
                reportProgress: 64,
              },
            ],
            nextCursor: null,
          },
        }),
      );
      await goto(page, `/classrooms/${classroom.classroomId}`);
      const viewReport = page.getByRole("link", { name: uiText("classroom_view_report"), exact: true });
      await expect(viewReport).toHaveAttribute("href", `/report/${started.activityId}`);
      const bar = page.getByRole("progressbar");
      await expect(bar).toHaveAccessibleName(uiText("report_progress", { n: 64 }));
      await expect(bar).toHaveAttribute("aria-valuenow", "64");
      await expect(page.getByRole("status").filter({ hasText: uiText("report_generating") })).toHaveText(
        uiText("report_generating"),
      );
      const [complete] = await Promise.all([
        page.waitForResponse((response) => isHistory(new URL(response.url()))),
        page.unroute(isHistory),
      ]);
      expect(complete.ok()).toBe(true);
      await expect(bar).toHaveCount(0);
      await expect(viewReport).toBeEnabled();
      expect(reportRequests).toEqual([]);
    }
  } finally {
    await closeSessions([teacher, student]);
  }
});

test("student report view renders after the teacher finishes (#638)", async ({ browser, request, teacherApi }) => {
  const classroom = await createClassroom(teacherApi, uniqueName("student-report"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "學生視角報告題",
    statement: "學生也能看到報告",
    prompts: [],
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");

  const student = await openStudentJoinedSession(
    browser,
    request,
    started,
    `/dialogue?activityId=${started.activityId}`,
  );
  await expect(student.page.getByRole("textbox", { name: uiText("dlg_input_placeholder") })).toBeEnabled({
    timeout: 30_000,
  });
  await sendAndAwaitReply(student.page, "我認為城邦的正義是各司其職。");
  await closeSessions([student]);

  await finishActivity(teacherApi, started.activityId);
  await waitForReportReady(teacherApi, started.activityId);

  const studentReport = await openSessionAs(browser, request, "student", `/report/${started.activityId}`);
  await expect(studentReport.page.getByRole("heading", { name: uiText("report_title") })).toBeVisible();
  await expect(studentReport.page.getByText(uiText("report_positions"))).toBeVisible();
  const citation = studentReport.page
    .getByRole("button", { name: uiText("report_turn_citations", { count: 1 }), exact: true })
    .first();
  await expect(citation).toHaveAttribute("aria-expanded", "false");
  await citation.press("Enter");
  const original = studentReport.page.getByText("我認為城邦的正義是各司其職。", { exact: true });
  await expect(original).toBeVisible();
  await studentReport.page.getByRole("button", { name: uiText("report_turn_hide", { count: 1 }), exact: true }).click();
  await expect(original).toBeHidden();
  await closeSessions([studentReport]);
});

test("FORCE-CLASS-REPORT-FAILURE yields a partial report with per-student analyses (#790)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("fail"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "FORCE-CLASS-REPORT-FAILURE",
    statement: "班級報告刻意失敗",
    prompts: [],
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");

  const student = await openStudentJoinedSession(
    browser,
    request,
    started,
    `/dialogue?activityId=${started.activityId}`,
  );
  await expect(student.page.getByRole("textbox", { name: uiText("dlg_input_placeholder") })).toBeEnabled({
    timeout: 30_000,
  });
  await sendAndAwaitReply(student.page, "這題我只說一句：正義是守法。");
  await closeSessions([student]);

  await finishActivity(teacherApi, started.activityId);
  await waitForReportReady(teacherApi, started.activityId);

  const teacher = await openSessionAs(browser, request, "teacher", `/report/${started.activityId}`);
  await expect(teacher.page.getByText(uiText("report_partial"))).toBeVisible({ timeout: 30_000 });
  await teacher.page.getByRole("tab", { name: uiText("report_individual") }).click();
  await expect(teacher.page.getByRole("button", { name: /王小明/ })).toBeVisible();
  await expect(teacher.page.getByText(uiText("report_engagement")).first()).toBeVisible();
  await closeSessions([teacher]);
});

test("teacher retry shows a corrupted report repaired before the retry (#672)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("repair"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "修復報告",
    statement: "正義是各司其職嗎？",
    prompts: [],
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");
  await finishActivity(teacherApi, started.activityId);
  expect((await waitForReportReady(teacherApi, started.activityId)).status).toBe("ready");

  const teacher = await openSessionAs(browser, request, "teacher", "/home");
  try {
    const { page } = teacher;
    const reportPath = `/api/activities/${started.activityId}/report`;
    await page.route(
      reportPath,
      (route) => route.fulfill({ json: { status: "failed", error: { code: "corrupted_report" } } }),
      { times: 1 },
    );
    await goto(page, `/report/${started.activityId}`);
    await expect(page.getByText(uiText("report_failed_other"))).toBeVisible({ timeout: 30_000 });

    const retry = page.waitForResponse(`${reportPath}/retry`);
    await page.getByRole("button", { name: uiText("report_regenerate") }).click();
    const result = await retry;
    expect(result.status()).toBe(202);
    expect(ReportRetryResultSchema.parse(await result.json())).toEqual({ status: "ready" });
    await expect(page.getByRole("heading", { name: uiText("report_overview") })).toBeVisible({ timeout: 30_000 });
  } finally {
    await closeSessions([teacher]);
  }
});

test("report page names the failure reason and regenerates in place with one click (#672)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const classroom = await createClassroom(teacherApi, uniqueName("retry"));
  const topic = await createTopic(teacherApi, classroom.classroomId, {
    title: "一鍵重試題",
    statement: "FORCE-REPORT-GENERATE-FAILURE",
    prompts: [],
  });
  const started = await startActivity(teacherApi, classroom.classroomId, topic.id, "live");

  const student = await openStudentJoinedSession(
    browser,
    request,
    started,
    `/dialogue?activityId=${started.activityId}`,
  );
  await expect(student.page.getByRole("textbox", { name: uiText("dlg_input_placeholder") })).toBeEnabled({
    timeout: 30_000,
  });
  await sendAndAwaitReply(student.page, "這題我只說一句：正義是守法。");
  await closeSessions([student]);

  await finishActivity(teacherApi, started.activityId);
  await expect
    .poll(() => reportStatus(teacherApi, started.activityId).then((status) => status.status), {
      timeout: 60_000,
      intervals: [1_000, 2_000, 5_000],
    })
    .toBe("failed");

  const teacher = await openSessionAs(browser, request, "teacher", `/report/${started.activityId}`);
  await expect(teacher.page.getByText(uiText("report_failed_other"))).toBeVisible({ timeout: 30_000 });
  await expect(teacher.page.getByText(uiText("report_failed_timeout"))).toBeHidden();

  const studentReport = await openSessionAs(browser, request, "student", `/report/${started.activityId}`);
  await expect(studentReport.page.getByText(uiText("report_failed_student"))).toBeVisible({ timeout: 30_000 });
  await expect(studentReport.page.getByRole("button", { name: uiText("report_regenerate") })).toBeHidden();
  await closeSessions([studentReport]);

  await teacher.page.getByRole("button", { name: uiText("report_regenerate") }).click();
  await expect(teacher.page.getByText(uiText("report_generating"))).toBeVisible({ timeout: 30_000 });
  await expect(teacher.page.getByText(uiText("report_failed_other"))).toBeVisible({ timeout: 60_000 });
  await closeSessions([teacher]);
});

test("a narrow live board shows readable hive counts and searchable modes for 218 students (#914)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const room = await createClassroom(teacherApi, uniqueName("dense"));
  const topic = await createTopic(teacherApi, room.classroomId, {
    title: "班級討論",
    statement: "什麼是公平？",
    prompts: [],
  });
  const { activityId, joinCode, joinUrl } = await startActivity(teacherApi, room.classroomId, topic.id, "live");
  const teacher = await openSessionAs(browser, request, "teacher", `/t/live/${activityId}`);
  const { page } = teacher;
  const asOf = new Date().toISOString();
  const snapshot = ActivityLiveSchema.parse({
    activityId,
    idleTimeoutMinutes: 5,
    joinCode,
    joinUrl,
    asOf,
    status: "active",
    finishedAt: null,
    systemHealth: { kind: "healthy" },
    byokQuota: { kind: "unused" },
    students: Array.from({ length: 218 }, (_, i) => ({
      id: String(i + 1),
      name: `學生${i + 1}`,
      kind: "member",
      status: "concluded",
      rounds: 3,
      lastActiveAt: asOf,
      concludedAt: asOf,
      conclusionProposed: false,
      flags: [{ id: `flag-${i}`, type: "off_topic" }],
      tone: "confused",
      mode: i === 217 ? null : "probing",
    })),
  } satisfies ActivityLive);
  try {
    await page.setViewportSize({ width: 320, height: 720 });
    await page.route(`**/api/activities/${activityId}/live`, (route) => route.fulfill({ json: snapshot }));
    const summary = page.getByRole("region", { name: uiText("live_wall_title") }).getByRole("list");
    await expect(summary).toContainText(`${uiText("live_status_concluded")} 218`, { timeout: 30_000 });
    await expect(summary).toContainText(`${uiText("live_mode_probing")} 217`);
    await expect(summary).toContainText(`${uiText("live_wall_undeclared")} 1`);
    await summary.scrollIntoViewIfNeeded();
    await expect(summary).toBeInViewport({ ratio: 0.95 });
    expect(await summary.evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(
      true,
    );
    const table = page.getByRole("table", { name: uiText("live_roster_title") });
    await expect(table.getByRole("rowheader")).toHaveCount(50);
    await expect(table.getByRole("row", { name: /學生1(?!\d)/ })).toContainText(uiText("live_mode_probing"));
    await page.getByRole("searchbox", { name: uiText("live_search") }).fill("學生218");
    const last = table.getByRole("row", { name: /學生218/ });
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport({ ratio: 0.95 });
    await expect(last).toContainText(uiText("live_status_concluded"));
    await expect(last).toContainText(uiText("violation_type_off_topic"));
    await expect(last).toContainText(uiText("live_wall_undeclared"));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  } finally {
    await closeSessions([teacher]);
  }
});

test("the mode wall follows successive declarations and respects reduced motion (#914)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const room = await createClassroom(teacherApi, uniqueName("modes"));
  const topic = await createTopic(teacherApi, room.classroomId, {
    title: "同理與判斷",
    statement: "可以善意說謊嗎？",
    prompts: [],
  });
  const started = await startActivity(teacherApi, room.classroomId, topic.id, "live");
  const teacher = await openSessionAs(browser, request, "teacher", `/t/live/${started.activityId}`);
  const student = await openStudentJoinedSession(
    browser,
    request,
    started,
    `/dialogue?activityId=${started.activityId}`,
  );
  const page = teacher.page;
  const wall = page.getByRole("region", { name: uiText("live_wall_title") });
  const item = (label: string, n: number) => wall.getByRole("listitem", { name: `${label} ${n}`, exact: true });
  const modeCount = (label: string, n: number) =>
    wall
      .getByRole("listitem", { name: uiText("live_wall_mode_heading"), exact: true })
      .filter({ hasText: `${label} ${n}` });
  const liveUrl = `**/api/activities/${started.activityId}/live`;
  try {
    await expect(item(uiText("live_wall_undeclared"), 1)).toBeVisible({ timeout: 30_000 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    let mode: SocraticMode = "probing";
    await page.route(liveUrl, async (route) => {
      const response = await route.fetch();
      const snapshot = ActivityLiveSchema.parse(await response.json());
      const students = snapshot.students.flatMap((s) => [
        { ...s, mode },
        {
          ...s,
          id: `${s.id}-peer`,
          name: "Peer",
          mode: "thinking",
          status: "concluded",
          concludedAt: snapshot.asOf,
          flags: [{ id: "f1", type: "off_topic" }],
        },
      ]);
      await route.fulfill({ response, json: ActivityLiveSchema.parse({ ...snapshot, students }) });
    });
    await expect(modeCount(uiText("live_mode_probing"), 1)).toBeVisible({ timeout: 30_000 });
    await expect(item(uiText("live_wall_undeclared"), 0)).toBeVisible();
    const peer = wall.locator('[data-wall-pass="mode"][data-flagged="true"]');
    const flag = peer.locator("circle[stroke-dasharray]");
    await expect(peer).toHaveCSS("transition-property", "transform");
    await expect(peer).not.toHaveCSS("transition-delay", "0s");
    await expect(flag).not.toHaveCSS("animation-name", "none");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(peer).toHaveCSS("transition-delay", "0s");
    await expect(peer).toHaveCSS("transition-duration", "0s");
    await expect(peer).toHaveCSS("animation-name", "none");
    await expect(peer.locator("circle")).toHaveCount(3);
    await expect(flag).toBeVisible();
    await expect(flag).toHaveCSS("animation-name", "none");
    mode = "lookup";
    await expect(modeCount(uiText("live_mode_lookup"), 1)).toBeVisible({ timeout: 30_000 });
    await expect(modeCount(uiText("live_mode_probing"), 0)).toBeVisible();
    await expect(item(uiText("live_stat_total"), 2)).toBeVisible();
  } finally {
    await page.unroute(liveUrl);
    await closeSessions([teacher, student]);
  }
});
