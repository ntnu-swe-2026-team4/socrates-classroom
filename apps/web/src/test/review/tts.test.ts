import { afterEach, expect, test, vi } from "vitest";
import { tts } from "@/api/voice";
import { contractFetch } from "../helpers";

afterEach(() => {
  vi.unstubAllGlobals();
});

test("F07: an aborted synthesis request rejects without returning bytes", async () => {
  const controller = new AbortController();
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch((_input: RequestInfo | URL, init?: RequestInit) => {
        const signal = init?.signal ?? (_input instanceof Request ? _input.signal : undefined);
        return new Promise<Response>((_resolve, reject) => {
          if (signal instanceof AbortSignal) {
            signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")), { once: true });
            if (signal.aborted) reject(new DOMException("aborted", "AbortError"));
          }
        });
      }),
    ),
  );
  const settled = tts("A reply", controller.signal).then(
    () => "ended",
    (error: unknown) => (error instanceof DOMException ? error.name : "failed"),
  );
  controller.abort();
  expect(await settled).toBe("AbortError");
});

test("the transport hands the synthesized bytes to the audio player", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async () => new Response(new Uint8Array([1, 2, 3]), { headers: { "Content-Type": "audio/mpeg" } })),
    ),
  );
  const bytes = await tts("A reply");
  expect(bytes).toBeInstanceOf(ArrayBuffer);
  expect(bytes.byteLength).toBe(3);
});

test("a failed synthesis surfaces the API error code", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(
        async () =>
          new Response(JSON.stringify({ code: "rate_limited", message: "too fast" }), {
            status: 429,
            headers: { "Content-Type": "application/json" },
          }),
      ),
    ),
  );
  await expect(tts("A reply")).rejects.toMatchObject({ code: "rate_limited" });
});
