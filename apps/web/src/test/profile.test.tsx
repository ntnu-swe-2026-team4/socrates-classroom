import { contractFetch, fetchInit, fetchPath } from "./helpers";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { client } from "@/api";
import { meQueryOptions } from "@/api/me";
import { classroomMembersOptions, classroomsScopeOptions } from "@/api/queries";
import { ProfileAvatar, ProfileCard } from "@/components/ProfileCard";
import { setLocale } from "@/i18n";
import { DEFAULT_CROP, avatarUrl, focusCrop, panCrop, profileFrom, squareCrop, useProfile } from "@/lib/profile";
import type { Lang, User } from "@socrates/contract";

const user: User = { id: "u1", name: "Teacher", isAdmin: false, emailVerified: true, isAnonymous: false };

interface ServerProfile {
  name: string;
  email: string | null;
  lang: Lang;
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
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  queryClient.setQueryData(meQueryOptions.queryKey, user);
  render(
    <QueryClientProvider client={queryClient}>
      <ProfileCard />
      <Badge />
    </QueryClientProvider>,
  );
  return queryClient;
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
  vi.restoreAllMocks();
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

test("saving a new name invalidates cached classroom rosters and summaries", async () => {
  const queryClient = mount();
  const membersKey = classroomMembersOptions("room-1").queryKey;
  queryClient.setQueryData(membersKey, { pages: [], pageParams: [] });
  queryClient.setQueryData(classroomsScopeOptions.queryKey, []);
  await screen.findByDisplayValue("Teacher");
  fireEvent.change(screen.getByLabelText("Display name"), { target: { value: "Ms. Lin" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(queryClient.getQueryState(membersKey)?.isInvalidated).toBe(true));
  expect(queryClient.getQueryState(classroomsScopeOptions.queryKey)?.isInvalidated).toBe(true);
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

test("a saved avatar can be re-cropped or discarded without replacing it", async () => {
  server = { ...server, avatar: "image:0123456789abcdef" };
  const bitmap = { width: 128, height: 128, close: vi.fn() };
  vi.stubGlobal("createImageBitmap", async () => bitmap);
  vi.stubGlobal(
    "Image",
    class {
      decode = async () => {};
    },
  );
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  mount();
  fireEvent.click(await screen.findByRole("button", { name: "Re-crop" }));
  const zoom = await screen.findByRole("slider", { name: "Zoom" });
  const left = screen.getByRole<HTMLButtonElement>("button", { name: "Move image left" });
  expect(left.disabled).toBe(true);
  fireEvent.change(zoom, { target: { value: "2" } });
  expect(left.disabled).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Discard image" }));
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "Save" }).disabled).toBe(true);
  expect(screen.getByRole("button", { name: "Re-crop" })).toBeDefined();
  expect(bitmap.close).toHaveBeenCalledTimes(1);
});

test("only the captured pointer moves a crop, and cancelling it leaves the arrows usable", async () => {
  vi.stubGlobal("createImageBitmap", async () => ({ width: 320, height: 160, close: vi.fn() }));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  mount();
  fireEvent.change(screen.getByLabelText("Upload image"), { target: { files: [new File([], "wide.png")] } });
  const preview = await screen.findByLabelText<HTMLCanvasElement>("Avatar crop preview");
  preview.setPointerCapture = vi.fn();
  vi.spyOn(preview, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 120, 120));
  const right = screen.getByRole<HTMLButtonElement>("button", { name: "Move image right" });
  fireEvent.pointerDown(preview, { pointerId: 1, clientX: 20 });
  fireEvent.pointerDown(preview, { pointerId: 2, clientX: 40 });
  fireEvent.pointerMove(preview, { pointerId: 2, clientX: 110 });
  expect(right.disabled).toBe(false);
  fireEvent.pointerMove(preview, { pointerId: 1, clientX: 80 });
  expect(right.disabled).toBe(true);
  fireEvent.pointerCancel(preview, { pointerId: 1 });
  fireEvent.pointerMove(preview, { pointerId: 1, clientX: 30 });
  expect(right.disabled).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Move image left" }));
  expect(right.disabled).toBe(false);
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

test("dragging moves the image by the same fraction of the preview on both axes", () => {
  const zoomed = { ...DEFAULT_CROP, zoom: 2 };
  const offset = { dx: 40, dy: -32, previewSize: 160 };
  const wide = panCrop({ width: 400, height: 200 }, zoomed, offset);
  const tall = panCrop({ width: 200, height: 400 }, zoomed, offset);
  expect(focusCrop(400, 200, wide)).toEqual({ x: 125, y: 70, side: 100 });
  expect(focusCrop(200, 400, tall)).toEqual({ x: 25, y: 170, side: 100 });
});

test("overshooting an edge leaves the next drag at the visible crop, including after zooming out", () => {
  const image = { width: 400, height: 200 };
  const edge = panCrop(image, { ...DEFAULT_CROP, zoom: 2 }, { dx: 500, dy: -500, previewSize: 160 });
  expect(focusCrop(400, 200, edge)).toEqual({ x: 0, y: 100, side: 100 });
  const back = panCrop(image, edge, { dx: -16, dy: 16, previewSize: 160 });
  expect(focusCrop(400, 200, back)).toEqual({ x: 10, y: 90, side: 100 });
  const fit = panCrop(image, { ...edge, zoom: 1 }, { dx: -16, dy: 16, previewSize: 160 });
  expect(focusCrop(400, 200, fit)).toEqual({ x: 20, y: 0, side: 200 });
  expect(fit.focusY).toBe(0.5);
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
