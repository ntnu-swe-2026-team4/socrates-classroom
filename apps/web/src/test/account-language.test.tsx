import { contractFetch, fetchInit, fetchUrl } from "./helpers";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { meQueryOptions, profileQueryOptions } from "@/api/me";
import { StartChat } from "@/components/StartChat";
import ja from "../../messages/ja.json";
import zh from "../../messages/zh-TW.json";
import { localeSnapshot, setLocale, type Locale } from "@/i18n";
import { adoptAccountLocale, resetAccountLocaleAdoption, useChooseLocale } from "@/lib/profile";

vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof import("@tanstack/react-router")>()),
  useNavigate: () => vi.fn(),
  useRouter: () => ({}),
}));

const signedIn = { id: "u1", name: "Teacher", isAdmin: false, emailVerified: true, isAnonymous: false };
const profileWith = (lang: string) => ({ name: "Teacher", email: "t@example.com", lang, avatar: null });

let client = new QueryClient();
let patches: unknown[] = [];

function Chooser({ locale }: { locale: Locale }) {
  const choose = useChooseLocale();
  return (
    <button type="button" onClick={() => choose(locale)}>
      {locale}
    </button>
  );
}

function wrap(children: ReactNode) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  client = new QueryClient();
  patches = [];
  resetAccountLocaleAdoption();
  setLocale("zh-TW");
  vi.stubGlobal(
    "fetch",
    contractFetch(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = fetchUrl(input).split("?")[0];
      const resolved = await fetchInit(input, init);
      if (path === "/api/me" && resolved.method === "PATCH") {
        const body: { lang: string } = { lang: "" };
        if (typeof resolved.json === "object" && resolved.json !== null && "lang" in resolved.json) {
          body.lang = String(Reflect.get(resolved.json, "lang"));
        }
        patches.push(body);
        return Response.json(profileWith(body.lang));
      }
      throw new Error(`Unexpected request: ${path}`);
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

test("choosing a language while signed out only changes this browser", async () => {
  render(wrap(<Chooser locale="en" />));
  fireEvent.click(screen.getByRole("button", { name: "en" }));
  expect(localeSnapshot()).toBe("en");
  await Promise.resolve();
  expect(patches).toEqual([]);
});

test("switching language preserves an unsent message in the mounted chat composer", () => {
  render(
    wrap(
      <>
        <Chooser locale="ja" />
        <StartChat userId="u1" />
      </>,
    ),
  );
  const editor = screen.getByRole("textbox", { name: zh.chat_start_placeholder });
  const draft = "Is disagreement useful?";
  fireEvent.change(editor, { target: { value: draft } });
  fireEvent.click(screen.getByRole("button", { name: "ja" }));
  expect(screen.getByRole("textbox", { name: ja.chat_start_placeholder })).toBe(editor);
  expect(editor).toHaveProperty("value", draft);
  expect(document.documentElement.lang).toBe("ja");
  expect(screen.getByRole("button", { name: ja.common_send })).toBeTruthy();
});

test("choosing a language while signed in saves it to the account, in the order chosen", async () => {
  client.setQueryData(meQueryOptions.queryKey, signedIn);
  render(
    wrap(
      <>
        <Chooser locale="en" />
        <Chooser locale="es" />
      </>,
    ),
  );
  fireEvent.click(screen.getByRole("button", { name: "en" }));
  fireEvent.click(screen.getByRole("button", { name: "es" }));
  expect(localeSnapshot()).toBe("es");
  await waitFor(() => expect(patches).toEqual([{ lang: "en" }, { lang: "es" }]));
  await waitFor(() => expect(client.getQueryData(profileQueryOptions.queryKey)?.lang).toBe("es"));
});

test("a manual choice this session wins over the account language adoption", async () => {
  render(wrap(<Chooser locale="en" />));
  fireEvent.click(screen.getByRole("button", { name: "en" }));
  expect(localeSnapshot()).toBe("en");
  await Promise.resolve();
  act(() => adoptAccountLocale("u1", "es"));
  expect(localeSnapshot()).toBe("en");
});

test("the account language is adopted once per signed-in user, so later choices are not overridden", () => {
  act(() => adoptAccountLocale("u1", "es"));
  expect(localeSnapshot()).toBe("es");
  act(() => setLocale("en"));
  act(() => adoptAccountLocale("u1", "es"));
  expect(localeSnapshot()).toBe("en");
  act(() => adoptAccountLocale("u2", "zh"));
  expect(localeSnapshot()).toBe("zh-TW");
});
