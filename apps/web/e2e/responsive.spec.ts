import type { Locator } from "@playwright/test";
import {
  createClassroom,
  createPersonalTopic,
  createTopic,
  deletePersonalTopic,
  finishActivity,
  mintActivityInvite,
  mintClassroomInvite,
  startActivity,
  waitForReportReady,
} from "./utils/api";
import { fauxReplyOf, sendAndAwaitReply } from "./utils/dialogue";
import { BASE_URL } from "./utils/env";
import { expect, test, type Page } from "./utils/fixtures";
import { uiText, uiTextIn } from "./utils/i18n";
import { uniqueName } from "./utils/isolation";
import { goto } from "./utils/navigate";
import {
  closeSession,
  fixtureAccount,
  fixtureClassroomOf,
  openSessionAs,
  openStudentJoinedSession,
} from "./utils/server";

const screens = [
  { width: 375, height: 812 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
] as const;

async function expectLayout(page: Page, ready: Locator) {
  await expect(ready).toBeVisible();
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          await document.fonts.ready;
          const issues: string[] = [];
          if (document.documentElement.scrollWidth > innerWidth) issues.push("document");
          const surfaces = document.querySelectorAll<HTMLElement>(
            "[data-route-content], header, nav, form, h1, h2, h3, [role=dialog], [role=alertdialog], [role=tablist], main button, th, td",
          );
          for (const element of surfaces) {
            if (!element.clientWidth || element.closest("[inert], [aria-hidden=true]")) continue;
            const rect = element.getBoundingClientRect();
            if (
              element.matches("header, nav, form, [role=dialog], [role=alertdialog], [role=tablist]") &&
              (rect.left < -1 || rect.right > innerWidth + 1)
            ) {
              issues.push(`${element.tagName} extends beyond the viewport`);
            }
            if (element.scrollWidth > element.clientWidth + 1) {
              issues.push(
                `${element.tagName} ${element.textContent.slice(0, 32)} needs ${element.scrollWidth}, has ${element.clientWidth}`,
              );
            }
          }
          return issues;
        }),
      page.url(),
    )
    .toEqual([]);
}

async function expectTouchTarget(control: Locator) {
  await expect(control).toBeVisible();
  await expect
    .poll(
      () =>
        control.evaluate((element) => {
          const { width, height } = element.getBoundingClientRect();
          return Math.min(width, height);
        }),
      control.toString(),
    )
    .toBeGreaterThanOrEqual(44);
}

async function expectSeparate(first: Locator, second: Locator) {
  await expect(first).toBeVisible();
  await expect(second).toBeVisible();
  await expect
    .poll(async () => {
      const a = await first.boundingBox();
      const b = await second.boundingBox();
      if (!a || !b) return false;
      return a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
    }, `${first} overlaps ${second}`)
    .toBe(true);
}

async function expectSingleLine(heading: Locator) {
  await expect
    .poll(
      () =>
        heading.evaluate((element) => {
          const range = document.createRange();
          range.selectNodeContents(element);
          return new Set(Array.from(range.getClientRects(), (rect) => Math.round(rect.top))).size;
        }),
      heading.toString(),
    )
    .toBe(1);
}

async function expectComposer(page: Page) {
  const input = page.getByRole("textbox", { name: uiText("dlg_input_placeholder") });
  await expect(input).toBeEnabled();
  await expectLayout(page, input);
  await expect(input).toBeInViewport({ ratio: 1 });
  const send = page.getByRole("button", { name: uiText("common_send") });
  await expect(send).toBeInViewport({ ratio: 1 });
  if (page.viewportSize()?.width === 375) {
    await expectTouchTarget(send);
    await expectTouchTarget(page.getByRole("button", { name: uiText("dlg_voice_mode") }));
  }
}

test.use({ reducedMotion: "reduce" });
test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });

for (const viewport of screens) {
  test.describe(`responsive layout at ${viewport.width}×${viewport.height} (#964)`, () => {
    test.use({ viewport, hasTouch: viewport.width !== 1440 });

    test("landing, login, registration and joining a classroom", async ({ page, request }) => {
      await goto(page, "/");
      await expectLayout(page, page.getByLabel(uiText("landing_code_label")).first());
      const skip = page.getByRole("button", { name: uiText("comic_skip") });
      if (viewport.width === 375) await expectTouchTarget(skip);
      await skip.click();
      await expectLayout(page, page.getByRole("heading", { name: uiText("story_end_title") }));
      await goto(page, "/login");
      const password = page.getByLabel(uiText("login_password"), { exact: true });
      await expectLayout(page, password);
      const sound = page.getByRole("button", { name: uiText("sound_on") });
      await expectSeparate(sound, password);
      await page.getByRole("button", { name: uiText("login_switch_to_register") }).click();
      await expectLayout(page, page.getByLabel(uiText("register_name")));
      const room = fixtureClassroomOf(await fixtureAccount(request, "teacher"));
      await goto(page, `/join/${room.code}`);
      await expectLayout(page, page.getByText(uiText("join_choose")));
    });

    test.describe("Spanish labels", () => {
      test.use({ locale: "es-ES" });
      test("account recovery and legal documents", async ({ page }) => {
        for (const [path, title] of [
          ["/forgot-password", "forgot_title"],
          ["/reset-password", "reset_title"],
          ["/verify-email", "verify_title"],
          ["/terms", "legal_terms_link"],
          ["/privacy", "legal_privacy_link"],
          ["/data-deletion", "datadeletion_title"],
        ] as const) {
          await goto(page, path);
          await expectLayout(page, page.getByRole("heading", { name: uiTextIn("es", title), level: 1 }));
        }
      });
    });

    test("guest dialogue keeps the companion clear of the message and composer", async ({ page }) => {
      await goto(page, "/try");
      const intro = page.getByText(uiText("guest_trial_statement"));
      await expectLayout(page, intro);
      const show = page.getByRole("button", { name: uiText("companion_show") });
      const hide = page.getByRole("button", { name: uiText("companion_hide") });
      await expect(show.or(hide)).toBeVisible();
      if (await show.isVisible()) await show.click();
      await expectSeparate(hide, intro);
      await expectSeparate(page.getByRole("img", { name: uiText("dlg_socrates") }), intro);
      await expectComposer(page);
      await hide.click();
      await expectSeparate(show, intro);
    });

    test("student classrooms, personal reports and solo dialogue", async ({ browser, request }) => {
      const student = await openSessionAs(browser, request, "student", "/home");
      const { page } = student;
      await expect(page).toHaveURL(/\/classrooms\?view=enrolled/);
      await expectLayout(page, page.getByRole("heading", { name: uiText("classrooms_enrolled") }));
      await goto(page, "/reports");
      await expectLayout(page, page.getByRole("heading", { name: uiText("room_my_reports"), level: 1 }));
      await goto(page, "/classrooms?view=enrolled");
      await expectLayout(page, page.getByLabel(uiText("join_code_label")));
      await goto(page, "/chat");
      const prompt = page.getByLabel(uiText("chat_start_placeholder"));
      await expectLayout(page, prompt);
      if (viewport.width < 1024) {
        const bar = page.getByRole("navigation", { name: uiText("nav_main") });
        await expect(bar).toBeInViewport({ ratio: 1 });
        const box = await bar.boundingBox();
        expect(viewport.width === 375 ? (box?.y ?? 0) + (box?.height ?? 0) : box?.y).toBe(
          viewport.width === 375 ? viewport.height : 0,
        );
        const menu = page.getByRole("button", { name: new RegExp(`^${uiText("nav_more")}`) });
        await expectTouchTarget(menu);
        await menu.click();
        const drawer = page.getByRole("dialog");
        await expectLayout(page, drawer);
        await expect(drawer).toBeInViewport({ ratio: 1 });
        await page.keyboard.press("Escape");
        await expect(drawer).toBeHidden();
        const roleGroup = page.getByRole("group", { name: uiText("rail_role_label") });
        await expectTouchTarget(roleGroup.getByRole("button", { name: uiText("rail_role_student") }));
      }
      const question = uniqueName("公平與正義");
      await prompt.fill(question);
      await page.getByRole("button", { name: uiText("common_send") }).click();
      await expect(page.getByText(fauxReplyOf(question))).toBeVisible({ timeout: 30_000 });
      await expectComposer(page);
      if (viewport.width === 375) {
        await expect(page.getByRole("navigation", { name: uiText("nav_main") })).toBeHidden();
        await expectTouchTarget(page.getByRole("link", { name: uiText("common_back"), exact: true }));
      }
      await page.getByRole("button", { name: uiText("btw_panel") }).click();
      const panel = page.getByRole("complementary", { name: uiText("btw_panel") });
      await expectLayout(page, panel);
      await expect(panel).toBeInViewport({ ratio: 1 });
      await panel.getByRole("button", { name: uiText("btw_close") }).click();
      await page.getByRole("button", { name: uiText("term_panel"), exact: true }).click();
      const terms = page.getByRole("complementary", { name: uiText("term_panel") });
      await expectLayout(page, terms);
      await expect(terms).toBeInViewport({ ratio: 1 });
      await terms.getByRole("button", { name: uiText("panel_collapse") }).click();
      await expectComposer(page);
      await closeSession(student);
    });

    test("classroom header, channels, calendar and forms", async ({ browser, request }) => {
      const teacher = await openSessionAs(browser, request, "teacher", "/classrooms?view=teaching");
      const { page } = teacher;
      const room = fixtureClassroomOf(teacher.account);
      const title = page.getByRole("heading", { name: uiText("classrooms_manage"), level: 1 });
      const firstRoom = page
        .getByRole("link")
        .filter({ has: page.getByRole("heading", { level: 3 }) })
        .first();
      await expectLayout(page, firstRoom);
      expect(await title.evaluate((el) => el.getBoundingClientRect().left)).toBe(
        await firstRoom.evaluate((el) => el.getBoundingClientRect().left),
      );
      await page.getByRole("button", { name: uiText("nav_setup") }).click();
      const dialog = page.getByRole("dialog");
      await expectLayout(page, dialog);
      await expect(dialog).toBeInViewport({ ratio: 1 });
      await dialog.getByRole("button", { name: uiText("common_cancel") }).click();
      await goto(page, `/classrooms/${room.id}`);
      await expectLayout(page, page.getByRole("heading", { name: uiText("classroom_new_topic") }));
      await expectSingleLine(page.getByRole("heading", { name: room.name, level: 1 }));
      const channels = page.getByRole("navigation", { name: uiText("room_tabs") });
      for (const [tab, content] of [
        ["room_tab_topics", "setup_topic_title"],
        ["room_tab_members", "room_members_teacher"],
        ["room_tab_announcements", "room_announce_publish"],
        ["room_tab_board", "room_board_post"],
        ["room_tab_calendar", "calendar_add"],
      ] as const) {
        const link = channels.getByRole("link", { name: uiText(tab) });
        if (viewport.width === 375) await expectTouchTarget(link);
        await link.click();
        await expectLayout(page, page.getByText(uiText(content), { exact: true }).first());
      }
      await page.getByRole("button", { name: uiText("calendar_add") }).click();
      await expectLayout(page, dialog.getByLabel(uiText("calendar_event_title")));
      await expect(dialog).toBeInViewport({ ratio: 1 });
      await closeSession(teacher);
    });

    test("settings sections and background tasks", async ({ browser, request }) => {
      const teacher = await openSessionAs(browser, request, "teacher", "/settings");
      const { page } = teacher;
      await expectLayout(page, page.getByText(uiText("settings_lang"), { exact: true }));
      if (viewport.width === 375) {
        const account = page.getByRole("button", { name: uiText("settings_nav_account"), exact: true });
        await account.evaluate((item) => item.scrollIntoView({ block: "start" }));
        await expectSeparate(page.getByRole("navigation", { name: uiText("nav_main") }), account);
        await expectTouchTarget(page.getByRole("switch", { name: uiText("settings_sound_toggle") }));
      }
      for (const [key, title] of [
        ["settings_nav_account", "settings_nav_account"],
        ["settings_nav_dialogue", "settings_nav_dialogue"],
        ["settings_nav_keys", "settings_keys_title"],
        ["settings_nav_routing", "settings_routing_title"],
      ] as const) {
        const item = page.getByRole("button", { name: uiText(key), exact: true });
        if (viewport.width === 375) await expectTouchTarget(item);
        await item.click();
        await expect(item).toHaveAttribute("aria-current", "page");
        await expectLayout(page, page.getByRole("heading", { name: uiText(title), level: 2 }));
      }
      await goto(page, "/background-tasks");
      await expectLayout(page, page.getByRole("region", { name: uiText("bg_tasks_title") }));
      await closeSession(teacher);
    });

    test("teacher topic library grid and editor dialog", async ({ browser, request, teacherApi }) => {
      const title = uniqueName("library-responsive");
      const topic = await createPersonalTopic(teacherApi, {
        title,
        statement: "跨班題目庫在各種寬度下都要能完整換行而不溢出",
      });
      const teacher = await openSessionAs(browser, request, "teacher", "/topics");
      const { page } = teacher;
      try {
        await expectLayout(page, page.getByText(title).first());
        const create = page.getByRole("button", { name: uiText("topic_library_new") });
        if (viewport.width === 375) await expectTouchTarget(create);
        await page.getByRole("button", { name: uiText("topic_edit_label", { title }) }).click();
        const dialog = page.getByRole("dialog");
        await expectLayout(page, dialog.getByLabel(uiText("topic_edit_title_label")));
        await expect(dialog).toBeInViewport({ ratio: 1 });
        await dialog.getByRole("button", { name: uiText("common_cancel") }).click();
      } finally {
        await closeSession(teacher);
        await deletePersonalTopic(teacherApi, topic.id);
      }
    });

    test("admin navigation, provider rows and usage chart", async ({ browser, request }) => {
      const admin = await openSessionAs(browser, request, "admin", "/admin");
      const { page } = admin;
      await expectLayout(page, page.getByText(uiText("admin_stat_users"), { exact: true }));
      const roleGroup = page.getByRole("group", { name: uiText("rail_role_label") });
      await expect(roleGroup.getByRole("button", { name: uiText("rail_role_admin") })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      for (const [tab, content] of [
        ["admin_tab_users", "admin_create_title"],
        ["admin_tab_topics", "admin_topic_create"],
        ["admin_tab_providers", "admin_providers_chain_title"],
        ["admin_tab_audit", "admin_audit_apply"],
        ["admin_tab_notify", "notify_title"],
        ["admin_tab_usage", "usage_panel_title"],
      ] as const) {
        const link = page.getByRole("link", { name: uiText(tab), exact: true });
        if (
          viewport.width < 1024 &&
          ["admin_tab_providers", "admin_tab_audit", "admin_tab_usage", "admin_tab_notify"].includes(tab)
        )
          await page.getByRole("button", { name: new RegExp(`^${uiText("nav_more")}`) }).click();
        await link.click();
        await expectLayout(
          page,
          content === "notify_title"
            ? page.getByRole("heading", { name: uiText(content), exact: true })
            : page.getByText(uiText(content), { exact: true }).first(),
        );
      }
      const bars = page.getByRole("group", { name: uiText("usage_chart_label") }).getByRole("button");
      if (viewport.width === 375) await expectTouchTarget(bars.first());
      await bars.last().click();
      await expectLayout(page, page.getByRole("heading", { name: uiText("usage_detail_title") }));
      await closeSession(admin);
    });
  });
}

test("long classroom titles wrap inside every breakpoint without horizontal overflow (#964)", async ({
  browser,
  request,
  teacherApi,
}) => {
  const name = uniqueName("跨領域思辨與社會科學專題探究課程很長很長的教室名稱");
  const room = await createClassroom(teacherApi, name);
  const teacher = await openSessionAs(browser, request, "teacher", `/classrooms/${room.classroomId}`);
  for (const viewport of screens) {
    await teacher.page.setViewportSize(viewport);
    const heading = teacher.page.getByRole("heading", { name, exact: true, level: 1 });
    await expectLayout(teacher.page, heading);
    await expect
      .poll(() =>
        heading.evaluate((element) => {
          const rect = element.getBoundingClientRect();
          return {
            withinViewport: rect.left >= -1 && rect.right <= innerWidth + 1,
            noOverflow: element.scrollWidth <= element.clientWidth + 1,
          };
        }),
      )
      .toEqual({ withinViewport: true, noOverflow: true });
  }
  await closeSession(teacher);
});

test("student dialogue, live roster and completed reports reflow at every breakpoint (#964)", async ({
  browser,
  request,
  teacherApi,
  page,
}) => {
  const room = await createClassroom(teacherApi, uniqueName("RWD"));
  const topic = await createTopic(teacherApi, room.classroomId, {
    title: "公平與正義",
    statement: `正義應如何分配？${"Socrates".repeat(15)}`,
  });
  const activity = await startActivity(teacherApi, room.classroomId, topic.id, "live");
  const invite = await mintClassroomInvite(teacherApi, room.classroomId, "classroom");
  const guest = await mintActivityInvite(teacherApi, activity.activityId);
  for (const [url, ready] of [
    [invite.url, page.getByText(uiText("room_invite_requires_account"))],
    [guest.url, page.getByLabel(uiText("join_name_label"))],
  ] as const) {
    await goto(page, new URL(url, BASE_URL).pathname);
    for (const viewport of screens) {
      await page.setViewportSize(viewport);
      await expectLayout(page, ready);
    }
  }
  const student = await openStudentJoinedSession(
    browser,
    request,
    activity,
    `/dialogue?activityId=${activity.activityId}`,
  );
  await sendAndAwaitReply(student.page, "我認為應該考慮每個人的需要。");
  const teacher = await openSessionAs(browser, request, "teacher", `/t/live/${activity.activityId}`);
  for (const viewport of screens) {
    await student.page.setViewportSize(viewport);
    await expectComposer(student.page);
    await teacher.page.setViewportSize(viewport);
    await expectLayout(teacher.page, teacher.page.getByRole("row", { name: new RegExp(student.account.name) }));
  }
  await finishActivity(teacherApi, activity.activityId);
  await waitForReportReady(teacherApi, activity.activityId);
  await goto(student.page, `/report/${activity.activityId}`);
  for (const viewport of screens) {
    await student.page.setViewportSize(viewport);
    await expectLayout(student.page, student.page.getByRole("heading", { name: uiText("report_positions") }));
  }
  await closeSession(student);
  await goto(teacher.page, `/report/${activity.activityId}`);
  for (const viewport of screens) {
    await teacher.page.setViewportSize(viewport);
    await expectLayout(teacher.page, teacher.page.getByRole("heading", { name: uiText("stance_title") }));
  }
  await teacher.page.getByRole("tab", { name: uiText("report_individual") }).click();
  for (const viewport of screens) {
    await teacher.page.setViewportSize(viewport);
    await expectLayout(teacher.page, teacher.page.getByRole("button", { name: new RegExp(student.account.name) }));
  }
  await closeSession(teacher);
});

async function classicRailIssues(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    await document.fonts.ready;
    const issues: string[] = [];
    const nav = document.querySelector<HTMLElement>("aside nav");
    const top = document.querySelector<HTMLElement>("[data-rail-top]");
    const scroll = document.querySelector<HTMLElement>("[data-rail-scroll]");
    const bottom = document.querySelector<HTMLElement>("[data-rail-bottom]");
    if (!nav || !top || !scroll || !bottom) return ["rail regions are missing"];
    if (document.documentElement.scrollWidth > innerWidth + 1) issues.push("document horizontal overflow");
    if (nav.scrollWidth > nav.clientWidth + 1) issues.push(`rail nav overflows: ${nav.scrollWidth}>${nav.clientWidth}`);
    if (scroll.scrollWidth > scroll.clientWidth + 1) {
      issues.push(`rail menu scrolls sideways: ${scroll.scrollWidth}>${scroll.clientWidth}`);
    }
    const topRect = top.getBoundingClientRect();
    const scrollRect = scroll.getBoundingClientRect();
    const bottomRect = bottom.getBoundingClientRect();
    if (topRect.bottom > scrollRect.top + 1) issues.push("brand block overlaps the rail menu");
    if (scrollRect.bottom > bottomRect.top + 1) issues.push("account block overlaps the rail menu");
    const scrollbar = scroll.offsetWidth - scroll.clientWidth;
    const contentRight = scrollRect.right - scrollbar;
    for (const node of scroll.querySelectorAll<HTMLElement>("a, button")) {
      const style = getComputedStyle(node);
      if (style.display === "none" || style.visibility === "hidden") continue;
      const label = (node.textContent ?? "").trim().slice(0, 24);
      if (node.scrollWidth > node.clientWidth + 1) issues.push(`rail item clips: ${label}`);
      const rect = node.getBoundingClientRect();
      if (rect.left < scrollRect.left - 1 || rect.right > contentRight + 1) {
        issues.push(`rail item crosses the scrollbar gutter: ${label}`);
      }
    }
    for (const labelNode of scroll.querySelectorAll<HTMLElement>("span")) {
      const label = (labelNode.textContent ?? "").trim();
      if (!label || labelNode.classList.contains("sr-only")) continue;
      if (labelNode.scrollWidth > labelNode.clientWidth + 1) issues.push(`rail label clips: ${label.slice(0, 24)}`);
    }
    return issues;
  });
}

async function classicDialogueIssues(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    await document.fonts.ready;
    const issues: string[] = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) issues.push("document horizontal overflow");
    const main = document.querySelector<HTMLElement>("main");
    if (main) {
      if (main.scrollWidth > main.clientWidth + 1) issues.push("main horizontal overflow");
      if (main.scrollHeight > main.clientHeight + 1) issues.push("main shows an unintended outer scrollbar");
    }
    const stream = document.querySelector<HTMLElement>(".stream-scroll");
    if (stream && stream.scrollWidth > stream.clientWidth + 1) issues.push("dialogue stream horizontal overflow");
    const header = document.querySelector<HTMLElement>("main header");
    if (header) {
      const rect = header.getBoundingClientRect();
      if (rect.left < -1 || rect.right > innerWidth + 1) issues.push("dialogue header extends beyond the viewport");
    }
    const footer = document.querySelector<HTMLElement>("main section footer");
    if (footer) {
      const rect = footer.getBoundingClientRect();
      if (rect.left < -1 || rect.right > innerWidth + 1 || rect.bottom > innerHeight + 1) {
        issues.push("dialogue footer extends beyond the viewport");
      }
    }
    return issues;
  });
}

test.describe("classic Windows scrollbar width (#1033)", () => {
  test("admin rail keeps brand and account fixed while its menu scrolls unclipped", async ({ browser, request }) => {
    test.skip(test.info().project.name !== "chromium", "classic scrollbar emulation is Chromium-only");
    const admin = await openSessionAs(browser, request, "admin", "/admin");
    await admin.page.setViewportSize({ width: 1280, height: 600 });
    const stats = admin.page.getByText(uiText("admin_stat_users"), { exact: true });
    await expect(stats).toBeVisible();
    const scrollbarAndOverflow = await admin.page.evaluate(() => {
      const scroll = document.querySelector<HTMLElement>("[data-rail-scroll]");
      return scroll
        ? {
            scrollbar: scroll.offsetWidth - scroll.clientWidth,
            scrollable: scroll.scrollHeight > scroll.clientHeight,
          }
        : null;
    });
    expect(scrollbarAndOverflow).toEqual({ scrollbar: expect.any(Number), scrollable: true });
    expect(scrollbarAndOverflow?.scrollbar ?? 0).toBeGreaterThan(0);
    await expectLayout(admin.page, stats);
    await expect.poll(() => classicRailIssues(admin.page), admin.page.url()).toEqual([]);
    const widthAt600 = await admin.page.evaluate(
      () => document.querySelector<HTMLElement>("aside nav")?.offsetWidth ?? 0,
    );
    await admin.page.setViewportSize({ width: 1280, height: 900 });
    await expect.poll(() => classicRailIssues(admin.page), admin.page.url()).toEqual([]);
    const widthAt900 = await admin.page.evaluate(
      () => document.querySelector<HTMLElement>("aside nav")?.offsetWidth ?? 0,
    );
    expect(widthAt900).toBe(widthAt600);
    await closeSession(admin);
  });

  test("student dialogue keeps rail labels, message scroll and composer intact across widths", async ({
    browser,
    request,
    teacherApi,
  }) => {
    test.skip(test.info().project.name !== "chromium", "classic scrollbar emulation is Chromium-only");
    const room = await createClassroom(teacherApi, uniqueName("ClassicScroll"));
    const topic = await createTopic(teacherApi, room.classroomId, {
      title: "公平與正義",
      statement: "正義應如何分配？",
    });
    const activity = await startActivity(teacherApi, room.classroomId, topic.id, "live");
    await mintActivityInvite(teacherApi, activity.activityId);
    const student = await openStudentJoinedSession(
      browser,
      request,
      activity,
      `/dialogue?activityId=${activity.activityId}`,
    );
    const page = student.page;
    const message = "我認為應該考慮每個人的需要，這是一段很長的中文回覆用來讓訊息區出現捲軸並測試版面穩定性。";
    await sendAndAwaitReply(page, message.repeat(6));
    for (const viewport of [
      { width: 1024, height: 600 },
      { width: 1280, height: 657 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(viewport);
      await expectComposer(page);
      await expect.poll(() => classicRailIssues(page), page.url()).toEqual([]);
      await expect.poll(() => classicDialogueIssues(page), page.url()).toEqual([]);
    }
    await page.setViewportSize({ width: 1024, height: 600 });
    const streamScrollbar = await page.evaluate(() => {
      const stream = document.querySelector<HTMLElement>(".stream-scroll");
      return stream ? stream.offsetWidth - stream.clientWidth : 0;
    });
    expect(streamScrollbar).toBeGreaterThan(0);
    for (const viewport of [
      { width: 768, height: 1024 },
      { width: 375, height: 812 },
    ]) {
      await page.setViewportSize(viewport);
      await expectComposer(page);
      await expect.poll(() => classicDialogueIssues(page), page.url()).toEqual([]);
    }
    await closeSession(student);
  });
});
