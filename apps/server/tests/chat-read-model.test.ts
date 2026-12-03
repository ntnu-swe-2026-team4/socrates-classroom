import { env } from "cloudflare:workers";
import { applyD1Migrations, runInDurableObject } from "cloudflare:test";
import { BACKGROUND_CONTEXT } from "@earendil-works/chord/context";
import { ROOT_CONVERSATION_ID, type EntryRecord } from "@earendil-works/pi-durable";
import { readTranscript } from "@socrates/dialogue/chat";
import { batch, all, one } from "@socrates/lib/d1";
import { beforeAll, describe, expect, inject, it, vi } from "vitest";
import { seedFixture } from "../src/seed";
import { call, classroomWithActivity, cookieOf, field, joinGuest, rows, speak, str } from "./helpers";

let teacher: string;
const migrations = inject("d1Migrations");

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
  const login = await call("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "demo@socrates.tw", password: "demo-demo" }),
  });
  expect(login.status).toBe(200);
  teacher = cookieOf(login);
});

async function doEntries(thread: string): Promise<EntryRecord[]> {
  const stub = env.Chat.getByName(thread);
  return runInDurableObject(stub, async (instance) => {
    const pi = await instance.harness.pi();
    const root = await pi.conversation(ROOT_CONVERSATION_ID, BACKGROUND_CONTEXT);
    const page = await root?.entries({ order: "ascending" }, 1000, undefined, BACKGROUND_CONTEXT);
    return [...(page?.items ?? [])];
  });
}

async function projectedEvents(activityId: string): Promise<Record<string, unknown>[]> {
  return all(env.DB, "SELECT * FROM chat_turn_events WHERE activity_id = $aid ORDER BY participant_id, entry_id", {
    aid: activityId,
  });
}

function sameShapes(actual: unknown[], expected: unknown[]): boolean {
  return JSON.stringify(actual) === JSON.stringify(expected);
}

describe("chat turn read model (#534)", () => {
  it("projects each settled turn into D1 equal to the DO transcript, annotations included", async () => {
    const { activityId, code } = await classroomWithActivity(teacher, "投影一致班");
    const guest = await joinGuest(code, "一致性訪客");
    const thread = `${activityId}:${guest.participantId}`;
    await speak(thread, guest.cookie, "幫我寫一個 python 排序");
    await speak(thread, guest.cookie, "好吧，那契約的自由界線呢");

    // Seed an annotation the mock model cannot classify (emotion) straight into the
    // durable log, exactly the shape the avatar extension writes after a real run.
    const stub = env.Chat.getByName(thread);
    const emotionEntryId = await runInDurableObject(stub, async (instance) => {
      const pi = await instance.harness.pi();
      const root = await pi.conversation(ROOT_CONVERSATION_ID, BACKGROUND_CONTEXT);
      if (!root) throw new Error("root conversation missing");
      return root.commit(async (transaction) => {
        const appended = await transaction.appendEntry(root.id, {
          kind: "app.emotion",
          data: { emotion: "confused", probabilities: { confused: 0.7 }, confidence: 0.9 },
        });
        return Number(appended.id);
      }, BACKGROUND_CONTEXT);
    });

    await expect
      .poll(
        async () => {
          const entries = await doEntries(thread);
          const doMax = Math.max(...entries.map((entry) => Number(entry.id)), 0);
          const checkpoint = await one<{ last_entry_id: number }>(
            env.DB,
            "SELECT last_entry_id FROM chat_projection_checkpoints WHERE activity_id = $aid AND participant_id = $pid",
            { aid: activityId, pid: guest.participantId },
          );
          if ((checkpoint?.last_entry_id ?? 0) !== doMax) return false;
          const events = await projectedEvents(activityId);
          const expected = readTranscript(entries);
          return (
            sameShapes(
              events
                .filter((event) => event.kind === "message")
                .map((event) => ({ role: event.role, turn: event.turn, text: event.text })),
              expected.messages,
            ) &&
            sameShapes(
              events
                .filter((event) => event.kind === "violation")
                .map((event) => ({ turn: event.turn, type: event.violation_type, excerpt: event.excerpt })),
              expected.violations,
            )
          );
        },
        { timeout: 20_000 },
      )
      .toBe(true);

    const entries = await doEntries(thread);
    const expected = readTranscript(entries);
    const events = await projectedEvents(activityId);
    const messages = events
      .filter((event) => event.kind === "message")
      .map((event) => ({ role: event.role, turn: event.turn, text: event.text }));
    expect(messages).toEqual(expected.messages);
    const violations = events
      .filter((event) => event.kind === "violation")
      .map((event) => ({ turn: event.turn, type: event.violation_type, excerpt: event.excerpt }));
    expect(violations).toEqual(expected.violations);
    expect(expected.violations.length).toBeGreaterThan(0);
    expect(events.filter((event) => event.kind === "emotion")).toEqual([
      expect.objectContaining({
        participant_id: guest.participantId,
        entry_id: emotionEntryId,
        turn: 2,
        emotion: "confused",
        confidence: 0.9,
      }),
    ]);
    for (const event of events) expect(event.event_version).toBe(1);
  }, 60_000);

  it("report generation reads the read model: a D1-only transcript makes the roster", async () => {
    const { activityId, code } = await classroomWithActivity(teacher, "純 D1 報告班");
    const guest = await joinGuest(code, "純D1訪客");
    const at = 1_800_000_000_000;
    await batch(env.DB, [
      {
        sql: `INSERT INTO chat_projection_checkpoints (activity_id, participant_id, last_entry_id, updated_at)
              VALUES ($aid, $pid, 2, $at)`,
        params: { aid: activityId, pid: guest.participantId, at },
      },
      {
        sql: `INSERT INTO chat_turn_events
              (activity_id, participant_id, entry_id, event_version, kind, turn, role, text, occurred_at)
              VALUES ($aid, $pid, 1, 1, 'message', 1, 'user', '我認為誠實比較重要，因為社會需要互信', $at)`,
        params: { aid: activityId, pid: guest.participantId, at },
      },
      {
        sql: `INSERT INTO chat_turn_events
              (activity_id, participant_id, entry_id, event_version, kind, turn, violation_type, excerpt, occurred_at)
              VALUES ($aid, $pid, 2, 1, 'violation', 1, 'coding', '幫我寫程式', $at)`,
        params: { aid: activityId, pid: guest.participantId, at },
      },
    ]);

    const finish = await call(`/api/activities/${activityId}/finish`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: teacher },
    });
    expect(finish.status).toBe(204);
    await vi.waitFor(
      async () => {
        const response = await call(`/api/activities/${activityId}/report`, { headers: { Cookie: teacher } });
        const body: unknown = await response.json().catch(() => null);
        if (response.status === 404 && field(body, "code") === "report_pending") throw new Error("report_pending");
        expect(response.status).toBe(200);
        const students = rows(field(body, "students"));
        const own = students.find((student) => field(student, "participantId") === guest.participantId);
        expect(own, "D1-only participant must appear in the report").toBeDefined();
        expect(rows(field(own, "violations"))).toEqual([
          expect.objectContaining({ turn: 1, type: "coding", excerpt: "幫我寫程式" }),
        ]);
      },
      { timeout: 90_000, interval: 1_000 },
    );
  }, 120_000);

  it("test-mode slots read projected turns: the projection covers every classroom thread", async () => {
    const test = await classroomWithActivity(teacher, "Test slot projection", undefined, "test");
    const created = await call(`/api/activities/${test.activityId}/slots`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: teacher },
      body: JSON.stringify({ count: 1 }),
    });
    expect(created.status).toBe(201);
    const slot = rows(field(await created.json(), "slots"))[0];
    const slotId = str(slot, "id");
    await speak(`${test.activityId}:${slotId}`, teacher, "替我寫一個 python 排序作業");
    await expect
      .poll(
        async () => {
          const response = await call(`/api/activities/${test.activityId}/slots`, {
            headers: { Cookie: teacher },
          });
          const slots = rows(field(await response.json(), "slots"));
          return slots.find((entry) => str(entry, "id") === slotId);
        },
        { timeout: 20_000 },
      )
      .toEqual({ id: slotId, name: expect.any(String), rounds: 1, lastUtterance: expect.stringContaining("python") });
  }, 60_000);
});
