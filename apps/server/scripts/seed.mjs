#!/usr/bin/env node
import { readFileSync } from "node:fs";
import WebSocket from "ws";
import { seedDemo } from "../src/demo-drive.ts";

const BASE = (process.env.SEED_BASE ?? "http://localhost:5173").replace(/\/$/, "");
const SKIP_DIALOGUES = process.argv.includes("--skip-dialogues");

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
const TOKEN =
  devVarsText !== null
    ? parseToken(devVarsText)
    : process.env.SEED_TOKEN ||
      parseToken(readFileOrNull("../../web/.env.local") ?? "") ||
      parseToken(readFileOrNull("../../web/.env") ?? "");
if (devVarsText !== null) console.log("SEED_TOKEN 來源：apps/web/.dev.vars（.env.local 已被遮蔽）");
if (!TOKEN) {
  console.error(
    devVarsText !== null
      ? "找不到 SEED_TOKEN：生效通道是 apps/web/.dev.vars，請在該檔補 SEED_TOKEN 行（此模式下 env 與 .env.local 都不會被 worker 讀取）"
      : "找不到 SEED_TOKEN：設環境變數，或在 apps/web/.env.local 設定（dev server 需重啟才會載入）",
  );
  process.exit(1);
}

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
  log: (message) => console.log(message),
};

try {
  if (SKIP_DIALOGUES) {
    const res = await ports.http("/api/dev/seed", {
      method: "POST",
      headers: { "x-seed-token": TOKEN },
    });
    if (!res.ok) {
      console.error(`seed 失敗：HTTP ${res.status}`, await res.text());
      process.exit(1);
    }
    console.log("fixture 已重置（僅 D1，不含對話與報告）。");
  } else {
    const result = await seedDemo(ports);
    console.log(
      `demo 環境已就緒：活動 ${result.activityId}，${result.spoken.length} 位學生完成對話（每人的 Socrates 回覆由真實管線生成），報告狀態：${result.reportStatus}。`,
    );
    console.log(`重新體驗請再跑一次 pnpm seed（會重置 demo 教室回初始狀態）；開 ${BASE}/dev/accounts 切換身分。`);
  }
} catch (error) {
  if (error instanceof Error && error.cause?.code === "ECONNREFUSED") {
    console.error(`連不上 ${BASE}——dev server 未啟動（pnpm dev）`);
  } else {
    console.error("seed 失敗：", error instanceof Error ? error.message : error);
  }
  process.exit(1);
}
