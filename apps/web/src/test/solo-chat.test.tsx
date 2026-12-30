import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { afterEach, beforeEach, expect, test, vi, type Mock } from "vitest";
import { setLocale } from "@/i18n";
import { clientFrames, fetchMockOf, fetchUrl, helloFrame, must, viewFrame } from "./helpers";
import { routeTree } from "@/routeTree.gen";
import type { SoloThread, User } from "@socrates/contract";

type AgentOptions = {
  agent: string;
  name: string;
  enabled?: boolean;
  onOpen?: (event: { target: unknown }) => void;
  onMessage: (event: { data: string }) => void;
  onClose?: (event: { code: number }) => void;
};

const socket = vi.hoisted(
  (): {
    send: Mock;
    addEventListener: Mock;
    removeEventListener: Mock;
    readyState: number;
    OPEN: number;
    options: AgentOptions | null;
    open: boolean;
  } => ({
    send: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    readyState: 1,
    OPEN: 1,
    options: null,
    open: false,
  }),
);

vi.mock("agents/react", () => ({
  useAgent: (options: AgentOptions) => {
    if (options.enabled !== false) {
      socket.options = options;
      if (!socket.open) {
        socket.open = true;
        options.onOpen?.({ target: socket });
      }
    }
    return socket;
  },
}));
const voiceHook = vi.hoisted(
  (): { onFinal: ((text: string) => void) | null; preview: string; prepare: () => void } => ({
    onFinal: null,
    preview: "",
    prepare: () => {},
  }),
);

vi.mock("@/hooks/useVoiceInput", () => ({
  useVoiceInput: (onFinal: (text: string) => void) => {
    voiceHook.onFinal = onFinal;
    return {
      state: "idle",
      preview: voiceHook.preview,
      error: null,
      prepare: () => voiceHook.prepare(),
      start: async () => {},
      stop: () => {},
    };
  },
}));
vi.mock("@/components/SocratesCompanion", () => ({ SocratesWindow: () => null, SocratesCompanion: () => null }));

const thread: SoloThread = {
  id: "solo_1",
  title: "What is justice?",
  createdAt: "2026-09-01T00:00:00.000Z",
  updatedAt: "2026-09-01T00:00:00.000Z",
};

const secondThread: SoloThread = {
  id: "solo_2",
  title: "What is courage?",
  createdAt: "2026-09-02T00:00:00.000Z",
  updatedAt: "2026-09-02T00:00:00.000Z",
};

function mountChat(
  path: string,
  user: User | null = { id: "u_1", name: "Socrates", isAdmin: false, emailVerified: true, isAnonymous: false },
  initialThreads?: SoloThread[],
  onDeleteRequest?: (id: string) => Promise<void> | void,
) {
  let saved: SoloThread[] = initialThreads ?? (path === "/chat" ? [] : [thread]);
  const fetch = vi.fn(
    fetchMockOf(async (url, init) => {
      const { pathname } = url;
      if (pathname === "/api/me") return Response.json(user);
      if (pathname === "/api/me/preferences") return Response.json({ dialogueGuidance: "multiplist" });
      if (pathname === "/api/auth/providers") return Response.json({ providers: [] });
      if (pathname === "/api/notifications") return Response.json({ items: [], unread: 0 });
      if (pathname === "/api/solo/threads") {
        if (init.method === "POST") {
          const created: SoloThread = { ...thread, ...(typeof init.body === "string" ? JSON.parse(init.body) : {}) };
          saved = [created, ...saved];
          return Response.json(created, { status: 201 });
        }
        return Response.json(saved);
      }
      const match = pathname.match(/^\/api\/solo\/threads\/([^/]+)$/);
      if (match) {
        const id = must(match[1], "solo thread id");
        const target = saved.find((item) => item.id === id);
        if (!target) return Response.json({ message: "Not found", code: "not_found" }, { status: 404 });
        if (init.method === "DELETE") {
          const onRequest = onDeleteRequest;
          if (onRequest) await onRequest(id);
          saved = saved.filter((item) => item.id !== id);
          return new Response(null, { status: 204 });
        }
        if (init.method === "PATCH") {
          const updated = {
            ...target,
            ...(typeof init.body === "string" ? JSON.parse(init.body) : {}),
            updatedAt: new Date().toISOString(),
          };
          saved = saved.map((item) => (item.id === id ? updated : item));
          return Response.json(updated);
        }
        return Response.json(target);
      }
      return Response.json({ message: "Not found", code: "not_found" }, { status: 404 });
    }),
  );
  vi.stubGlobal("fetch", fetch);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [path] }),
    context: { queryClient },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { fetch, router };
}

test("offers reconnect while the dialogue socket is offline", async () => {
  const reload = vi.fn();
  const original = window.location;
  Reflect.deleteProperty(window, "location");
  Object.defineProperty(window, "location", { value: { ...original, reload }, writable: true, configurable: true });
  socket.readyState = 0;
  try {
    mountChat("/chat/solo_1");
    await new Promise((resolve) => setTimeout(resolve, 3200));
    expect(await screen.findByText("Connection lost — the conversation resumes once it reconnects")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Reconnect" }));
    expect(reload).toHaveBeenCalledTimes(1);
  } finally {
    Reflect.deleteProperty(window, "location");
    socket.readyState = 1;
  }
});

beforeEach(() => {
  localStorage.clear();
  setLocale("en");
  socket.options = null;
  socket.open = false;
  socket.readyState = 1;
  socket.send.mockClear();
  vi.stubGlobal("scrollTo", vi.fn());
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("retries the first question with the same operation ID after a disconnect and clears it on receipt", async () => {
  const { fetch, router } = mountChat("/chat");
  const input = await screen.findByRole("textbox", { name: "Type a question you want to think through…" });
  fireEvent.change(input, { target: { value: thread.title } });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));

  await waitFor(() => expect(socket.options).toMatchObject({ agent: "solo-chat", name: `u_1:${thread.id}` }));
  expect(router.state.location.href).toBe(`/chat/${thread.id}`);
  expect(
    fetch.mock.calls.some(
      ([input, init]) =>
        fetchUrl(input) === "/api/solo/threads" &&
        (init?.method ?? (input instanceof Request ? input.method : "")) === "POST",
    ),
  ).toBe(true);

  let greeted = false;
  const emitView = () => {
    if (!greeted) {
      greeted = true;
      socket.options?.onMessage({ data: JSON.stringify(helloFrame()) });
    }
    socket.options?.onMessage({
      data: JSON.stringify({
        type: "event",
        event: "view",
        seq: 0,
        cursor: 0,
        view: { conversation: { id: 1 }, entries: [], docs: {} },
      }),
    });
  };
  act(emitView);
  expect(router.state.location.state).toHaveProperty("soloQuestion.text", thread.title);
  socket.open = false;
  act(() => socket.options?.onClose?.({ code: 1000 }));
  greeted = false;
  act(emitView);

  const submits = socket.send.mock.calls
    .map(([frame]) => JSON.parse(frame))
    .filter((frame) => frame.method === "submit");
  expect(submits).toHaveLength(2);
  expect(submits[0]).toMatchObject({ params: { input: thread.title, operationId: expect.any(String) } });
  expect(submits[1]).toMatchObject({ params: { input: thread.title, operationId: submits[0].params.operationId } });
  act(() => {
    socket.options?.onMessage({
      data: JSON.stringify({
        type: "response",
        id: submits[1].id,
        ok: false,
        error: { code: "ConversationBusy", message: "busy" },
      }),
    });
  });
  await act(async () => {});
  expect(router.state.location.state).toHaveProperty("soloQuestion.text", thread.title);

  act(emitView);
  await act(async () => {});
  const submitsAfterReject = socket.send.mock.calls
    .map(([frame]) => JSON.parse(frame))
    .filter((frame) => frame.method === "submit");
  expect(submitsAfterReject).toHaveLength(3);
  expect(submitsAfterReject[2]).toMatchObject({
    params: { input: thread.title, operationId: submits[0].params.operationId },
  });

  act(() => {
    socket.options?.onMessage({
      data: JSON.stringify({
        type: "response",
        id: submitsAfterReject[2].id,
        ok: true,
        method: "submit",
        value: { operationId: submitsAfterReject[2].params.operationId, session: "root" },
      }),
    });
  });
  await act(async () => {});
  await waitFor(() => expect(router.state.location.state).not.toHaveProperty("soloQuestion"));
});

test("a finished voice recording lands in the start composer for review and sends the edited question", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  const prepare = vi.fn();
  voiceHook.prepare = prepare;
  const { fetch, router } = mountChat("/chat");
  await screen.findByRole("textbox", { name: "Type a question you want to think through…" });
  voiceHook.preview = "What is justce";
  fireEvent.click(screen.getByRole("button", { name: "Voice mode" }));
  expect(prepare).toHaveBeenCalledTimes(1);
  expect(screen.getByText("What is justce")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Hold to talk" })).toBeTruthy();
  expect(screen.queryByRole("textbox", { name: "Type a question you want to think through…" })).toBeNull();

  act(() => voiceHook.onFinal?.("What is justce"));

  voiceHook.preview = "";
  const composer = await screen.findByLabelText<HTMLInputElement>("Type a question you want to think through…");
  expect(composer.value).toBe("What is justce");
  expect(document.activeElement).toBe(composer);
  fireEvent.change(composer, { target: { value: "What is justice?" } });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));

  await waitFor(() => expect(router.state.location.href).toBe(`/chat/${thread.id}`));
  expect(
    fetch.mock.calls.some(
      ([input, init]) =>
        fetchUrl(input) === "/api/solo/threads" &&
        (init?.method ?? (input instanceof Request ? input.method : "")) === "POST",
    ),
  ).toBe(true);
  expect(router.state.location.state).toHaveProperty("soloQuestion.text", "What is justice?");
  expect(router.state.location.state).toHaveProperty("soloQuestion.voiceMode", false);
  await waitFor(() => expect(socket.options).toMatchObject({ agent: "solo-chat", name: `u_1:${thread.id}` }));
  act(() => {
    socket.options?.onMessage({ data: JSON.stringify(helloFrame()) });
    socket.options?.onMessage({ data: JSON.stringify(viewFrame([])) });
  });
  await waitFor(() => {
    const submits = socket.send.mock.calls
      .map(([frame]) => JSON.parse(frame))
      .filter((frame) => frame.method === "submit");
    expect(submits[0]).toMatchObject({ params: { input: "What is justice?" } });
  });
});

test("a finished voice recording in the dialogue lands in the composer for review and sends the edited text", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  mountChat(`/chat/${thread.id}`);
  await waitFor(() => expect(socket.options).toMatchObject({ agent: "solo-chat", name: `u_1:${thread.id}` }));
  act(() => {
    socket.options?.onMessage({ data: JSON.stringify(helloFrame()) });
    socket.options?.onMessage({ data: JSON.stringify(viewFrame([])) });
  });
  fireEvent.click(await screen.findByRole("button", { name: "Voice mode" }));
  expect(screen.getByRole("button", { name: "Hold to talk" })).toBeTruthy();
  expect(screen.queryByRole("textbox", { name: "or type…" })).toBeNull();

  act(() => voiceHook.onFinal?.("Socrates taught by asking"));

  const composer = await screen.findByLabelText<HTMLInputElement>("or type…");
  expect(composer.value).toBe("Socrates taught by asking");
  expect(document.activeElement).toBe(composer);
  fireEvent.change(composer, { target: { value: "Socrates taught by asking questions" } });
  fireEvent.keyDown(composer, { key: "Enter" });

  await waitFor(() => {
    const submits = socket.send.mock.calls
      .map(([frame]) => JSON.parse(frame))
      .filter((frame) => frame.method === "submit");
    expect(submits[0]).toMatchObject({ params: { input: "Socrates taught by asking questions" } });
  });
});

test("renames a selected thread and returns to the composer when that thread is deleted", async () => {
  mountChat(`/chat/${thread.id}`);
  await screen.findByRole("link", { name: thread.title });
  fireEvent.click(screen.getByRole("button", { name: "Rename" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Rename" }), { target: { value: "A new title" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  const renamed = await screen.findByRole("link", { name: "A new title" });
  expect(document.activeElement).toBe(renamed);
  fireEvent.click(screen.getByRole("button", { name: "Delete chat" }));
  fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete chat" }));
  await screen.findByRole("textbox", { name: "Type a question you want to think through…" });
  expect(screen.queryByRole("link", { name: "A new title" })).toBeNull();
});

test("disables actions only on the thread currently being deleted", async () => {
  let releaseDelete: (() => void) | null = null;
  mountChat(
    `/chat/${thread.id}`,
    { id: "u_1", name: "Socrates", isAdmin: false, emailVerified: true, isAnonymous: false },
    [thread, secondThread],
    () =>
      new Promise<void>((resolve) => {
        releaseDelete = resolve;
      }),
  );
  await screen.findByRole("link", { name: thread.title });
  await screen.findByRole("link", { name: secondThread.title });

  const deleteButtons = screen.getAllByRole("button", { name: "Delete chat" });
  fireEvent.click(must(deleteButtons[0], "delete button"));
  fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete chat" }));

  await waitFor(() =>
    expect(screen.getAllByRole("button", { name: "Delete chat" })[0]).toHaveProperty("disabled", true),
  );
  expect(screen.getAllByRole("button", { name: "Delete chat" })[1]).toHaveProperty("disabled", false);

  act(() => {
    releaseDelete?.();
  });
  await waitFor(() => expect(screen.queryByRole("link", { name: thread.title })).toBeNull());
  expect(screen.getByRole("link", { name: secondThread.title })).not.toBeNull();
});

test("does not pull focus to the ended notice when a thread opens already concluded (#433)", async () => {
  mountChat(`/chat/${thread.id}`);
  await waitFor(() => expect(socket.options).toMatchObject({ agent: "solo-chat" }));
  const frame = (data: unknown) => act(() => socket.options?.onMessage({ data: JSON.stringify(data) }));
  frame({ type: "event", event: "hello", protocol: "socrates.v2", tools: [], conclusion: "concluded" });
  frame({ type: "event", event: "view", view: { conversation: { id: 1 }, entries: [], docs: {} } });
  const ended = await screen.findByText("The discussion has ended; the dialogue is closed.");
  expect(ended.closest("[role=status]")).not.toBe(document.activeElement);
});

test("requires a signed-in account on direct links to a solo thread", async () => {
  const { fetch, router } = mountChat(`/chat/${thread.id}`, null);
  await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
  expect(router.state.location.search).toMatchObject({ next: `/chat/${thread.id}` });
  expect(fetch.mock.calls.some(([url]) => String(url).includes("/api/solo/threads"))).toBe(false);
});

test("ends a discussion from the proposal notice and locks the dialogue (#433)", async () => {
  mountChat(`/chat/${thread.id}`);
  await waitFor(() => expect(socket.options).toMatchObject({ agent: "solo-chat" }));
  const frame = (data: unknown) => act(() => socket.options?.onMessage({ data: JSON.stringify(data) }));
  frame({ type: "event", event: "hello", protocol: "socrates.v2", tools: [], conclusion: "proposed" });
  frame({ type: "event", event: "view", view: { conversation: { id: 1 }, entries: [], docs: {} } });

  expect(await screen.findByRole("textbox", { name: "or type…" })).toBeTruthy();
  fireEvent.click(await screen.findByRole("button", { name: "End discussion" }));
  const sent = clientFrames(socket.send.mock.calls.map(([raw]) => String(raw)));
  const conclude = sent.find((message) => message.method === "conclude");
  expect(conclude?.method).toBe("conclude");
  const concludeId = must(conclude, "conclude frame").id;

  frame({ type: "response", id: concludeId, ok: true, method: "conclude", value: { concluded: true } });
  const ended = await screen.findByText("The discussion has ended; the dialogue is closed.");
  expect(ended.closest("[role=status]")).toBe(document.activeElement);
  expect(screen.queryByRole("button", { name: "End discussion" })).toBeNull();
  expect(screen.queryByRole("textbox", { name: "or type…" })).toBeNull();
  expect(screen.getByRole("button", { name: "By the way" })).toHaveProperty("disabled", true);
  expect(screen.getByRole("button", { name: "Lookup" })).toHaveProperty("disabled", true);
});
