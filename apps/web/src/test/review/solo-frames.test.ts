import { EventEmitter } from "node:events";
import { wsRequest } from "@socrates/contract";
import { expect, test } from "vitest";
import { watchDialogueFrames } from "../../../e2e/utils/dialogue";

const question = "Which choice is fair?";
const request = (input: string) => ({ payload: JSON.stringify(wsRequest("m", "submit", { input })) });

function open(page: EventEmitter, endpoint = "solo-chat") {
  const socket = Object.assign(new EventEmitter(), { url: () => `ws://localhost/agents/${endpoint}/thread` });
  page.emit("websocket", socket);
  return socket;
}

test.each(["firefox", "chromium", "webkit"] as const)("matches the submitted text as observed by %s", (engine) => {
  const page = new EventEmitter();
  const counter = watchDialogueFrames(page, "我", engine);
  const socket = open(page);
  socket.emit("framesent", request("\u00e6\u0088\u0091"));
  socket.emit("framereceived", { payload: "partial" });
  expect(counter.received()).toBe(engine === "firefox" ? 1 : 0);
  socket.emit("framesent", request("你"));
  socket.emit("framereceived", { payload: "another reply" });
  expect(counter.received()).toBe(engine === "firefox" ? 1 : 0);
  socket.emit("framesent", request("我"));
  socket.emit("framereceived", { payload: "partial" });
  expect(counter.received()).toBe(1);
});

test("counts the reply on the connection that submitted after reconnecting", () => {
  const page = new EventEmitter();
  const counter = watchDialogueFrames(page, question, "chromium");
  const initial = open(page);
  initial.emit("close");
  const current = open(page);
  current.emit("framesent", request(question));
  for (let index = 0; index < 4; index++) current.emit("framereceived", { payload: "reply" });
  expect(counter.received()).toBe(4);
});

test("setup, unrelated messages and other sockets cannot satisfy the four-frame assertion", () => {
  const page = new EventEmitter();
  const counter = watchDialogueFrames(page, question, "chromium");
  const current = open(page);
  current.emit("framereceived", { payload: "welcome" });
  current.emit("framesent", request("A different question"));
  current.emit("framereceived", { payload: "other reply" });
  expect(counter.received()).toBe(0);
  current.emit("framesent", request(question));
  current.emit("framereceived", { payload: "reply" });
  const unrelated = open(page, "chat");
  unrelated.emit("framesent", request(question));
  for (let index = 0; index < 4; index++) unrelated.emit("framereceived", { payload: "unrelated" });
  expect(counter.received()).toBe(1);
  current.emit("framesent", request("Another question"));
  current.emit("framereceived", { payload: "next reply" });
  expect(counter.received()).toBe(1);
});

test("a resubmission starts a new count and ignores late frames from the earlier socket", () => {
  const page = new EventEmitter();
  const counter = watchDialogueFrames(page, question, "chromium");
  const first = open(page);
  first.emit("framesent", request(question));
  first.emit("framereceived", { payload: "partial" });
  const next = open(page);
  next.emit("framesent", request(question));
  first.emit("framereceived", { payload: "late" });
  expect(counter.received()).toBe(0);
  for (let index = 0; index < 3; index++) next.emit("framereceived", { payload: "partial" });
  expect(counter.received()).toBe(3);
});
