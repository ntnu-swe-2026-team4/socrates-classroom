import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Topic } from "@socrates/contract";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { CopyTopic } from "@/components/ClassroomTopics";
import { setLocale } from "@/i18n";

const mocks = vi.hoisted(() => ({
  listTopics: vi.fn(),
  copy: vi.fn(),
  copyBatch: vi.fn(),
  listClassrooms: vi.fn(),
}));

vi.mock("@/api/client", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/api/client")>();
  return {
    ...real,
    client: {
      ...real.client,
      topics: {
        ...real.client.topics,
        list: mocks.listTopics,
        copy: mocks.copy,
        copyBatch: mocks.copyBatch,
      },
      classrooms: { ...real.client.classrooms, list: mocks.listClassrooms },
    },
  };
});

const base = {
  classroomId: null,
  scope: "system",
  statement: "Statement",
  prompts: [],
  axes: [],
  sourceLang: "en" as const,
  translationStatus: "ready" as const,
};

const systemTopic: Topic = { ...base, id: "s1", scope: "system", title: "System tas" };
const personalA: Topic = { ...base, id: "p1", scope: "personal", title: "Personal A" };
const personalB: Topic = { ...base, id: "p2", scope: "personal", title: "Personal B" };

beforeEach(() => {
  setLocale("en");
  mocks.listTopics.mockReset().mockResolvedValue([systemTopic, personalA, personalB]);
  mocks.listClassrooms.mockReset().mockResolvedValue([]);
  mocks.copy.mockReset();
  mocks.copyBatch.mockReset();
});
afterEach(cleanup);

test("a classroom imports personal topics individually or as a batch", async () => {
  mocks.copyBatch.mockResolvedValue({
    created: [{ ...personalA, id: "copy-a", scope: "classroom", classroomId: "c1" }],
    existing: [],
  });
  mocks.copy.mockResolvedValue({ status: 201, body: { ...personalB, id: "copy-b", scope: "classroom" } });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <CopyTopic classroomId="c1" />
    </QueryClientProvider>,
  );

  expect(await screen.findByText("Personal A")).toBeTruthy();
  expect(screen.getByText("System tas")).toBeTruthy();

  fireEvent.click(screen.getByRole("checkbox", { name: 'Select topic "Personal A"' }));
  fireEvent.click(screen.getByRole("button", { name: "Import selected (1)" }));
  await waitFor(() => expect(mocks.copyBatch).toHaveBeenCalledWith({ classroomId: "c1", topicIds: ["p1"] }));
  expect(await screen.findByText("Imported 1; 0 already existed.")).toBeTruthy();

  const row = screen.getByRole("checkbox", { name: 'Select topic "Personal B"' }).parentElement;
  if (!row) throw new Error("missing personal topic row");
  fireEvent.click(within(row).getByRole("button", { name: "Add to topics" }));
  await waitFor(() => expect(mocks.copy).toHaveBeenCalledWith({ id: "p2", classroomId: "c1" }));
  expect(await screen.findByText("Added to the topic set")).toBeTruthy();
});
