import { lazy, Suspense } from "react";
import { waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LazyBoundary } from "@/components/AppShell";
import { render } from "@testing-library/react";

const BrokenChunk = lazy(() => Promise.reject(new Error("chunk fetch failed")));
const WorkingChunk = lazy(() => Promise.resolve({ default: () => <span data-testid="loaded">loaded</span> }));

describe("LazyBoundary", () => {
  it("keeps the surrounding route content mounted when a lazy chunk import rejects", async () => {
    render(
      <div>
        <span data-testid="route">route content</span>
        <LazyBoundary>
          <Suspense fallback={null}>
            <BrokenChunk />
          </Suspense>
        </LazyBoundary>
      </div>,
    );
    await waitFor(() => expect(document.querySelector("[data-testid=loaded]")).toBeNull());
    expect(document.querySelector("[data-testid=route]")).not.toBeNull();
  });

  it("renders the lazy subtree once the chunk import resolves", async () => {
    render(
      <LazyBoundary>
        <Suspense fallback={null}>
          <WorkingChunk />
        </Suspense>
      </LazyBoundary>,
    );
    await waitFor(() => expect(document.querySelector("[data-testid=loaded]")).not.toBeNull());
  });
});
