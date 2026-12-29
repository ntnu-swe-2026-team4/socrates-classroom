import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Topic } from "@socrates/contract";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { TopicEditorDialog } from "@/components/TopicEditor";
import { locales, setLocale, translate } from "@/i18n";

const mocks = vi.hoisted(() => ({ update: vi.fn(), create: vi.fn() }));

vi.mock("@/api/client", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/api/client")>();
  return {
    ...real,
    client: { ...real.client, topics: { ...real.client.topics, update: mocks.update, create: mocks.create } },
  };
});

const topic: Topic = {
  id: "t_1",
  classroomId: "c_1",
  scope: "classroom",
  title: "Localized title",
  statement: "Localized statement",
  summary: "Localized summary",
  prompts: ["Localized prompt"],
  axes: [{ name: "Localized axis", left: "L", right: "R" }],
  sourceTitle: "原始標題",
  sourceStatement: "原始敘述",
  sourceSummary: "原始摘要",
  sourcePrompts: ["原始提問"],
  sourceAxes: [{ name: "原始軸", left: "左", right: "右" }],
  sourceLang: "zh",
  axesSourceLang: "zh",
};

beforeEach(() => {
  setLocale("en");
  mocks.update.mockReset();
  mocks.create.mockReset();
});
afterEach(cleanup);

function mount(onSaved = vi.fn(), onClose = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <TopicEditorDialog topic={topic} classroomId="c_1" onClose={onClose} onSaved={onSaved} />
    </QueryClientProvider>,
  );
  return { onSaved, onClose };
}

test("prefills every source field, including prompts, axes, and languages", async () => {
  mount();
  expect(await screen.findByLabelText("Topic title")).toHaveProperty("value", "原始標題");
  expect(screen.getByLabelText("Statement under discussion")).toHaveProperty("value", "原始敘述");
  expect(screen.getByLabelText("Summary (optional)")).toHaveProperty("value", "原始摘要");
  expect(screen.getByLabelText("Prompt 1")).toHaveProperty("value", "原始提問");
  expect(screen.getByLabelText("What this axis asks 1")).toHaveProperty("value", "原始軸");
  expect(screen.getByLabelText("Left end 1")).toHaveProperty("value", "左");
  expect(screen.getByLabelText("Right end 1")).toHaveProperty("value", "右");
  expect(screen.getByLabelText("Topic language")).toHaveProperty("value", "zh");
  expect(screen.getByLabelText("Value axes language")).toHaveProperty("value", "zh");
});

test("saves all edited fields and reports success through onSaved", async () => {
  const updated = { ...topic, title: "新標題", statement: "新敘述", prompts: ["新提問"] };
  mocks.update.mockResolvedValue(updated);
  const { onSaved } = mount();
  fireEvent.change(await screen.findByLabelText("Topic title"), { target: { value: "新標題" } });
  fireEvent.change(screen.getByLabelText("Statement under discussion"), { target: { value: "新敘述" } });
  fireEvent.change(screen.getByLabelText("Summary (optional)"), { target: { value: "新摘要" } });
  fireEvent.change(screen.getByLabelText("Prompt 1"), { target: { value: "新提問" } });
  fireEvent.change(screen.getByLabelText("What this axis asks 1"), { target: { value: "新軸" } });
  fireEvent.change(screen.getByLabelText("Left end 1"), { target: { value: "新左" } });
  fireEvent.change(screen.getByLabelText("Right end 1"), { target: { value: "新右" } });
  fireEvent.change(screen.getByLabelText("Topic language"), { target: { value: "es" } });
  fireEvent.change(screen.getByLabelText("Value axes language"), { target: { value: "en" } });
  fireEvent.click(screen.getByRole("button", { name: "Save topic" }));
  await waitFor(() =>
    expect(mocks.update).toHaveBeenCalledWith({
      id: "t_1",
      title: "新標題",
      statement: "新敘述",
      summary: "新摘要",
      prompts: ["新提問"],
      axes: [{ name: "新軸", left: "新左", right: "新右" }],
      sourceLang: "es",
      axesLang: "en",
    }),
  );
  await waitFor(() => expect(onSaved).toHaveBeenCalledWith(updated));
});

test("shows a save failure alert and keeps the dialog open", async () => {
  mocks.update.mockRejectedValue(new Error("boom"));
  const { onClose } = mount();
  fireEvent.click(await screen.findByRole("button", { name: "Save topic" }));
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.getByRole("dialog")).toBeTruthy();
});

test("cancel closes without saving", async () => {
  const { onClose } = mount();
  fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(mocks.update).not.toHaveBeenCalled();
});

test("edit button label contains its visible action in every locale", () => {
  for (const locale of locales) {
    expect(translate(locale, "topic_edit_label", { title: "Topic" })).toContain(translate(locale, "topic_edit_action"));
  }
});

test("create mode posts a new personal topic and reports the created topic", async () => {
  const created: Topic = { ...topic, id: "t_new", classroomId: null, scope: "personal", title: "New topic" };
  mocks.create.mockResolvedValue({ status: 201, body: created });
  const onSaved = vi.fn();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <TopicEditorDialog onClose={vi.fn()} onSaved={onSaved} />
    </QueryClientProvider>,
  );
  expect(await screen.findByRole("dialog", { name: "New topic" })).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Topic title"), { target: { value: "New topic" } });
  fireEvent.change(screen.getByLabelText("Statement under discussion"), { target: { value: "Fresh dilemma" } });
  fireEvent.click(screen.getByRole("button", { name: "Create topic" }));
  await waitFor(() =>
    expect(mocks.create).toHaveBeenCalledWith({
      title: "New topic",
      statement: "Fresh dilemma",
      prompts: [],
      axes: [],
    }),
  );
  await waitFor(() => expect(onSaved).toHaveBeenCalledWith(created));
});
