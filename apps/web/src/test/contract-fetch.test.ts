import { afterEach, describe, expect, test, vi } from "vitest";
import { assertNoMockDrifts, contractFetch, takeMockDrifts, validateMockResponse } from "./helpers";

const userBody = { id: "u1", name: "小明", isAdmin: false, emailVerified: false, isAnonymous: false };
const topic = { id: "t_1", title: "T", statement: "S", prompts: [], axes: [], classroomId: null };
const invite = {
  token: "tok_1",
  activityId: "a_1",
  classroomName: "班",
  topic,
  status: "active",
  finishedAt: null,
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

async function expectDrift(run: () => Promise<unknown>, pattern: RegExp): Promise<void> {
  await expect(run()).rejects.toThrow(pattern);
  const drifts = takeMockDrifts();
  expect(drifts).toHaveLength(1);
  const record = drifts[0];
  if (record === undefined) throw new Error("missing drift record");
  expect(
    `mock ${record.method.toUpperCase()} ${record.path} -> ${record.status} drifted from the HTTP contract: ${record.detail}`,
  ).toMatch(pattern);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("validateMockResponse", () => {
  test("passes a contract-valid response through with its body still readable", async () => {
    const response = jsonResponse(userBody);
    const validated = await validateMockResponse("/api/me", {}, response);
    expect(validated).toBe(response);
    expect(await validated.json()).toEqual(userBody);
  });

  test("turns red when a mock field drifts from the contract schema", async () => {
    const drifted = { id: "u1", name: "小明", isAdmin: false };
    await expectDrift(
      () => validateMockResponse("/api/me", {}, jsonResponse(drifted)),
      /mock GET \/api\/me -> 200 drifted from the HTTP contract.*route \/me.*emailVerified/s,
    );
    await expectDrift(
      () => validateMockResponse("/api/me", {}, jsonResponse({ ...userBody, isAdmin: "yes" })),
      /drifted from the HTTP contract.*isAdmin/s,
    );
  });

  test("matches param routes and strips the query string", async () => {
    await expectDrift(
      () => validateMockResponse("/api/invites/tok_1?scope=preview", {}, jsonResponse({})),
      /route \/invites\/\{token\}/s,
    );
    const valid = await validateMockResponse("/api/invites/tok_1?scope=preview", {}, jsonResponse(invite));
    expect(valid).toBeTruthy();
  });

  test("validates undeclared error statuses against the shared error envelope", async () => {
    await expect(
      validateMockResponse("/api/me", {}, jsonResponse({ message: "壞了", code: "internal_error" }, 500)),
    ).resolves.toBeTruthy();
    await expectDrift(
      () => validateMockResponse("/api/me", {}, jsonResponse({ code: "internal_error" }, 500)),
      /message/s,
    );
    await expectDrift(
      () => validateMockResponse("/api/me", {}, jsonResponse({ message: "壞了", code: "bogus_code" }, 500)),
      /code/s,
    );
  });

  test("rejects an undeclared success status instead of accepting the error envelope", async () => {
    await expectDrift(
      () =>
        validateMockResponse(
          "/api/activities/a_1/finish",
          { method: "POST" },
          jsonResponse({ message: "ok", code: "internal_error" }, 200),
        ),
      /does not declare status 200/s,
    );
  });

  test("rejects a request path that matches no contract route", async () => {
    await expectDrift(
      () => validateMockResponse("/api/nope", {}, jsonResponse({ ok: true })),
      /no contract route matches/s,
    );
  });

  test("accepts a schema-less declared status without a JSON body and rejects a JSON one", async () => {
    await expect(
      validateMockResponse("/api/me/avatar", { method: "DELETE" }, new Response(null, { status: 204 })),
    ).resolves.toBeTruthy();
    await expectDrift(
      () => validateMockResponse("/api/avatars/u1/0123456789abcdef", {}, jsonResponse({ ok: true })),
      /declares no JSON body/s,
    );
    await expectDrift(
      () => validateMockResponse("/api/me/avatar", { method: "DELETE" }, new Response("nope", { status: 500 })),
      /declares a JSON schema/s,
    );
  });

  test("rejects a JSON content type whose body is not valid JSON", async () => {
    const response = new Response("{not json", { status: 200, headers: { "Content-Type": "application/json" } });
    await expectDrift(() => validateMockResponse("/api/me", {}, response), /not valid JSON/s);
  });

  test("reports an already-consumed response body distinctly from malformed JSON", async () => {
    const response = jsonResponse(userBody);
    await response.json();
    await expectDrift(() => validateMockResponse("/api/me", {}, response), /already consumed/s);
  });

  test("rejects a JSON-schema status answered without a JSON content type", async () => {
    await expectDrift(
      () => validateMockResponse("/api/me", {}, new Response("ok", { status: 200 })),
      /declares a JSON schema/s,
    );
  });
});

describe("contractFetch", () => {
  test("passes the original fetch arguments through and validates the response", async () => {
    const seen: Array<[RequestInfo | URL, RequestInit | undefined]> = [];
    vi.stubGlobal(
      "fetch",
      contractFetch((input, init) => {
        seen.push([input, init]);
        return jsonResponse(userBody);
      }),
    );
    const response = await fetch("http://localhost/api/me?verbose=1", { method: "GET", credentials: "include" });
    expect(await response.json()).toEqual(userBody);
    expect(seen).toEqual([["http://localhost/api/me?verbose=1", expect.objectContaining({ method: "GET" })]]);
  });

  test("a drifted handler response rejects the fetch call itself", async () => {
    vi.stubGlobal(
      "fetch",
      contractFetch(() => jsonResponse({ id: "u1", name: "小明" })),
    );
    await expectDrift(() => fetch("/api/me"), /drifted from the HTTP contract/s);
  });

  test("records every drift even when the code under test swallows the rejection", async () => {
    vi.stubGlobal(
      "fetch",
      contractFetch((input) =>
        String(input).includes("/api/me")
          ? jsonResponse({ id: "u1", name: "小明" })
          : jsonResponse({ code: "not_found" }, 404),
      ),
    );
    await fetch("/api/me").catch(() => undefined);
    await fetch("/api/notifications").catch(() => undefined);
    expect(() => assertNoMockDrifts()).toThrow(
      /rejected 2 response.*GET \/api\/me -> 200.*emailVerified.*GET \/api\/notifications -> 404.*message/s,
    );
    expect(takeMockDrifts()).toEqual([]);
  });

  test("passes non-API asset requests through without contract validation", async () => {
    vi.stubGlobal(
      "fetch",
      contractFetch(() => new Response(new Uint8Array([1, 2, 3]))),
    );
    const response = await fetch("/socrates.glb");
    expect(response.headers.get("content-type")).toBeNull();
    expect((await response.arrayBuffer()).byteLength).toBe(3);
  });

  test("passes unrelated non-API paths through without validation", async () => {
    vi.stubGlobal(
      "fetch",
      contractFetch(() => new Response(new Uint8Array([4, 5]))),
    );
    const response = await fetch("/not-an-api");
    expect((await response.arrayBuffer()).byteLength).toBe(2);
  });

  test("rejects API-shaped paths outside the exact /api prefix", async () => {
    vi.stubGlobal(
      "fetch",
      contractFetch(() => jsonResponse(userBody)),
    );
    await expectDrift(() => fetch("/apiv1/me"), /no contract route matches/s);
  });

  test("validates contract route paths even without the /api prefix", async () => {
    vi.stubGlobal(
      "fetch",
      contractFetch(() => jsonResponse({ id: "u1", name: "小明" })),
    );
    await expectDrift(() => fetch("/me"), /drifted from the HTTP contract.*emailVerified/s);
  });
});
