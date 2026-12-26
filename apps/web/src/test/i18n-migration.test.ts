import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const COOKIE = "PARAGLIDE_LOCALE";

function setCookie(value: string): void {
  Reflect.set(document, "cookie", value);
}

function clearCookie(): void {
  setCookie(`${COOKIE}=; Max-Age=0; path=/`);
}

function resetDocumentState(): void {
  localStorage.clear();
  clearCookie();
  document.documentElement.lang = "";
  document.title = "";
  vi.resetModules();
}

describe("legacy locale migration", () => {
  beforeEach(() => {
    resetDocumentState();
  });

  afterEach(() => {
    clearCookie();
    localStorage.clear();
    vi.resetModules();
  });

  it("migrates localStorage locale into the paraglide cookie and clears the legacy key", async () => {
    localStorage.setItem("locale", "es");
    const i18n = await import("@/i18n");
    expect(i18n.localeSnapshot()).toBe("es");
    expect(document.documentElement.lang).toBe("es");
    expect(document.cookie).toContain(`${COOKIE}=es`);
    expect(localStorage.getItem("locale")).toBeNull();
  });

  it("clears the legacy key when a paraglide cookie already exists", async () => {
    setCookie(`${COOKIE}=en; path=/`);
    localStorage.setItem("locale", "ja");
    const i18n = await import("@/i18n");
    expect(i18n.localeSnapshot()).toBe("en");
    expect(localStorage.getItem("locale")).toBeNull();
  });

  it("keeps the legacy key when the cookie cannot be written", async () => {
    localStorage.setItem("locale", "ja");
    Object.defineProperty(document, "cookie", {
      configurable: true,
      get: () => "",
      set: () => {},
    });
    try {
      const i18n = await import("@/i18n");
      expect(i18n.localeSnapshot()).toBe("ja");
      expect(localStorage.getItem("locale")).toBe("ja");
    } finally {
      Reflect.deleteProperty(document, "cookie");
    }
  });
});
