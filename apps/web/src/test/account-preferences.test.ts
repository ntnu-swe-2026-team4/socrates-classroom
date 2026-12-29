import { ButtonColorSchema, type PreferencesPatch } from "@socrates/contract";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const calls = vi.hoisted(() => ({
  update: vi.fn(async (_patch: PreferencesPatch) => ({})),
}));

vi.mock("@/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/client")>()),
  client: { me: { preferences: { update: calls.update } } },
}));

async function load() {
  vi.resetModules();
  const preferences = await import("@/lib/preferences");
  const account = await import("@/lib/accountPreferences");
  const theme = await import("@/theme");
  const companion = await import("@/lib/companion");
  const tour = await import("@/lib/tour");
  const changelog = await import("@/lib/changelog");
  const local = await import("@/api/local");
  return { ...preferences, ...account, ...theme, ...companion, ...tour, ...changelog, ...local };
}

async function settleWrites() {
  await vi.advanceTimersByTimeAsync(600);
}

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  calls.update.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
});

test("#678: a guest's settings stay in this browser and never reach an account", async () => {
  const m = await load();
  m.setTheme("dark");
  m.companion.setVolume(0.3);
  await settleWrites();
  expect(localStorage.getItem("theme")).toBe("dark");
  expect(calls.update).not.toHaveBeenCalled();
});

test("the button color follows the account and can be changed from this browser", async () => {
  const m = await load();
  const root = document.documentElement.style;
  expect(root.getPropertyValue("--color-ht-accent")).toBe("");
  expect(m.buttonColorSnapshot()).toBe("#c4ae7d");
  expect(m.adoptAccountPreferences("u1", { buttonColor: ButtonColorSchema.parse("#1f2a44") })).toBe(true);
  expect(root.getPropertyValue("--color-ht-accent")).toBe("#1f2a44");
  expect(root.getPropertyValue("--color-ht-on-accent")).toBe("#ffffff");
  expect(localStorage.getItem("button-color")).toBe("#1f2a44");
  await settleWrites();
  expect(calls.update).not.toHaveBeenCalled();
  m.setButtonColor(ButtonColorSchema.parse("#e6e6e3"));
  await settleWrites();
  expect(root.getPropertyValue("--color-ht-on-accent")).toBe("#111111");
  expect(calls.update).toHaveBeenCalledWith({ buttonColor: "#e6e6e3" });
  m.resetButtonColor();
  expect(root.getPropertyValue("--color-ht-accent")).toBe("");
});

test("#678: signing in applies the account's settings to this browser without writing them back", async () => {
  localStorage.setItem("theme", "light");
  localStorage.setItem("socrates_voice_volume", "0.3");
  const m = await load();
  expect(
    m.adoptAccountPreferences("u1", { theme: "dark", voiceVolume: 0.5, chatSidebarOpen: false, tourSeen: true }),
  ).toBe(true);
  expect(m.themeSnapshot()).toBe("dark");
  expect(localStorage.getItem("theme")).toBe("dark");
  expect(m.getCompanion().volume).toBe(0.5);
  expect(m.readPreferenceFlag("chatSidebarOpen")).toBe(false);
  expect(m.tourSeen("u1")).toBe(true);
  await settleWrites();
  expect(calls.update).not.toHaveBeenCalled();
});

test("#678: settings this browser already had are copied to an account that has none yet", async () => {
  localStorage.setItem("theme", "dark");
  localStorage.setItem("chat_sidebar_open", "0");
  localStorage.setItem("tour-seen:u1", "1");
  localStorage.setItem("socrates_terms", JSON.stringify([{ term: "正義", at: "2026-12-01T00:00:00.000Z" }]));
  const m = await load();
  m.adoptAccountPreferences("u1", {});
  await settleWrites();
  expect(calls.update).toHaveBeenCalledTimes(1);
  expect(calls.update).toHaveBeenCalledWith({
    theme: "dark",
    chatSidebarOpen: false,
    termHistory: [{ term: "正義", at: "2026-12-01T00:00:00.000Z" }],
    tourSeen: true,
  });
});

test("#678: another account on the same browser starts from defaults, not the previous user's settings", async () => {
  localStorage.setItem("preferences-owner", "u1");
  localStorage.setItem("theme", "dark");
  localStorage.setItem("socrates:ux-sound", "1");
  localStorage.setItem("socrates_voice_volume", "0.2");
  localStorage.setItem("tour-seen:u1", "1");
  const m = await load();
  m.adoptAccountPreferences("u2", { voiceStyle: "natural" });
  expect(localStorage.getItem("theme")).toBeNull();
  expect(m.readPreferenceFlag("uxSound")).toBeUndefined();
  expect(m.getCompanion().volume).toBe(0.8);
  expect(m.getCompanion().voiceStyle).toBe("natural");
  expect(m.tourSeen("u2")).toBe(false);
  expect(localStorage.getItem("preferences-owner")).toBe("u2");
  await settleWrites();
  expect(calls.update).not.toHaveBeenCalled();
});

test("#129: the ux sound volume preference round-trips through the account like other browser settings", async () => {
  localStorage.setItem("socrates:ux-sound-volume", "0.4");
  const m = await load();
  expect(m.readPreferenceNumber("uxSoundVolume")).toBe(0.4);
  m.adoptAccountPreferences("u1", { uxSoundVolume: 0.8 });
  expect(localStorage.getItem("socrates:ux-sound-volume")).toBe("0.8");
  await settleWrites();
  expect(calls.update).not.toHaveBeenCalled();

  m.writePreferenceNumber("uxSoundVolume", 0.2);
  await settleWrites();
  expect(calls.update).toHaveBeenCalledWith({ uxSoundVolume: 0.2 });

  localStorage.setItem("preferences-owner", "u1");
  m.adoptAccountPreferences("u2", {});
  expect(m.readPreferenceNumber("uxSoundVolume")).toBeUndefined();
  expect(localStorage.getItem("socrates:ux-sound-volume")).toBeNull();
});

test("#678: changes after signing in are merged into one write once the user pauses", async () => {
  const m = await load();
  m.adoptAccountPreferences("u1", {});
  m.setTheme("dark");
  for (const volume of [0.1, 0.2, 0.3]) m.companion.setVolume(volume);
  m.writePreferenceFlag("uxSound", true);
  await vi.advanceTimersByTimeAsync(300);
  expect(calls.update).not.toHaveBeenCalled();
  await settleWrites();
  expect(calls.update).toHaveBeenCalledTimes(1);
  expect(calls.update).toHaveBeenCalledWith({ theme: "dark", voiceVolume: 0.3, uxSound: true });
});

test("#678: a looked-up term is recorded on the account", async () => {
  const m = await load();
  m.adoptAccountPreferences("u1", {});
  const history = m.recordTerm("德行");
  await settleWrites();
  expect(calls.update).toHaveBeenCalledWith({ termHistory: history });
});

test("#678: terms looked up on this browser and on the account are merged instead of one list replacing the other", async () => {
  localStorage.setItem(
    "socrates_terms",
    JSON.stringify([
      { term: "德行", at: "2026-12-03T00:00:00.000Z" },
      { term: "正義", at: "2026-12-01T00:00:00.000Z" },
    ]),
  );
  const m = await load();
  m.adoptAccountPreferences("u1", {
    termHistory: [
      { term: "正義", at: "2026-12-04T00:00:00.000Z" },
      { term: "勇氣", at: "2026-12-02T00:00:00.000Z" },
    ],
  });
  const merged = [
    { term: "正義", at: "2026-12-04T00:00:00.000Z" },
    { term: "德行", at: "2026-12-03T00:00:00.000Z" },
    { term: "勇氣", at: "2026-12-02T00:00:00.000Z" },
  ];
  expect(m.readTermHistory()).toEqual(merged);
  await settleWrites();
  expect(calls.update).toHaveBeenCalledWith({ termHistory: merged });
});

test("#678: an account term list that already contains everything here is not written back", async () => {
  const entry = { term: "正義", at: "2026-12-04T00:00:00.000Z" };
  localStorage.setItem("socrates_terms", JSON.stringify([entry]));
  const m = await load();
  m.adoptAccountPreferences("u1", { termHistory: [entry] });
  await settleWrites();
  expect(calls.update).not.toHaveBeenCalled();
});

test("#678: the merged term list keeps only the newest entries up to the limit", async () => {
  const m = await load();
  const at = (day: number) => `2026-11-${String(day).padStart(2, "0")}T00:00:00.000Z`;
  const local = Array.from({ length: 20 }, (_, i) => ({ term: `l${i}`, at: at(i + 1) }));
  const account = Array.from({ length: 20 }, (_, i) => ({ term: `a${i}`, at: at(i + 1) }));
  const merged = m.mergeTermHistory(local, account);
  expect(merged).toHaveLength(30);
  expect(merged[0]?.at).toBe(at(20));
  expect(merged.at(-1)?.at).toBe(at(6));
});

test("#678: the newer of the two changelog versions wins and is written back", async () => {
  localStorage.setItem("changelog-seen:u1", "0.5.0");
  const m = await load();
  m.adoptAccountPreferences("u1", { changelogSeen: "0.4.0" });
  expect(m.seenChangelogVersion("u1")).toBe("0.5.0");
  await settleWrites();
  expect(calls.update).toHaveBeenCalledWith({ changelogSeen: "0.5.0" });
});

test("#664: finishing the tour records it on the account", async () => {
  const m = await load();
  m.adoptAccountPreferences("u1", {});
  m.finishTour("u1");
  await settleWrites();
  expect(calls.update).toHaveBeenCalledWith({ tourSeen: true });
});

test("#678: an account is adopted once per sign-in, so later choices are not overwritten", async () => {
  const m = await load();
  m.adoptAccountPreferences("u1", { theme: "dark" });
  m.setTheme("light");
  expect(m.adoptAccountPreferences("u1", { theme: "dark" })).toBe(false);
  expect(m.themeSnapshot()).toBe("light");
});

test("#678: signing out sends pending changes first and stops syncing afterwards", async () => {
  const m = await load();
  m.adoptAccountPreferences("u1", {});
  m.setTheme("dark");
  await m.disconnectPreferences();
  expect(calls.update).toHaveBeenCalledTimes(1);
  expect(calls.update).toHaveBeenCalledWith({ theme: "dark" });
  m.setTheme("light");
  await settleWrites();
  expect(calls.update).toHaveBeenCalledTimes(1);
});

test("#678: a failed write does not block the next one", async () => {
  calls.update.mockRejectedValueOnce(new Error("offline"));
  const m = await load();
  m.adoptAccountPreferences("u1", {});
  m.setTheme("dark");
  await settleWrites();
  m.setTheme("light");
  await settleWrites();
  expect(calls.update).toHaveBeenCalledTimes(2);
  expect(calls.update).toHaveBeenLastCalledWith({ theme: "light" });
});
