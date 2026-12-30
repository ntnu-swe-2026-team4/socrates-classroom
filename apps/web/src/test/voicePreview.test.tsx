import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { routeTree } from "@/routeTree.gen";
import { setLocale } from "@/i18n";
import { companion, getCompanion } from "@/lib/companion";
import { stopSpeech } from "@/lib/speech";
import { contractFetch } from "./helpers";

vi.mock("@/components/AppShell", () => ({ AppShell: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("@/components/ProviderKeys", () => ({
  ProviderKeys: () => <div data-testid="provider-keys" />,
}));

interface CapturedRequest {
  path: string;
  body: unknown;
  signal: AbortSignal;
}

const captured: CapturedRequest[] = [];
const gains: number[] = [];
let ttsGate: Promise<void> | null = null;
let ttsResponse: () => Response = () =>
  new Response(new ArrayBuffer(64), { status: 200, headers: { "Content-Type": "application/octet-stream" } });

interface FakeSourceNode {
  buffer: unknown;
  connect(): void;
  disconnect(): void;
  start(): void;
  stop(): void;
  onended: (() => void) | null;
}

class AudioContextDouble {
  state = "running";
  destination = {};
  resume = vi.fn(async () => {});
  close = vi.fn(async () => {});
  decodeAudioData = vi.fn(async () => ({ duration: 1 }));
  createBufferSource(): FakeSourceNode {
    const node: FakeSourceNode = {
      buffer: null,
      connect() {},
      disconnect() {},
      start() {
        setTimeout(() => node.onended?.(), 0);
      },
      stop() {},
      onended: null,
    };
    return node;
  }
  createAnalyser() {
    return {
      fftSize: 256,
      frequencyBinCount: 128,
      connect() {},
      disconnect() {},
      getByteTimeDomainData(data: Uint8Array) {
        data.fill(128);
      },
    };
  }
  createGain() {
    const gain = { gain: { value: 1 }, connect: () => gains.push(gain.gain.value), disconnect() {} };
    return gain;
  }
}

class HangingAudioContextDouble extends AudioContextDouble {
  override createBufferSource(): FakeSourceNode {
    return {
      buffer: null,
      connect() {},
      disconnect() {},
      start() {},
      stop() {},
      onended: null,
    };
  }
}

async function mountDialogueSettings() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ["/settings?section=dialogue"] }),
    context: { queryClient: client },
  });
  await router.load();
  const view = render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  await screen.findByText("Voice playback");
  return view;
}

beforeEach(() => {
  setLocale("en");
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("AudioContext", AudioContextDouble);
  vi.stubGlobal(
    "requestAnimationFrame",
    vi.fn(() => 1),
  );
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  captured.length = 0;
  gains.length = 0;
  ttsGate = null;
  ttsResponse = () =>
    new Response(new ArrayBuffer(64), { status: 200, headers: { "Content-Type": "application/octet-stream" } });
  vi.stubGlobal(
    "fetch",
    vi.fn(
      contractFetch(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = input instanceof Request ? input.url : String(input);
        const path = new URL(url, "http://localhost").pathname;
        if (path === "/api/tts") {
          const bodyText = input instanceof Request ? await input.clone().text() : String(init?.body);
          const signal = input instanceof Request ? input.signal : init?.signal;
          captured.push({
            path,
            body: JSON.parse(bodyText),
            signal: signal instanceof AbortSignal ? signal : new AbortController().signal,
          });
          if (ttsGate) await ttsGate;
          return ttsResponse();
        }
        if (path === "/api/me/preferences") return Response.json({ dialogueGuidance: "multiplist" });
        if (path === "/api/me") {
          return new Response(
            JSON.stringify({
              id: "teacher-1",
              name: "Teacher",
              canManageClasses: true,
              isAdmin: false,
              emailVerified: true,
              isAnonymous: false,
            }),
            { headers: { "Content-Type": "application/json" } },
          );
        }
        throw new Error(`Unexpected request: ${path}`);
      }),
    ),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
  companion.setVisible(true);
  companion.setMuted(false);
  companion.setVolume(0.8);
  companion.setVoiceStyle("elder");
});

const previewButton = () => screen.getByRole("button", { name: "Preview" });
const loadingButton = () => screen.getByRole("button", { name: "Loading preview" });
const stopButton = () => screen.getByRole("button", { name: "Stop preview" });

test("previewing plays the localized sample line with the selected voice style", async () => {
  companion.setVolume(0.3);
  await mountDialogueSettings();
  fireEvent.click(previewButton());
  await waitFor(() => expect(captured).toHaveLength(1));
  expect(captured[0]?.body).toEqual({
    text: "What is justice? Let us think about this question together.",
    lang: "en",
    voiceStyle: "elder",
  });
  await waitFor(() => expect(gains).toEqual([0.3]));
  await waitFor(() => expect(screen.getByRole("button", { name: "Preview" })).toBeTruthy());
  expect(screen.queryByRole("alert")).toBeNull();
});

test("previewing the natural style sends the natural voice style", async () => {
  await mountDialogueSettings();
  fireEvent.click(screen.getByRole("tab", { name: "Original" }));
  fireEvent.click(previewButton());
  await waitFor(() => expect(captured).toHaveLength(1));
  expect(captured[0]?.body).toMatchObject({ voiceStyle: "natural" });
});

test("the preview stays available while the reading voice is switched off", async () => {
  await mountDialogueSettings();
  fireEvent.click(screen.getByRole("switch", { name: "Read Socrates’ replies aloud" }));
  expect(getCompanion().muted).toBe(true);
  fireEvent.click(previewButton());
  await waitFor(() => expect(captured).toHaveLength(1));
  expect(captured[0]?.body).toMatchObject({ voiceStyle: "elder" });
  await waitFor(() => expect(previewButton()).toBeTruthy());
});

test("clicking again while previewing stops the sample and aborts the request", async () => {
  vi.stubGlobal("AudioContext", HangingAudioContextDouble);
  await mountDialogueSettings();
  fireEvent.click(previewButton());
  await waitFor(() => expect(stopButton()).toBeTruthy());
  fireEvent.click(stopButton());
  expect(captured[0]?.signal.aborted).toBe(true);
  expect(screen.queryByRole("button", { name: "Stop preview" })).toBeNull();
  await waitFor(() => expect(previewButton()).toBeTruthy());
});

test("switching the voice style while previewing stops the running sample", async () => {
  vi.stubGlobal("AudioContext", HangingAudioContextDouble);
  await mountDialogueSettings();
  fireEvent.click(previewButton());
  await waitFor(() => expect(stopButton()).toBeTruthy());
  fireEvent.click(screen.getByRole("tab", { name: "Original" }));
  expect(captured[0]?.signal.aborted).toBe(true);
  await waitFor(() => expect(previewButton()).toBeTruthy());
  expect(getCompanion().speakingSource).toBeNull();
});

test("the preview button reports a busy loading state while the request is in flight", async () => {
  vi.stubGlobal("AudioContext", HangingAudioContextDouble);
  await mountDialogueSettings();
  let release = () => {};
  ttsGate = new Promise<void>((resolve) => {
    release = resolve;
  });
  fireEvent.click(previewButton());
  await waitFor(() => expect(captured).toHaveLength(1));
  const loading = loadingButton();
  expect(loading.getAttribute("aria-busy")).toBe("true");
  expect(loading.getAttribute("aria-pressed")).toBe("true");
  expect(screen.queryByRole("button", { name: "Stop preview" })).toBeNull();
  fireEvent.click(loading);
  expect(captured[0]?.signal.aborted).toBe(true);
  await waitFor(() => expect(previewButton()).toBeTruthy());
  expect(screen.queryByRole("alert")).toBeNull();
  release();
  ttsGate = null;
});

test("the preview button switches from loading to playing once the audio starts", async () => {
  vi.stubGlobal("AudioContext", HangingAudioContextDouble);
  await mountDialogueSettings();
  let release = () => {};
  ttsGate = new Promise<void>((resolve) => {
    release = resolve;
  });
  fireEvent.click(previewButton());
  await waitFor(() => expect(loadingButton()).toBeTruthy());
  release();
  ttsGate = null;
  await waitFor(() => expect(stopButton()).toBeTruthy());
  expect(stopButton().getAttribute("aria-busy")).toBe("false");
  expect(getCompanion().speaking).toBe(true);
  fireEvent.click(stopButton());
  await waitFor(() => expect(previewButton()).toBeTruthy());
});

test("the companion speaking state and global stop cover the preview", async () => {
  vi.stubGlobal("AudioContext", HangingAudioContextDouble);
  await mountDialogueSettings();
  fireEvent.click(previewButton());
  await waitFor(() => expect(stopButton()).toBeTruthy());
  expect(getCompanion().speakingSource).toBe("preview");
  expect(getCompanion().speaking).toBe(true);
  await act(async () => {
    stopSpeech();
  });
  expect(captured[0]?.signal.aborted).toBe(true);
  await waitFor(() => expect(previewButton()).toBeTruthy());
  expect(getCompanion().speakingSource).toBeNull();
  expect(getCompanion().speaking).toBe(false);
  expect(screen.queryByRole("alert")).toBeNull();
});

test("unmounting the settings page aborts a running preview", async () => {
  vi.stubGlobal("AudioContext", HangingAudioContextDouble);
  const view = await mountDialogueSettings();
  fireEvent.click(previewButton());
  await waitFor(() => expect(stopButton()).toBeTruthy());
  expect(captured[0]?.signal.aborted).toBe(false);
  view.unmount();
  expect(captured[0]?.signal.aborted).toBe(true);
  expect(getCompanion().speakingSource).toBeNull();
});

test("a failed preview request reports the failure and recovers on the next click", async () => {
  await mountDialogueSettings();
  ttsResponse = () =>
    new Response(JSON.stringify({ code: "llm_unavailable", message: "upstream" }), {
      status: 502,
      headers: { "Content-Type": "application/json" },
    });
  fireEvent.click(previewButton());
  await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("Preview failed. Please try again later."));
  expect(previewButton()).toBeTruthy();
  captured.length = 0;
  ttsResponse = () =>
    new Response(new ArrayBuffer(64), { status: 200, headers: { "Content-Type": "application/octet-stream" } });
  fireEvent.click(previewButton());
  await waitFor(() => expect(captured).toHaveLength(1));
  await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
});
