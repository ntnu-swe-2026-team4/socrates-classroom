import { contractFetch, fetchInit, fetchPath } from "./helpers";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { client } from "@/api";
import { meQueryOptions } from "@/api/me";
import { ProfileAvatar, ProfileCard } from "@/components/ProfileCard";
import { setLocale } from "@/i18n";
import { avatarUrl, focusCrop, profileFrom, squareCrop, useProfile } from "@/lib/profile";
import type { User } from "@socrates/contract";

const user: User = { id: "u1", name: "Teacher", isAdmin: false, emailVerified: true };

interface ServerProfile {
  name: string;
  email: string | null;
  lang: "zh" | "en" | "es";
  avatar: string | null;
}

let server: ServerProfile = { name: "Teacher", email: "t@example.com", lang: "zh", avatar: null };

function Badge() {
  const profile = useProfile(user);
  return (
    <p data-testid="badge">
      {profile.name}|{profile.avatar}|{profile.image ?? "none"}
    </p>
  );
}

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(meQueryOptions.queryKey, user);
  render(
    <QueryClientProvider client={client}>
      <ProfileCard />
      <Badge />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  setLocale("en");
  server = { name: "Teacher", email: "t@example.com", lang: "zh", avatar: null };
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL, init?: RequestInit) => {
        const path = fetchPath(input);
        const resolved = await fetchInit(input, init);
        if (path === "/api/me/profile" && resolved.method === "GET") {
          return Response.json(server);
        }
        if (path === "/api/me" && resolved.method === "PATCH") {
          const body: { name?: string; avatar?: string | null } = {};
          const record: unknown = resolved.json;
          if (typeof record === "object" && record !== null) {
            const name = Reflect.get(record, "name");
            if (typeof name === "string") body.name = name;
            const avatar: unknown = Reflect.get(record, "avatar");
            if (typeof avatar === "string" || avatar === null) body.avatar = avatar;
          }
          server = { ...server, name: body.name ?? server.name, avatar: body.avatar ?? server.avatar };
          return Response.json(server);
        }
        throw new Error(`Unexpected request: ${path}`);
      }),
    ),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("the profile starts from the account and settles on the server profile", async () => {
  mount();
  expect(screen.getByTestId("badge").textContent).toBe("Teacher|ink|none");
  await waitFor(() => expect(screen.getByTestId("badge").textContent).toBe("Teacher|ink|none"));
  expect(screen.getByLabelText<HTMLInputElement>("Display name").value).toBe("Teacher");
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "Save" }).disabled).toBe(true);
});

test("saving a new name and colour updates every reader of the profile", async () => {
  mount();
  await screen.findByDisplayValue("Teacher");
  fireEvent.change(screen.getByLabelText("Display name"), { target: { value: "  Ms. Lin  " } });
  fireEvent.click(screen.getByRole("button", { name: "Ochre" }));
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(screen.getByTestId("badge").textContent).toBe("Ms. Lin|ochre|none"));
  await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Saved"));
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "Save" }).disabled).toBe(true);
});

test("an empty name cannot be saved", async () => {
  mount();
  await screen.findByDisplayValue("Teacher");
  fireEvent.change(screen.getByLabelText("Display name"), { target: { value: "   " } });
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "Save" }).disabled).toBe(true);
});

test("a stored picture replaces the colour choices and can be removed", async () => {
  server = { ...server, avatar: "image:0123456789abcdef" };
  mount();
  await waitFor(() =>
    expect(screen.getByTestId("badge").textContent).toBe(`Teacher|ink|${avatarUrl("u1", "0123456789abcdef")}`),
  );
  expect(screen.queryByRole("button", { name: "Ochre" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Remove image" }));
  expect(screen.getByRole("button", { name: "Ochre" }).getAttribute("aria-pressed")).toBe("false");
});

test("the avatar shows the picture when there is one and the initial otherwise", () => {
  const { container, rerender } = render(
    <ProfileAvatar profile={{ name: "Teacher", avatar: "ink", image: avatarUrl("u1", "0123456789abcdef") }} />,
  );
  expect(container.querySelector("img")?.getAttribute("src")).toBe(avatarUrl("u1", "0123456789abcdef"));
  rerender(<ProfileAvatar profile={{ name: "Teacher", avatar: "ink", image: null }} />);
  expect(container.querySelector("img")).toBeNull();
  expect(container.textContent).toBe("T");
});

test("avatar tokens map to colours, image URLs, and the account fallback", () => {
  expect(profileFrom("u1", { name: "A", avatar: "color:vermilion" })).toEqual({
    name: "A",
    avatar: "vermilion",
    image: null,
  });
  expect(profileFrom("u1", { name: "A", avatar: "image:0123456789abcdef" })).toEqual({
    name: "A",
    avatar: "ink",
    image: avatarUrl("u1", "0123456789abcdef"),
  });
  expect(profileFrom("u1", { name: "A", avatar: "image:zzzz" })).toEqual({ name: "A", avatar: "ink", image: null });
  expect(profileFrom("u1", { name: "A", avatar: null })).toEqual({ name: "A", avatar: "ink", image: null });
});

test("crop windows are centred by default and follow the focus point when zoomed", () => {
  expect(squareCrop(400, 200)).toEqual({ x: 100, y: 0, side: 200 });
  expect(focusCrop(400, 200, { focusX: 0.5, focusY: 0.5, zoom: 1 })).toEqual({ x: 100, y: 0, side: 200 });
  expect(focusCrop(400, 200, { focusX: 0.25, focusY: 0.5, zoom: 2 })).toEqual({ x: 50, y: 50, side: 100 });
  expect(focusCrop(400, 200, { focusX: 0, focusY: 0, zoom: 2 })).toEqual({ x: 0, y: 0, side: 100 });
  expect(focusCrop(400, 200, { focusX: 1, focusY: 1, zoom: 2 })).toEqual({ x: 300, y: 100, side: 100 });
});

test("uploading an avatar sends the image bytes in the request body", async () => {
  const sent: { path: string; method?: string; body?: BodyInit | null; type: string | null }[] = [];
  vi.stubGlobal(
    "fetch",
    contractFetch(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = fetchPath(input);
      if (path === "/api/me/avatar") {
        const raw = input instanceof Request ? await input.arrayBuffer() : (init?.body ?? new ArrayBuffer(0));
        const type =
          input instanceof Request ? input.headers.get("Content-Type") : new Headers(init?.headers).get("Content-Type");
        sent.push({ path, method: "POST", body: raw, type });
        return Response.json({ ...server, avatar: "image:0123456789abcdef" });
      }
      throw new Error(`Unexpected request: ${path}`);
    }),
  );
  const image = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0x11, 0xff, 0xd9])], { type: "image/jpeg" });

  const profile = await client.me.avatar.upload(new File([image], "avatar.jpg", { type: "image/jpeg" }));

  expect(profile.avatar).toBe("image:0123456789abcdef");
  expect(sent[0]).toMatchObject({ path: "/api/me/avatar", method: "POST", type: "image/jpeg" });
  const raw = sent[0]?.body;
  if (!(raw instanceof ArrayBuffer)) throw new Error("avatar bytes missing");
  expect(new Uint8Array(raw).slice(0, 2)).toEqual(new Uint8Array([0xff, 0xd8]));
});

test("an uploaded avatar is read from the address the server serves it at", () => {
  expect(avatarUrl("u1", "0123456789abcdef")).toBe("/api/avatars/u1/0123456789abcdef");
});
