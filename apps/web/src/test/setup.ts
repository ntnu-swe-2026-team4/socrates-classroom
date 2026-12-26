import { afterEach } from "vitest";
import { assertNoMockDrifts } from "./helpers";

afterEach(() => {
  assertNoMockDrifts();
});
