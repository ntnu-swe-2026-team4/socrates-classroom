import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, test, vi } from "vitest";
import { subscribeToClassroom } from "@/api/classroom-events";
import { ClassroomCalendar } from "@/components/ClassroomCalendar";
import { setLocale } from "@/i18n";
import { dayKey, eventsByDay, monthDays } from "@/lib/calendar";
import { contractFetch, fetchMockOf, fetchUrl, must } from "./helpers";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function mount(teacher: boolean) {
  setLocale("en");
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ClassroomCalendar id="room" teacher={teacher} />
    </QueryClientProvider>,
  );
  return client;
}

test("a month is laid out in whole Monday-first weeks", () => {
  const november = monthDays(2026, 10);
  expect(november).toHaveLength(42);
  const [first, sixth, last] = [
    must(november[0], "first day"),
    must(november[6], "sixth day"),
    must(november[41], "last day"),
  ];
  expect(dayKey(first)).toBe("2026-10-26");
  expect(dayKey(sixth)).toBe("2026-11-01");
  expect(dayKey(last)).toBe("2026-12-06");
  expect(monthDays(2027, 1)).toHaveLength(28);
});

test("events are grouped by local day and ordered by start time", () => {
  const at = (day: number, hour: number) => new Date(2026, 10, day, hour).toISOString();
  const event = (id: string, startsAt: string) => ({
    id,
    classroomId: "room",
    topicId: null,
    activity: null,
    title: id,
    startsAt,
    note: "",
    endsAt: null,
    createdAt: startsAt,
    updatedAt: startsAt,
  });
  const days = eventsByDay(
    [event("late", at(3, 15)), event("early", at(3, 9)), event("other", at(4, 9))],
    [new Date(2026, 10, 3), new Date(2026, 10, 4)],
  );
  expect(days.get(dayKey(new Date(2026, 10, 3)))?.map((entry) => entry.id)).toEqual(["early", "late"]);
  expect(days.get(dayKey(new Date(2026, 10, 4)))).toHaveLength(1);
});

test("an event crossing midnight appears only on the local days it overlaps", () => {
  const startsAt = new Date(2026, 10, 30, 23).toISOString();
  const endsAt = new Date(2026, 11, 2).toISOString();
  const event = {
    id: "overnight",
    classroomId: "room",
    topicId: null,
    activity: null,
    title: "Trip",
    startsAt,
    endsAt,
    note: "",
    createdAt: startsAt,
    updatedAt: startsAt,
  };
  const days = eventsByDay([event], [new Date(2026, 11, 1), new Date(2026, 11, 2)]);
  expect(days.get("2026-12-01")).toEqual([event]);
  expect(days.has("2026-12-02")).toBe(false);
});

function calendarServer(
  initial: string[] = [],
  created: Array<Record<string, unknown>> = [],
  patched: Array<Record<string, unknown>> = [],
) {
  const makeEvent = (title: string, id: string, startsAt = new Date().toISOString()) => ({
    id,
    title,
    startsAt,
    classroomId: "room",
    topicId: null,
    activity: null,
    note: "",
    endsAt: null,
    createdAt: startsAt,
    updatedAt: startsAt,
  });
  let events = initial.map((title, i) => makeEvent(title, String(i)));
  const fetch = vi.fn(
    fetchMockOf(async (url, init) => {
      const path = "/api/classrooms/room/calendar-events";
      if (url.pathname === path && init.method === "POST") {
        const body = JSON.parse(typeof init.body === "string" ? init.body : "{}");
        created.push(body);
        const event = { ...makeEvent(body.title, "created", body.startsAt), note: body.note };
        events.push(event);
        return Response.json(event, { status: 201 });
      }
      if (url.pathname === `${path}/0` && init.method === "PATCH") {
        const body = JSON.parse(typeof init.body === "string" ? init.body : "{}");
        patched.push(body);
        const [previous, ...remaining] = events;
        const event = { ...previous, ...body };
        events = [event, ...remaining];
        return Response.json(event);
      }
      if (url.pathname.startsWith(`${path}/`) && init.method === "DELETE") {
        events = events.filter((event) => event.id !== url.pathname.slice(path.length + 1));
        return new Response(null, { status: 204 });
      }
      if (url.pathname === path && init.method === "GET") {
        const from = url.searchParams.get("from") ?? "";
        const to = url.searchParams.get("to") ?? "";
        const items = events.filter((event) => from <= event.startsAt && event.startsAt < to);
        return url.searchParams.get("cursor") === "second"
          ? Response.json({ items: items.slice(1), nextCursor: null })
          : Response.json({ items: items.slice(0, 1), nextCursor: items.length > 1 ? "second" : null });
      }
      return new Response(null, { status: 404 });
    }),
  );
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

test("switching month keeps the grid on screen while the next month loads", async () => {
  let requests = 0;
  const fetch = vi.fn(
    contractFetch(() => {
      requests += 1;
      return requests === 1
        ? Promise.resolve(Response.json({ items: [], nextCursor: null }))
        : new Promise<Response>(() => {});
    }),
  );
  vi.stubGlobal("fetch", fetch);
  mount(false);
  await waitFor(() => expect(screen.getAllByRole("button", { name: /·/ }).length).toBeGreaterThanOrEqual(28));
  fireEvent.click(screen.getByRole("button", { name: "Next month" }));
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
  expect(screen.getAllByRole("button", { name: /·/ }).length).toBeGreaterThanOrEqual(28);
});

test("a teacher creates an API event in another month", async () => {
  const created: Array<Record<string, unknown>> = [];
  calendarServer([], created);
  const today = new Date();
  const nextMonth = new Date(today.getFullYear(), today.getMonth() + 1, 3);
  mount(true);
  fireEvent.click(await screen.findByRole("button", { name: "New event" }));
  fireEvent.change(screen.getByLabelText("Event title"), { target: { value: "Essay due" } });
  fireEvent.change(screen.getByLabelText("Date"), { target: { value: dayKey(nextMonth) } });
  fireEvent.change(screen.getByLabelText("Time"), { target: { value: "14:30" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await screen.findAllByText("Essay due");
  const startsAt = new Date(nextMonth.getFullYear(), nextMonth.getMonth(), 3, 14, 30).toISOString();
  expect(must(created.at(-1), "create call")).toEqual({
    title: "Essay due",
    startsAt,
    note: "",
  });
});

test("a teacher deletes a shared event after confirming", async () => {
  const fetch = calendarServer(["Field trip"]);
  mount(true);
  fireEvent.click(await screen.findByRole("button", { name: /Delete · Field trip/ }));
  fireEvent.click(screen.getByRole("button", { name: "Delete" }));
  await waitFor(() => expect(screen.queryByText("Field trip")).toBeNull());
  expect(fetch.mock.calls.some(([path]) => fetchUrl(path).endsWith("/calendar-events/0"))).toBe(true);
});

test("a student sees every page for the current local month", async () => {
  const fetch = calendarServer(["Field trip", "Essay due"]);
  mount(false);
  await screen.findAllByText("Field trip");
  await screen.findAllByText("Essay due");
  const today = new Date();
  const queries = fetch.mock.calls.map(([input]) => new URL(fetchUrl(input), "http://localhost").searchParams);
  expect(queries.map((query) => query.get("cursor"))).toEqual([null, "second"]);
  for (const query of queries) {
    expect(query.get("from")).toBe(new Date(today.getFullYear(), today.getMonth(), 1).toISOString());
    expect(query.get("to")).toBe(new Date(today.getFullYear(), today.getMonth() + 1, 1).toISOString());
  }
  expect(screen.queryByRole("button", { name: "New event" })).toBeNull();
  expect(screen.queryByRole("button", { name: /Delete/ })).toBeNull();
  expect(screen.queryByRole("button", { name: /Edit/ })).toBeNull();
});

test("a calendar socket update refreshes the visible month", async () => {
  const fetch = calendarServer(["Before update"]);
  const client = mount(false);
  await screen.findAllByText("Before update");

  const sockets: EventTarget[] = [];
  class CalendarSocket extends EventTarget {
    constructor() {
      super();
      sockets.push(this);
    }

    close() {}
  }
  vi.stubGlobal("WebSocket", CalendarSocket);
  const unsubscribe = subscribeToClassroom(client, "room");
  try {
    const startsAt = new Date().toISOString();
    fetch.mockImplementation(
      contractFetch(async () =>
        Response.json({
          items: [
            {
              id: "updated",
              classroomId: "room",
              topicId: null,
              activity: null,
              title: "After update",
              startsAt,
              endsAt: null,
              note: "",
              createdAt: startsAt,
              updatedAt: startsAt,
            },
          ],
          nextCursor: null,
        }),
      ),
    );
    must(sockets[0], "opened socket").dispatchEvent(
      new MessageEvent("message", { data: JSON.stringify({ type: "classroom.changed", resource: "calendar" }) }),
    );
    await screen.findAllByText("After update");
    expect(screen.queryByText("Before update")).toBeNull();
  } finally {
    unsubscribe();
  }
});

test("week view fetches seven local days starting Monday", async () => {
  const fetch = calendarServer(["Class trip"]);
  mount(false);
  await screen.findAllByText("Class trip");
  fireEvent.click(screen.getByRole("button", { name: "Week" }));
  await screen.findAllByText("Class trip");
  const today = new Date();
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7));
  const followingMonday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 7);
  const [weeklyRequest] = fetch.mock.calls.slice(-1);
  if (weeklyRequest === undefined) throw new Error("weekly fetch missing");
  const query = new URL(fetchUrl(must(weeklyRequest, "weekly request")[0]), "http://localhost").searchParams;
  expect(query.get("from")).toBe(monday.toISOString());
  expect(query.get("to")).toBe(followingMonday.toISOString());
  fireEvent.click(screen.getByRole("button", { name: "Next week" }));
  await waitFor(() => {
    const [request] = fetch.mock.calls.slice(-1);
    if (request === undefined) throw new Error("next week fetch missing");
    expect(new URL(fetchUrl(request[0]), "http://localhost").searchParams.get("from")).toBe(
      followingMonday.toISOString(),
    );
  });
  await waitFor(() => expect(screen.queryByText("Class trip")).toBeNull());
});

test("editing an event patches only fields the teacher changed", async () => {
  const patched: Array<Record<string, unknown>> = [];
  calendarServer(["Class trip"], [], patched);

  mount(true);
  fireEvent.click(await screen.findByRole("button", { name: /Edit · Class trip/ }));
  expect(screen.getByLabelText<HTMLInputElement>("Event title").value).toBe("Class trip");
  fireEvent.change(screen.getByLabelText("Event title"), { target: { value: "Museum trip" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await screen.findAllByText("Museum trip");
  expect(must(patched.at(-1), "patch call")).toEqual({ title: "Museum trip" });
});
