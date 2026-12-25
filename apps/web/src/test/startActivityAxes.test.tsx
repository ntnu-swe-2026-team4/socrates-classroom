import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRouteWithContext,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Topic } from "@socrates/contract";
import { AddTopic, CopyTopic, StartActivity } from "@/components/ClassroomTopics";
import { ApiError } from "@/api";
import { classroomCalendarOptions, clientConfigOptions } from "@/api/queries";
import { setLocale } from "@/i18n";

const listClassroomTopics = vi.fn();
const listTopics = vi.fn();
const copyTopic = vi.fn();
const startActivity = vi.fn();
const config = vi.fn();
const createClassroomTopic = vi.fn();
const generateTopics = vi.fn();
const listBackgroundTasks = vi.fn();
const retryBackgroundTasks = vi.fn();

vi.mock("@/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/client")>()),
  client: {
    config: { get: (...args: unknown[]) => config(...args) },
    classrooms: {
      createTopic: (...args: unknown[]) => createClassroomTopic(...args),
      topics: (...args: unknown[]) => listClassroomTopics(...args),
      startActivity: (...args: unknown[]) => startActivity(...args),
    },
    topics: {
      list: (...args: unknown[]) => listTopics(...args),
      copy: (...args: unknown[]) => copyTopic(...args),
      generate: (...args: unknown[]) => generateTopics(...args),
    },
    backgroundTasks: {
      list: (...args: unknown[]) => listBackgroundTasks(...args),
      retry: (...args: unknown[]) => retryBackgroundTasks(...args),
    },
  },
}));

const withAxes: Topic = {
  id: "t_axes",
  classroomId: "c1",
  title: "Topic with axes",
  statement: "s",
  prompts: [],
  axes: [{ name: "Justice", left: "Rules", right: "Outcomes" }],
};
const legacy: Topic = { ...withAxes, id: "t_legacy", title: "Old topic", axes: [] };
const started = { classroomId: "c1", code: "abcdef", url: "u", activityId: "a1", mode: "live" as const };

function renderStart(
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  allowTest = false,
  scheduled?: { id: string; topicId: string },
) {
  const rootRoute = createRootRouteWithContext<{ queryClient: QueryClient }>()({ component: () => <Outlet /> });
  const startRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "classrooms/c1",
    component: () => <StartActivity classroomId="c1" allowTest={allowTest} {...(scheduled && { scheduled })} />,
  });
  const liveRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "t/live/$id",
    component: () => <p data-testid="live-panel" />,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([startRoute, liveRoute]),
    history: createMemoryHistory({ initialEntries: ["/classrooms/c1"] }),
    context: { queryClient: client },
  });
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

function navigateToPanel() {
  return waitFor(() => expect(screen.getByTestId("live-panel")).toBeTruthy());
}

beforeEach(() => {
  setLocale("en");
  config.mockReset().mockResolvedValue({ reportAxes: "teacher" });
  listClassroomTopics.mockReset().mockResolvedValue([withAxes, legacy]);
  listTopics.mockResolvedValue([]);
  createClassroomTopic.mockReset();
  generateTopics.mockReset();
  listBackgroundTasks.mockReset().mockResolvedValue([]);
  retryBackgroundTasks.mockReset();
  copyTopic.mockReset();
  startActivity.mockReset();
});
afterEach(cleanup);

describe("StartActivity: the picked topic's axes", () => {
  it("opens canonical axes and starts the existing topic when those axes are unchanged", async () => {
    startActivity.mockResolvedValue({ status: 201, body: started });
    listClassroomTopics.mockResolvedValue([
      {
        ...withAxes,
        axesSourceLang: "zh",
        sourceAxes: [{ name: "正義", left: "規則", right: "結果" }],
      },
    ]);
    renderStart();
    fireEvent.click(await screen.findByRole("button", { name: /Topic with axes/ }));
    expect(await screen.findByRole("textbox", { name: "What this axis asks 1" })).toHaveProperty("value", "正義");
    fireEvent.click(screen.getByRole("button", { name: "Start activity" }));
    await navigateToPanel();
    expect(startActivity).toHaveBeenCalledWith({
      id: "c1",
      topicId: "t_axes",
      mode: "live",
      reportAxes: "teacher",
      topicAxes: undefined,
    });
  });

  it("sends the language selected for replacement axes", async () => {
    startActivity.mockResolvedValue({ status: 201, body: started });
    renderStart();
    fireEvent.click(await screen.findByRole("button", { name: /Topic with axes/ }));
    fireEvent.change(await screen.findByRole("combobox", { name: "Value axes language" }), { target: { value: "es" } });
    fireEvent.change(screen.getByRole("textbox", { name: "What this axis asks 1" }), { target: { value: "Justicia" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Left end 1" }), { target: { value: "Reglas" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Right end 1" }), { target: { value: "Resultados" } });
    fireEvent.click(screen.getByRole("button", { name: "Start activity" }));
    await waitFor(() =>
      expect(startActivity).toHaveBeenCalledWith({
        id: "c1",
        topicId: "t_axes",
        mode: "live",
        reportAxes: "teacher",
        topicAxes: [{ name: "Justicia", left: "Reglas", right: "Resultados" }],
        axesLang: "es",
      }),
    );
  });

  it("loads a different topic projection when the interface language changes", async () => {
    listClassroomTopics.mockImplementation((_input: unknown, options?: { context?: { lang?: string } }) =>
      Promise.resolve([{ ...withAxes, title: options?.context?.lang === "es" ? "Tema localizado" : withAxes.title }]),
    );
    renderStart();
    await screen.findByRole("button", { name: /Topic with axes/ });
    act(() => setLocale("es"));
    expect(await screen.findByRole("button", { name: /Tema localizado/ })).toBeTruthy();
  });

  it("unchanged axes start the topic itself, with no copy", async () => {
    startActivity.mockResolvedValue({ status: 201, body: started });
    renderStart();
    fireEvent.click(await screen.findByRole("button", { name: /Topic with axes/ }));
    expect(await screen.findByRole("textbox", { name: "What this axis asks 1" })).toHaveProperty("value", "Justice");
    fireEvent.click(screen.getByRole("button", { name: "Start activity" }));
    await navigateToPanel();
    expect(copyTopic).not.toHaveBeenCalled();
    expect(startActivity).toHaveBeenCalledWith({
      id: "c1",
      topicId: "t_axes",
      mode: "live",
      reportAxes: "teacher",
      topicAxes: undefined,
    });
  });

  it("sends edited axes in the start request and keeps them after a failed start", async () => {
    startActivity.mockRejectedValueOnce(new Error("boom")).mockResolvedValueOnce({ status: 201, body: started });
    renderStart();
    fireEvent.click(await screen.findByRole("button", { name: /Old topic/ }));
    const start = screen.getByRole("button", { name: "Start activity" });
    expect(start).toHaveProperty("disabled", true);
    fireEvent.change(await screen.findByRole("textbox", { name: "What this axis asks 1" }), { target: { value: "Q" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Left end 1" }), { target: { value: "L" } });
    fireEvent.change(await screen.findByRole("textbox", { name: "Right end 1" }), { target: { value: "R" } });
    await waitFor(() => expect(start).toHaveProperty("disabled", false));
    fireEvent.click(start);
    await waitFor(() => expect(startActivity).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(start).toHaveProperty("disabled", false));
    expect(screen.queryByTestId("live-panel")).toBeNull();
    fireEvent.click(start);
    await navigateToPanel();
    expect(copyTopic).not.toHaveBeenCalled();
    expect(startActivity).toHaveBeenNthCalledWith(1, {
      id: "c1",
      topicId: "t_legacy",
      mode: "live",
      reportAxes: "teacher",
      topicAxes: [{ name: "Q", left: "L", right: "R" }],
      axesLang: "en",
    });
    expect(startActivity.mock.calls[1]).toEqual(startActivity.mock.calls[0]);
  });

  it("re-clicking the picked topic keeps the teacher's edits", async () => {
    renderStart();
    fireEvent.click(await screen.findByRole("button", { name: /Topic with axes/ }));
    fireEvent.change(await screen.findByRole("textbox", { name: "Right end 1" }), { target: { value: "Results" } });
    fireEvent.click(screen.getByRole("button", { name: /Topic with axes/ }));
    expect(await screen.findByRole("textbox", { name: "Right end 1" })).toHaveProperty("value", "Results");
  });

  it("lets the teacher remove the last axis and add one back while start stays gated on valid axes", async () => {
    renderStart();
    fireEvent.click(await screen.findByRole("button", { name: /Topic with axes/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Remove this axis 1" }));
    expect(screen.queryByRole("textbox", { name: "What this axis asks 1" })).toBeNull();
    const start = screen.getByRole("button", { name: "Start activity" });
    expect(start).toHaveProperty("disabled", true);
    fireEvent.click(screen.getByRole("button", { name: "Add an axis" }));
    expect(screen.getByRole("textbox", { name: "What this axis asks 1" })).toBeTruthy();
    expect(start).toHaveProperty("disabled", true);
    fireEvent.change(screen.getByRole("textbox", { name: "What this axis asks 1" }), { target: { value: "Q" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Left end 1" }), { target: { value: "L" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Right end 1" }), { target: { value: "R" } });
    await waitFor(() => expect(start).toHaveProperty("disabled", false));
  });
});

describe("StartActivity when the model sets the axes (report.axes = ai)", () => {
  it("shows no axes editor and starts any topic as it is, with no copy", async () => {
    config.mockResolvedValue({ reportAxes: "ai" });
    startActivity.mockResolvedValue({ status: 201, body: started });
    renderStart();
    fireEvent.click(await screen.findByRole("button", { name: /Old topic/ }));
    const start = screen.getByRole("button", { name: "Start activity" });
    await waitFor(() => expect(start).toHaveProperty("disabled", false));
    expect(screen.queryByRole("textbox", { name: "What this axis asks 1" })).toBeNull();
    expect(screen.queryByText("Justice: Rules ↔ Outcomes")).toBeNull();
    fireEvent.click(start);
    await navigateToPanel();
    expect(copyTopic).not.toHaveBeenCalled();
    expect(startActivity).toHaveBeenCalledWith({
      id: "c1",
      topicId: "t_legacy",
      mode: "live",
      reportAxes: "ai",
      topicAxes: undefined,
    });
  });
});

describe("StartActivity when the backend lets the teacher choose (report axes = both)", () => {
  it("offers the choice, set by the teacher first; choosing AI hides the axes and starts the topic as it is", async () => {
    config.mockResolvedValue({ reportAxes: "both" });
    startActivity.mockResolvedValue({ status: 201, body: started });
    renderStart();
    fireEvent.click(await screen.findByRole("button", { name: /Old topic/ }));
    expect(await screen.findByRole("radio", { name: "Set by me" })).toHaveProperty("checked", true);
    expect(await screen.findByRole("textbox", { name: "What this axis asks 1" })).toBeTruthy();
    const start = screen.getByRole("button", { name: "Start activity" });
    expect(start).toHaveProperty("disabled", true);

    fireEvent.click(screen.getByRole("radio", { name: "AI, from the class's dialogues" }));
    await waitFor(() => expect(start).toHaveProperty("disabled", false));
    expect(screen.queryByRole("textbox", { name: "What this axis asks 1" })).toBeNull();
    fireEvent.click(start);
    await navigateToPanel();
    expect(copyTopic).not.toHaveBeenCalled();
    expect(startActivity).toHaveBeenCalledWith({
      id: "c1",
      topicId: "t_legacy",
      mode: "live",
      reportAxes: "ai",
      topicAxes: undefined,
    });
  });

  it("refreshes the policy after a rejection and retains unsaved axes", async () => {
    config.mockResolvedValueOnce({ reportAxes: "both" }).mockResolvedValueOnce({ reportAxes: "ai" });
    startActivity.mockRejectedValueOnce(new ApiError("report_axes_not_allowed", "Policy locked"));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    renderStart(client);
    fireEvent.click(await screen.findByRole("button", { name: /Topic with axes/ }));
    fireEvent.change(await screen.findByRole("textbox", { name: "Right end 1" }), { target: { value: "Results" } });
    fireEvent.click(screen.getByRole("button", { name: "Start activity" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("The value-axis setting changed.");
    await waitFor(() => expect(screen.queryByRole("textbox", { name: "Right end 1" })).toBeNull());
    expect(startActivity).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("live-panel")).toBeNull();

    config.mockResolvedValue({ reportAxes: "both" });
    await client.invalidateQueries({ queryKey: clientConfigOptions.queryKey });
    expect(await screen.findByRole("textbox", { name: "Right end 1" })).toHaveProperty("value", "Results");
  });

  it("does not offer the choice when the backend locks one", async () => {
    config.mockResolvedValue({ reportAxes: "teacher" });
    renderStart();
    fireEvent.click(await screen.findByRole("button", { name: /Topic with axes/ }));
    await screen.findByRole("textbox", { name: "What this axis asks 1" });
    expect(screen.queryByRole("radio", { name: "Set by me" })).toBeNull();
  });
});

describe("AddTopic: value axes are configured only when starting an activity", () => {
  it("adds a custom classroom topic without axes and never fetches the axes policy", async () => {
    createClassroomTopic.mockResolvedValue(withAxes);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <AddTopic classroomId="c1" />
      </QueryClientProvider>,
    );
    expect(screen.queryByRole("textbox", { name: "What this axis asks 1" })).toBeNull();
    expect(screen.queryByRole("combobox", { name: "Value axes language" })).toBeNull();
    fireEvent.change(screen.getByRole("textbox", { name: "Custom topic title" }), { target: { value: "Equidad" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Statement under discussion" }), {
      target: { value: "¿Qué es justo?" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Topic language" }), { target: { value: "es" } });
    fireEvent.click(screen.getByRole("button", { name: "Add to topics" }));
    await waitFor(() =>
      expect(createClassroomTopic).toHaveBeenCalledWith({
        id: "c1",
        title: "Equidad",
        statement: "¿Qué es justo?",
        prompts: [],
        sourceLang: "es",
      }),
    );
    expect(config).not.toHaveBeenCalled();
  });

  it("adds an AI candidate as-is, with no axes editor", async () => {
    const generatedTask = {
      id: "bg_1",
      kind: "topic_generation" as const,
      status: "ready" as const,
      progress: 100,
      title: "justice",
      classroomId: "c1",
      direction: "justice",
      drafts: [
        {
          id: "gen_1",
          title: "Generated topic",
          statement: "A generated dilemma",
          prompts: ["Why?"],
          axes: [],
          sourceLang: "zh",
        },
      ],
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      error: null,
    };
    generateTopics.mockResolvedValue({ ...generatedTask, status: "pending", progress: 0, drafts: null });
    listBackgroundTasks.mockResolvedValue([generatedTask]);
    createClassroomTopic.mockResolvedValue({ ...withAxes, title: "Generated topic" });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <AddTopic classroomId="c1" />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("tab", { name: "AI generate" }));
    fireEvent.change(await screen.findByPlaceholderText("Topic direction"), { target: { value: "justice" } });
    fireEvent.click(screen.getByRole("button", { name: "Generate" }));
    fireEvent.click(await screen.findByRole("button", { name: /Generated topic/ }));
    expect(screen.queryByRole("textbox", { name: "What this axis asks 1" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Add to topics" }));
    await waitFor(() =>
      expect(createClassroomTopic).toHaveBeenCalledWith({
        id: "c1",
        title: "Generated topic",
        statement: "A generated dilemma",
        prompts: ["Why?"],
        sourceLang: "zh",
      }),
    );
  });
});

it("shows a failed AI generation reason and retries the same task", async () => {
  const failedTask = {
    id: "bg_fail",
    kind: "topic_generation" as const,
    status: "failed" as const,
    progress: 0,
    title: "justice",
    classroomId: "c1",
    direction: "justice",
    drafts: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    error: { code: "llm_unavailable" as const },
  };
  listBackgroundTasks.mockResolvedValue([failedTask]);
  retryBackgroundTasks.mockResolvedValue({ ...failedTask, status: "pending" });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AddTopic classroomId="c1" />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("tab", { name: "AI generate" }));
  expect(await screen.findByText("The AI service is temporarily unavailable — please retry.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  await waitFor(() => expect(retryBackgroundTasks).toHaveBeenCalledWith({ kind: "topic_generation", id: "bg_fail" }));
});

it("confirms a successful add to the topic set and clears the confirmation on the next edit", async () => {
  config.mockResolvedValue({ reportAxes: "both" });
  createClassroomTopic.mockResolvedValue(withAxes);
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AddTopic classroomId="c1" />
    </QueryClientProvider>,
  );
  expect(screen.queryByRole("status")).toBeNull();
  fireEvent.change(screen.getByRole("textbox", { name: "Custom topic title" }), { target: { value: "Libertad" } });
  fireEvent.change(screen.getByRole("textbox", { name: "Statement under discussion" }), {
    target: { value: "¿Libre o determinado?" },
  });
  const add = await screen.findByRole("button", { name: "Add to topics" });
  await waitFor(() => expect(add).toHaveProperty("disabled", false));
  fireEvent.click(add);
  expect((await screen.findByRole("status")).textContent).toContain("Added to the topic set");
  fireEvent.change(screen.getByRole("textbox", { name: "Custom topic title" }), { target: { value: "Orden" } });
  await waitFor(() => expect(screen.queryByRole("status")).toBeNull());
});

it("announces a failed add with an alert", async () => {
  config.mockResolvedValue({ reportAxes: "both" });
  createClassroomTopic.mockRejectedValue(new Error("boom"));
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AddTopic classroomId="c1" />
    </QueryClientProvider>,
  );
  fireEvent.change(screen.getByRole("textbox", { name: "Custom topic title" }), { target: { value: "Libertad" } });
  fireEvent.change(screen.getByRole("textbox", { name: "Statement under discussion" }), {
    target: { value: "¿Libre o determinado?" },
  });
  const add = await screen.findByRole("button", { name: "Add to topics" });
  await waitFor(() => expect(add).toHaveProperty("disabled", false));
  fireEvent.click(add);
  expect((await screen.findByRole("alert")).textContent).toContain("Something went wrong");
});

it("confirms a copied topic and announces a failed copy", async () => {
  config.mockResolvedValue({ reportAxes: "teacher" });
  listTopics.mockResolvedValue([withAxes]);
  copyTopic.mockResolvedValueOnce(withAxes).mockRejectedValueOnce(new Error("boom"));
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <CopyTopic classroomId="c1" />
    </QueryClientProvider>,
  );
  const add = await screen.findByRole("button", { name: "Add to topics" });
  fireEvent.click(add);
  expect((await screen.findByText("Added to the topic set")).getAttribute("role")).toBe("status");
  fireEvent.click(add);
  expect((await screen.findByRole("alert")).textContent).toContain("Something went wrong");
});

describe("StartActivity: the locked start button explains itself", () => {
  it("says why starting is blocked while the required axes are empty, and clears once they are valid", async () => {
    renderStart();
    fireEvent.click(await screen.findByRole("button", { name: /Old topic/ }));
    const start = screen.getByRole("button", { name: "Start activity" });
    expect(start).toHaveProperty("disabled", true);
    expect(screen.getByRole("status").textContent).toContain("Fill in 1–3 value axes before starting the activity.");
    fireEvent.change(await screen.findByRole("textbox", { name: "What this axis asks 1" }), { target: { value: "Q" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Left end 1" }), { target: { value: "L" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Right end 1" }), { target: { value: "R" } });
    await waitFor(() => expect(start).toHaveProperty("disabled", false));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("keeps the hint while the axes stay incomplete", async () => {
    renderStart();
    fireEvent.click(await screen.findByRole("button", { name: /Old topic/ }));
    fireEvent.change(await screen.findByRole("textbox", { name: "What this axis asks 1" }), { target: { value: "Q" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Left end 1" }), { target: { value: "" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Right end 1" }), { target: { value: "R" } });
    const start = screen.getByRole("button", { name: "Start activity" });
    expect(start).toHaveProperty("disabled", true);
    expect(screen.getByRole("status").textContent).toContain("Fill in 1–3 value axes before starting the activity.");
  });
});

describe("StartActivity: the calendar page follows a started activity", () => {
  it("invalidates the calendar's read key so a started event stops offering its start button", async () => {
    startActivity.mockResolvedValue({ status: 201, body: started });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const events = classroomCalendarOptions("c1", new Date(2026, 0, 1), new Date(2026, 1, 1)).queryKey;
    client.setQueryData(events, []);
    renderStart(client, false, { id: "event", topicId: "t_axes" });
    fireEvent.click(await screen.findByRole("button", { name: "Start activity" }));
    await navigateToPanel();
    expect(startActivity).toHaveBeenCalledWith({
      id: "c1",
      topicId: "t_axes",
      mode: "live",
      reportAxes: "teacher",
      topicAxes: undefined,
      calendarEventId: "event",
    });
    expect(client.getQueryState(events)?.isInvalidated).toBe(true);
  });

  it("opens the panel without waiting for the invalidated lists to refetch", async () => {
    startActivity.mockResolvedValue({ status: 201, body: started });
    let release: (topics: Topic[]) => void = () => {};
    const refetch = new Promise<Topic[]>((resolve) => {
      release = resolve;
    });
    listClassroomTopics.mockResolvedValueOnce([withAxes]).mockReturnValueOnce(refetch);
    renderStart();
    fireEvent.click(await screen.findByRole("button", { name: /Topic with axes/ }));
    fireEvent.click(screen.getByRole("button", { name: "Start activity" }));
    await navigateToPanel();
    await act(async () => {
      release([withAxes]);
    });
  });
});

describe("StartActivity: a started activity always opens its panel", () => {
  it("navigates to the live panel for a test activity", async () => {
    config.mockResolvedValue({ reportAxes: "teacher" });
    startActivity.mockResolvedValue({ status: 201, body: { ...started, mode: "test" as const } });
    renderStart(new QueryClient({ defaultOptions: { queries: { retry: false } } }), true);
    fireEvent.click(await screen.findByRole("button", { name: /Old topic/ }));
    fireEvent.click(await screen.findByRole("checkbox", { name: "Test mode (only you can see this activity)" }));
    fireEvent.change(await screen.findByRole("textbox", { name: "What this axis asks 1" }), { target: { value: "Q" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Left end 1" }), { target: { value: "L" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Right end 1" }), { target: { value: "R" } });
    fireEvent.click(screen.getByRole("button", { name: "Start a test activity" }));
    await navigateToPanel();
    expect(startActivity).toHaveBeenCalledWith({
      id: "c1",
      topicId: "t_legacy",
      mode: "test",
      reportAxes: "teacher",
      topicAxes: [{ name: "Q", left: "L", right: "R" }],
      axesLang: "en",
    });
  });
});
