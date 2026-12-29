import "./lib/zodJitless";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRouter, RouterProvider } from "@tanstack/react-router";
import "@fontsource-variable/noto-sans-tc";
import "@fontsource-variable/fraunces";
import "./assets/gensen/index.css";
import "./index.css";
import { installViewportRecovery } from "./lib/viewportRecovery";
import { routeTree } from "./routeTree.gen";

const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false, refetchOnReconnect: false, staleTime: 30_000, retry: 1 } },
});

const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPreload: "intent",
  defaultPreloadStaleTime: 0,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }

  interface HistoryState {
    soloQuestion?: { text: string; operationId: string; voiceMode?: boolean };
  }
}

const root = document.getElementById("root");
if (root === null) throw new Error("#root is missing — index.html does not contain the app mount point");

installViewportRecovery();

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
