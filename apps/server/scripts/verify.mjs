#!/usr/bin/env node
import { readFileSync } from "node:fs";
import WebSocket from "ws";
import { verifyDemo } from "../src/demo-drive.ts";

const BASE = (process.env.SEED_BASE ?? "http://localhost:5173").replace(/\/$/, "");

function readFileOrNull(name) {
  try {
    return readFileSync(new URL(name, import.meta.url), "utf8");
  } catch {}
  return null;
}

function parseToken(text) {
  const line = text.split("\n").find((l) => /^SEED_TOKEN=/.test(l));
  return (
    line
      ?.slice("SEED_TOKEN=".length)
      .trim()
      .replace(/^["']|["']$/g, "") || ""
  );
}

const devVarsText = readFileOrNull("../../web/.dev.vars");
const TOKEN = devVarsText !== null ? parseToken(devVarsText) : (process.env.SEED_TOKEN ?? "");

const ports = {
  token: TOKEN,
  http: (path, init) => fetch(`${BASE}${path}`, init),
  connect: (path, cookie) =>
    new Promise((resolve, reject) => {
      const url = new URL(path, BASE);
      url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
      const socket = new WebSocket(url, ["socrates.v2"], { headers: { Cookie: cookie } });
      socket.on("error", reject);
      socket.on("open", () => {
        socket.removeListener("error", reject);
        resolve({
          send: (text) => socket.send(text),
          close: () => socket.close(),
          onMessage: (listener) => socket.on("message", (data) => listener(String(data))),
          onClose: (listener) => socket.on("close", () => listener()),
        });
      });
    }),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

let result;
try {
  result = await verifyDemo(ports);
} catch (error) {
  if (error instanceof Error && error.cause?.code === "ECONNREFUSED") {
    console.error(`連不上 ${BASE}——server 未啟動`);
  } else {
    console.error("verify 中斷：", error instanceof Error ? error.message : error);
  }
  process.exit(1);
}

for (const step of result.steps) {
  const mark = step.ok ? "OK " : "NG ";
  console.log(`${mark}${step.name} — ${step.detail}`);
}
if (result.ok) {
  console.log("OK");
} else {
  console.error("verify 失敗：上述 NG 步驟需先排除（對正式站先跑 pnpm seed 重置 demo 環境）");
  process.exit(1);
}
