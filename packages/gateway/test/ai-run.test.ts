import { describe, expect, it } from "vitest";
import type { Ai } from "@cloudflare/workers-types";
import { aiRunOf } from "@socrates/gateway/ai-run";

// Same proxy fixture as the workerd suite's fakeAiOf: fixtures declare only the
// capability under test and the rest stays undefined.
function fakeAiOf(fields: Record<string, unknown>): Ai {
  return new Proxy({} as Ai, {
    get(_target, prop: string | symbol) {
      if (typeof prop !== "string") return undefined;
      return fields[prop];
    },
    has(_target, prop: string | symbol) {
      return typeof prop === "string" && prop in fields;
    },
  });
}

interface BindingState {
  closed: boolean;
}

function bindingRun(this: BindingState, model: string, inputs: Record<string, unknown>) {
  if (this.closed !== false) throw new TypeError("binding state unreachable");
  return { model, inputs };
}

describe("aiRunOf (voice/classifier binding seam)", () => {
  it("calls run with the binding as receiver, keeping this-dependent state reachable", async () => {
    const run = aiRunOf(fakeAiOf({ closed: false, run: bindingRun }));
    expect(await run("@cf/test/clef-flash", { state: { latest: "幫我寫 python" } })).toEqual({
      model: "@cf/test/clef-flash",
      inputs: { state: { latest: "幫我寫 python" } },
    });
  });
});
