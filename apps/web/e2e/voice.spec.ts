import { expect, test } from "@playwright/test";
import { fauxReplyOf } from "./utils/dialogue";
import { uiText } from "./utils/i18n";
import { uniqueName } from "./utils/isolation";
import { goto } from "./utils/navigate";
import { closeSession, openSessionAs, openSessionAsEmail } from "./utils/server";

declare global {
  interface Window {
    __micAudioConstraints?: unknown[];
  }
}

function spyMicAudioConstraints(): void {
  const media = navigator.mediaDevices;
  if (!media) return;
  const requested: unknown[] = [];
  window.__micAudioConstraints = requested;
  const original = media.getUserMedia.bind(media);
  media.getUserMedia = (constraints?: MediaStreamConstraints) => {
    requested.push(constraints?.audio);
    return original(constraints);
  };
}

function stubInstantAudioContext(): void {
  class FakeSourceNode {
    buffer: unknown = null;
    connect(): void {}
    disconnect(): void {}
    onended: (() => void) | null = null;
    start(): void {
      queueMicrotask(() => this.onended?.());
    }
    stop(): void {}
  }
  class FakeAnalyser {
    fftSize = 256;
    frequencyBinCount = 128;
    connect(): void {}
    disconnect(): void {}
    getByteTimeDomainData(data: Uint8Array): void {
      data.fill(160);
    }
  }
  class FakeGain {
    gain = { value: 1 };
    connect(): void {}
    disconnect(): void {}
  }
  class FakeAudioContext {
    state = "running";
    destination = {};
    resume = async (): Promise<void> => {};
    decodeAudioData = async (): Promise<unknown> => ({ duration: 1 });
    createBufferSource(): FakeSourceNode {
      return new FakeSourceNode();
    }
    createAnalyser(): FakeAnalyser {
      return new FakeAnalyser();
    }
    createGain(): FakeGain {
      return new FakeGain();
    }
  }
  Reflect.set(window, "AudioContext", FakeAudioContext);
}

test("the settings voice style drives the TTS request voice (#484)", async ({ browser, request }) => {
  const student = await openSessionAs(browser, request, "student", "/settings?section=dialogue", {
    preferences: { voiceStyle: "elder" },
  });
  const styleTabs = student.page.getByRole("tablist", { name: uiText("settings_voice_style") });
  await expect(styleTabs.getByRole("tab", { name: uiText("settings_voice_elder") })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  const synced = student.page.waitForResponse(
    (res) => res.url().includes("/api/me/preferences") && res.request().method() === "PATCH",
  );
  await styleTabs.getByRole("tab", { name: uiText("settings_voice_natural") }).click();
  await expect(styleTabs.getByRole("tab", { name: uiText("settings_voice_natural") })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  expect((await synced).status()).toBe(200);
  await student.page.reload();
  await expect(styleTabs.getByRole("tab", { name: uiText("settings_voice_natural") })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await goto(student.page, "/chat");
  const ttsBodies: unknown[] = [];
  await student.page.route("**/api/tts", async (route) => {
    ttsBodies.push(JSON.parse(route.request().postData() ?? "{}"));
    await route.continue();
  });
  const question = `朗讀聲線要跟著設定走嗎？${uniqueName("tts")}`;
  await student.page.getByLabel(uiText("chat_start_placeholder")).fill(question);
  await student.page.getByRole("button", { name: uiText("common_send") }).click();
  await expect(student.page.getByText(fauxReplyOf(question))).toBeVisible({ timeout: 30_000 });
  await expect.poll(() => ttsBodies.length, { timeout: 30_000 }).toBeGreaterThan(0);
  expect(ttsBodies.at(-1)).toMatchObject({ voiceStyle: "natural" });
  await closeSession(student);
});

test("a streamed reply is read aloud sentence by sentence through /api/tts, and muted stays silent (#485)", async ({
  browser,
  request,
}) => {
  const student = await openSessionAs(browser, request, "student", "/chat", {
    preferences: { companionMuted: false },
    initScript: stubInstantAudioContext,
  });
  const ttsBodies: Array<{ text?: string; lang?: string }> = [];
  await student.page.route("**/api/tts", async (route) => {
    ttsBodies.push(JSON.parse(route.request().postData() ?? "{}"));
    await route.continue();
  });
  const question = `朗讀要逐句合成嗎${uniqueName("tts")}`;
  await student.page.getByLabel(uiText("chat_start_placeholder")).fill(question);
  await student.page.getByRole("button", { name: uiText("common_send") }).click();
  await expect(student.page.getByText(fauxReplyOf(question))).toBeVisible({ timeout: 30_000 });
  const reply = fauxReplyOf(question);
  const sentences = reply.split(/(?<=[。？])/).filter((part) => part.trim().length > 0);
  expect(sentences.length).toBeGreaterThan(1);
  await expect.poll(() => ttsBodies.map((body) => body.text ?? ""), { timeout: 30_000 }).toEqual(sentences);
  expect(reply.startsWith(ttsBodies[0]?.text ?? "")).toBe(true);
  expect((ttsBodies[0]?.text ?? "").length).toBeLessThan(reply.length);
  for (const body of ttsBodies) {
    expect((body.text ?? "").trim().length).toBeGreaterThan(0);
    expect((body.text ?? "").length).toBeLessThanOrEqual(4000);
    expect(body.lang).toBe("zh");
  }
  await closeSession(student);

  const muted = await openSessionAsEmail(browser, request, "student-b@socrates.tw", "/chat", {
    preferences: { companionMuted: true },
  });
  const mutedTtsBodies: unknown[] = [];
  await muted.page.route("**/api/tts", async (route) => {
    mutedTtsBodies.push(route.request().postData());
    await route.continue();
  });
  const mutedQuestion = `靜音時不送合成${uniqueName("tts")}`;
  await muted.page.getByLabel(uiText("chat_start_placeholder")).fill(mutedQuestion);
  await muted.page.getByRole("button", { name: uiText("common_send") }).click();
  await expect(muted.page.getByText(fauxReplyOf(mutedQuestion))).toBeVisible({ timeout: 30_000 });
  await expect(muted.page.getByRole("button", { name: uiText("dlg_tap_to_interrupt") })).toBeHidden({
    timeout: 30_000,
  });
  expect(mutedTtsBodies).toHaveLength(0);
  await closeSession(muted);
});

test("the settings voice preview button plays a sample with the selected voice (#444)", async ({
  browser,
  request,
}) => {
  const teacher = await openSessionAs(browser, request, "teacher", "/settings?section=dialogue", {
    preferences: { voiceStyle: "natural" },
  });
  const styleTabs = teacher.page.getByRole("tablist", { name: uiText("settings_voice_style") });
  await expect(styleTabs.getByRole("tab", { name: uiText("settings_voice_natural") })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  const preview = teacher.page.getByRole("button", { name: uiText("settings_voice_preview") });
  await expect(preview).toBeVisible();
  const ttsBodies: unknown[] = [];
  await teacher.page.route("**/api/tts", async (route) => {
    ttsBodies.push(JSON.parse(route.request().postData() ?? "{}"));
    await route.continue();
  });
  await preview.click();
  await expect.poll(() => ttsBodies.length, { timeout: 30_000 }).toBeGreaterThan(0);
  expect(ttsBodies[0]).toMatchObject({
    text: uiText("settings_voice_preview_line"),
    voiceStyle: "natural",
  });
  await closeSession(teacher);
});

async function holdToTalk(page: import("@playwright/test").Page): Promise<void> {
  const hold = page.getByRole("button", { name: uiText("dlg_hold_to_talk") });
  await expect(hold).toBeVisible({ timeout: 15_000 });
  const listeningHint = page.getByRole("paragraph").filter({ hasText: uiText("dlg_listening") });
  await hold.hover();
  await page.mouse.down();
  await expect(listeningHint).toBeVisible({ timeout: 20_000 });
  await page.mouse.up();
  await expect(listeningHint).toBeHidden({ timeout: 20_000 });
}

async function holdToTalkForKeyboardHold(page: import("@playwright/test").Page): Promise<void> {
  const hold = page.getByRole("button", { name: uiText("dlg_hold_to_talk") });
  await expect(hold).toBeVisible({ timeout: 15_000 });
  await hold.focus();
  await page.keyboard.press("Space", { delay: 2_000 });
  const listeningHint = page.getByRole("paragraph").filter({ hasText: uiText("dlg_listening") });
  await expect(listeningHint).toBeHidden({ timeout: 20_000 });
}

test("composer offers voice mode and returns to text (#462)", async ({ browser, request }) => {
  const student = await openSessionAs(browser, request, "student", "/chat");
  const voiceModeButton = student.page.getByRole("button", { name: uiText("dlg_voice_mode") });
  await expect(voiceModeButton).toBeVisible();
  await voiceModeButton.click();
  const holdToTalkButton = student.page.getByRole("button", { name: uiText("dlg_hold_to_talk") });
  await expect(holdToTalkButton).toBeVisible({ timeout: 15_000 });
  await expect(student.page.getByRole("button", { name: uiText("dlg_text_mode") })).toBeVisible();
  await student.page.getByRole("button", { name: uiText("dlg_text_mode") }).click();
  await expect(student.page.getByRole("textbox", { name: uiText("chat_start_placeholder") })).toBeVisible();
  await closeSession(student);
});

test("voice transcript lands in the composer for review before sending (#440)", async ({
  browser,
  browserName,
  request,
}) => {
  test.skip(browserName === "webkit", "Headless Linux WebKit lacks fake mic capture");
  const student = await openSessionAs(browser, request, "student", "/home");
  const { page } = student;
  await goto(page, "/chat");
  await page.route("**/api/stt", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ text: "What is justce" }) }),
  );
  await page.route(/assets\/vad-/, (route) => route.abort());

  await page.getByRole("button", { name: uiText("dlg_voice_mode") }).click();
  await holdToTalkForKeyboardHold(page);

  const composer = page.getByRole("textbox", { name: uiText("chat_start_placeholder") });
  await expect(composer).toBeVisible({ timeout: 20_000 });
  await expect(composer).toHaveValue(/What is justce/);
  await expect(composer).toBeFocused();

  await composer.fill("What is justice?");
  await page.getByRole("button", { name: uiText("common_send") }).click();
  await expect(page.getByText(fauxReplyOf("What is justice?"))).toBeVisible({ timeout: 30_000 });

  await page.getByRole("button", { name: uiText("dlg_voice_mode") }).click();
  await holdToTalkForKeyboardHold(page);

  const dialogueComposer = page.getByRole("textbox", { name: uiText("dlg_input_placeholder") });
  await expect(dialogueComposer).toBeVisible({ timeout: 20_000 });
  await expect(dialogueComposer).toHaveValue(/What is justce/);
  await expect(dialogueComposer).toBeFocused();

  await dialogueComposer.fill("What is justice? Socrates taught by asking");
  await dialogueComposer.press("Enter");
  await expect(page.getByText(fauxReplyOf("What is justice? Socrates taught by asking"))).toBeVisible({
    timeout: 30_000,
  });
  await closeSession(student);
});

test("dialogue voice mode captures the fake mic and releases it (#761, #462)", async ({
  browser,
  browserName,
  request,
}) => {
  test.skip(browserName === "webkit", "Headless Linux WebKit lacks fake mic capture");
  const student = await openSessionAs(browser, request, "student", "/chat");
  await student.page.getByRole("button", { name: uiText("dlg_voice_mode") }).click();
  await holdToTalk(student.page);
  await closeSession(student);
});

test("voice capture opens the mic with pinned audio constraints (#428)", async ({ browser, browserName, request }) => {
  test.skip(browserName === "webkit", "Headless Linux WebKit lacks fake mic capture");
  const student = await openSessionAs(browser, request, "student", "/chat", { initScript: spyMicAudioConstraints });
  await student.page.getByRole("button", { name: uiText("dlg_voice_mode") }).click();
  await holdToTalk(student.page);
  await expect.poll(() => student.page.evaluate(() => (window.__micAudioConstraints ?? []).length)).toBeGreaterThan(0);
  const requested = await student.page.evaluate(() => window.__micAudioConstraints ?? []);
  for (const audio of requested) {
    expect(audio).toEqual({ echoCancellation: true, noiseSuppression: true, autoGainControl: true });
  }
  await closeSession(student);
});

test("voice capture after a streamed reply reaches the listening state (#642, #488)", async ({
  browser,
  browserName,
  request,
}) => {
  test.skip(browserName === "webkit", "Headless Linux WebKit lacks fake mic capture");
  const student = await openSessionAs(browser, request, "student", "/chat");
  await student.page.getByLabel(uiText("chat_start_placeholder")).fill("朗讀中按住說話要能打斷。");
  await student.page.getByRole("button", { name: uiText("common_send") }).click();
  await expect(student.page.getByText(/提到/)).toBeVisible({ timeout: 30_000 });
  const voiceModeButton = student.page.getByRole("button", { name: uiText("dlg_voice_mode") });
  await expect(voiceModeButton).toBeVisible();
  await voiceModeButton.click();
  await holdToTalk(student.page);
  await closeSession(student);
});
