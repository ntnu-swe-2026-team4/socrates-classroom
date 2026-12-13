import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { all, run } from "@socrates/lib/d1";
import { beforeAll, describe, expect, it } from "vitest";
import { inject } from "vitest";
import { type ConclusionState, conclusionOf, type ServerMessage, transition } from "@socrates/contract";
import { seedFixture } from "../src/seed";
import {
  agentUpgrade,
  call,
  classroomWithActivity,
  cookieOf,
  errorFrameOf,
  field,
  frames,
  isHelloEvent,
  latestView,
  must,
  participantIdOf,
  resultFrameOf,
  rows,
  str,
  upgradedWebSocket,
} from "./helpers";

const migrations = inject("d1Migrations");
let threads: string[];
let cookies: string[];
let soloThread: string;
let soloCookie: string;
let teacherCookie: string;
let liveActivityId: string;

/** WS tests go through the real worker entry so the edge principal hook runs, as in production. */
async function connect(path: string, cookie: string): Promise<WebSocket> {
  return upgradedWebSocket(await agentUpgrade(`/agents/${path}`, cookie), "dialogue websocket");
}

async function open(path: string, cookie: string) {
  const socket = await connect(path, cookie);
  const rx = frames(socket);
  await rx.until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
  socket.send(JSON.stringify({ id: "w1", method: "watch", params: {} }));
  await rx.until((f) => f.some((m) => m.type === "event" && m.event === "view"));
  return { socket, rx };
}

function helloConclusion(list: ServerMessage[]): string | undefined {
  const hello = list.find(isHelloEvent);
  return hello?.conclusion;
}

function outcomeOf(list: ServerMessage[], id: string): ServerMessage | undefined {
  return list.find((m) => m.type === "response" && m.id === id);
}

function errorCode(message: ServerMessage | undefined): string | undefined {
  return message?.type === "response" && !message.ok ? message.error.code : undefined;
}

function hasEntry(list: ServerMessage[], kind: string): boolean {
  return latestView(list)?.entries.some((entry) => entry.kind === kind) ?? false;
}

async function send(
  rx: ReturnType<typeof frames>,
  socket: WebSocket,
  method: string,
  params: Record<string, unknown>,
  id: string,
) {
  socket.send(JSON.stringify({ id, method, params }));
  await rx.until((f) => outcomeOf(f, id) !== undefined);
  return outcomeOf(rx.list, id);
}

async function propose(rx: ReturnType<typeof frames>, socket: WebSocket, id: string) {
  await send(rx, socket, "submit", { input: "我說完了" }, id);
  await rx.until((f) => {
    const entries = latestView(f)?.entries ?? [];
    const proposed = entries.findIndex((entry) => entry.kind === "app.conclusion_proposed");
    return proposed !== -1 && entries.slice(proposed + 1).some((entry) => entry.kind === "pi.assistant");
  });
}

async function submitWhenIdle(rx: ReturnType<typeof frames>, socket: WebSocket, input: string, id: string) {
  for (let attempt = 0; attempt < 20; attempt++) {
    const outcome = await send(rx, socket, "submit", { input }, `${id}-${attempt}`);
    if (errorCode(outcome) !== "ConversationBusy") return outcome;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error("conversation stayed busy");
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
  const login = await call("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "demo@socrates.tw", password: "demo-demo" }),
  });
  const teacher = cookieOf(login);
  teacherCookie = teacher;
  const created = await classroomWithActivity(teacher, "收尾班");
  liveActivityId = created.activityId;
  threads = [];
  cookies = [];
  for (const name of ["甲", "乙", "丙", "丁"]) {
    const joined = await call("/api/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: created.code, name, tosAccepted: true }),
    });
    const cookie = cookieOf(joined);
    cookies.push(cookie);
    threads.push(`chat/${created.activityId}:${await participantIdOf(created.activityId, cookie)}`);
  }
  const student = await call("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "student-a@socrates.tw", password: "demo-demo" }),
  });
  soloCookie = cookieOf(student);
  const userId = str(await (await call("/api/me", { headers: { Cookie: soloCookie } })).json(), "id");
  const thread = await call("/api/solo/threads", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: soloCookie },
    body: JSON.stringify({ title: "收尾" }),
  });
  soloThread = `solo-chat/${userId}:${str(await thread.json(), "id")}`;
});

describe("conclusion state machine (open → proposed → concluded)", () => {
  const openState: ConclusionState = { kind: "open" };
  const proposedState: ConclusionState = { kind: "proposed" };
  const concludedState: ConclusionState = { kind: "concluded", at: 1 };

  it("covers every state × event", () => {
    expect(transition(openState, { kind: "proposed" })).toEqual(proposedState);
    expect(transition(openState, { kind: "concluded", at: 2 })).toBeNull();
    expect(transition(proposedState, { kind: "proposed" })).toEqual(proposedState);
    expect(transition(proposedState, { kind: "concluded", at: 2 })).toEqual({ kind: "concluded", at: 2 });
    expect(transition(concludedState, { kind: "proposed" })).toEqual(concludedState);
    expect(transition(concludedState, { kind: "concluded", at: 2 })).toEqual(concludedState);
  });

  it("folds transcript entries, ignoring unrelated kinds and an end without a proposal", () => {
    expect(conclusionOf([{ kind: "pi.user" }, { kind: "app.concluded", data: { at: 3 } }])).toEqual(openState);
    expect(conclusionOf([{ kind: "app.conclusion_proposed" }, { kind: "pi.user" }, { kind: "app.emotion" }])).toEqual(
      proposedState,
    );
    expect(
      conclusionOf([
        { kind: "app.conclusion_proposed" },
        { kind: "pi.user" },
        { kind: "app.concluded", data: { at: 4 } },
      ]),
    ).toEqual({ kind: "concluded", at: 4 });
  });
});

describe("dialogue conclusion (#433: the model proposes, the student ends, the thread locks)", () => {
  it("registers propose_conclusion and refuses to conclude without a pending proposal", async () => {
    const { socket, rx } = await open(must(threads[0], "thread 0"), must(cookies[0], "cookie 0"));
    const hello = rx.list.find(isHelloEvent);
    expect(hello === undefined ? [] : hello.tools.map((tool) => tool.name)).toContain("propose_conclusion");
    expect(helloConclusion(rx.list)).toBe("open");

    expect(errorCode(await send(rx, socket, "conclude", {}, "c1"))).toBe("NoConclusionProposal");
    expect(errorFrameOf(rx.list, "c1")?.error.code).toBe("NoConclusionProposal");
    const submitted = await send(rx, socket, "submit", { input: "我覺得要看情況" }, "s1");
    expect(submitted?.type === "response" && submitted.ok).toBe(true);
    socket.close();
  }, 30_000);

  it("after the proposal the student concludes: app.concluded is written and every later write is refused", async () => {
    const { socket, rx } = await open(must(threads[1], "thread 1"), must(cookies[1], "cookie 1"));
    await propose(rx, socket, "s1");

    await send(rx, socket, "conclude", {}, "c1");
    expect(resultFrameOf(rx.list, "c1", "conclude")?.value.concluded).toBe(true);
    await rx.until((f) => hasEntry(f, "app.concluded"));
    await send(rx, socket, "conclude", {}, "c2");
    expect(resultFrameOf(rx.list, "c2", "conclude")?.value.concluded).toBe(true);

    expect(errorCode(await send(rx, socket, "submit", { input: "還有一件事" }, "s2"))).toBe("DialogueConcluded");
    expect(errorCode(await send(rx, socket, "btw", {}, "b1"))).toBe("DialogueConcluded");
    socket.close();

    const again = await open(must(threads[1], "thread 1"), must(cookies[1], "cookie 1"));
    expect(helloConclusion(again.rx.list)).toBe("concluded");
    expect(hasEntry(again.rx.list, "app.concluded")).toBe(true);
    expect(errorCode(await send(again.rx, again.socket, "submit", { input: "重新連線" }, "s3"))).toBe(
      "DialogueConcluded",
    );
    again.socket.close();
  }, 30_000);

  it("the proposal stays valid while the student keeps talking", async () => {
    const { socket, rx } = await open(must(threads[2], "thread 2"), must(cookies[2], "cookie 2"));
    await propose(rx, socket, "s1");
    const second = await open(must(threads[2], "thread 2"), must(cookies[2], "cookie 2"));
    expect(helloConclusion(second.rx.list)).toBe("proposed");
    second.socket.close();
    expect((await submitWhenIdle(rx, socket, "等等，我還有理由", "s2"))?.type === "response").toBe(true);
    await rx.until((f) => latestView(f)?.entries.at(-1)?.kind !== "pi.user");

    await send(rx, socket, "conclude", {}, "c1");
    expect(resultFrameOf(rx.list, "c1", "conclude")?.value.concluded).toBe(true);
    expect(errorCode(await submitWhenIdle(rx, socket, "還有一件事", "s3"))).toBe("DialogueConcluded");
    socket.close();
  }, 30_000);

  it("the teacher's live board shows a student as concluded after the end, but not after a proposal alone", async () => {
    const studentOf = async (index: number) => {
      const response = await call(`/api/activities/${liveActivityId}/live`, { headers: { Cookie: teacherCookie } });
      const id = threads[index]?.split(":")[1];
      return rows(field(await response.json(), "students")).find((student) => str(student, "id") === id);
    };
    const { socket, rx } = await open(must(threads[3], "thread 3"), must(cookies[3], "cookie 3"));
    await propose(rx, socket, "s1");
    await expect.poll(async () => field(await studentOf(3), "rounds"), { timeout: 15_000, interval: 500 }).toBe(1);
    await new Promise((resolve) => setTimeout(resolve, 5_000));
    expect(field(await studentOf(3), "status")).not.toBe("concluded");
    expect(field(await studentOf(3), "concludedAt")).toBeNull();
    await expect
      .poll(async () => field(await studentOf(3), "conclusionProposed"), { timeout: 15_000, interval: 500 })
      .toBe(true);
    expect(field(await studentOf(0), "conclusionProposed")).toBe(false);

    await send(rx, socket, "conclude", {}, "c1");
    expect(resultFrameOf(rx.list, "c1", "conclude")?.value.concluded).toBe(true);
    await expect
      .poll(async () => field(await studentOf(3), "status"), { timeout: 15_000, interval: 500 })
      .toBe("concluded");
    expect(field(await studentOf(3), "concludedAt")).toEqual(expect.any(String));
    expect(field(await studentOf(0), "status")).not.toBe("concluded");
    socket.close();
  }, 60_000);

  it("#704: a thread projected before conclusion events existed is rescanned and shows as concluded", async () => {
    const participantId = must(threads[3]?.split(":")[1], "participant 3");
    const studentOf = async () => {
      const response = await call(`/api/activities/${liveActivityId}/live`, { headers: { Cookie: teacherCookie } });
      return rows(field(await response.json(), "students")).find((student) => str(student, "id") === participantId);
    };
    await expect
      .poll(async () => field(await studentOf(), "status"), { timeout: 15_000, interval: 500 })
      .toBe("concluded");
    const scope = { aid: liveActivityId, pid: participantId };
    await run(
      env.DB,
      `DELETE FROM chat_turn_events
       WHERE activity_id = $aid AND participant_id = $pid AND kind IN ('concluded', 'conclusion_proposed')`,
      scope,
    );
    await run(
      env.DB,
      "UPDATE chat_projection_checkpoints SET projector_version = 1 WHERE activity_id = $aid AND participant_id = $pid",
      scope,
    );
    expect(field(await studentOf(), "status")).not.toBe("concluded");

    await expect
      .poll(async () => field(await studentOf(), "status"), { timeout: 15_000, interval: 500 })
      .toBe("concluded");
    expect(field(await studentOf(), "conclusionProposed")).toBe(true);
    expect(
      await all(
        env.DB,
        "SELECT projector_version FROM chat_projection_checkpoints WHERE activity_id = $aid AND participant_id = $pid",
        scope,
      ),
    ).toEqual([{ projector_version: 2 }]);
  }, 60_000);

  it("solo threads conclude and lock the same way", async () => {
    const { socket, rx } = await open(soloThread, soloCookie);
    await propose(rx, socket, "s1");
    await send(rx, socket, "conclude", {}, "c1");
    expect(resultFrameOf(rx.list, "c1", "conclude")?.value.concluded).toBe(true);
    expect(errorCode(await send(rx, socket, "submit", { input: "還有一件事" }, "s2"))).toBe("DialogueConcluded");
    socket.close();
  }, 30_000);
});
