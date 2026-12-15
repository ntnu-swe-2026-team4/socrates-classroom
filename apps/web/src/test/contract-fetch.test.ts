import { afterEach, describe, expect, test, vi } from "vitest";
import { contractFetch, validateMockResponse } from "./helpers";

const userBody = { id: "u1", name: "小明", isAdmin: false, emailVerified: false };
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
    await expect(validateMockResponse("/api/me", {}, jsonResponse(drifted))).rejects.toThrow(
      /mock GET \/api\/me -> 200 drifted from the HTTP contract.*route \/me.*emailVerified/s,
    );
    await expect(validateMockResponse("/api/me", {}, jsonResponse({ ...userBody, isAdmin: "yes" }))).rejects.toThrow(
      /drifted from the HTTP contract.*isAdmin/s,
    );
  });

  test("matches param routes and strips the query string", async () => {
    await expect(validateMockResponse("/api/invites/tok_1?scope=preview", {}, jsonResponse({}))).rejects.toThrow(
      /route \/invites\/\{token\}/s,
    );
    const valid = await validateMockResponse("/api/invites/tok_1?scope=preview", {}, jsonResponse(invite));
    expect(valid).toBeTruthy();
  });

  test("validates undeclared statuses against the shared error envelope", async () => {
    await expect(
      validateMockResponse("/api/me", {}, jsonResponse({ message: "壞了", code: "internal_error" }, 500)),
    ).resolves.toBeTruthy();
    await expect(validateMockResponse("/api/me", {}, jsonResponse({ code: "internal_error" }, 500))).rejects.toThrow(
      /message/s,
    );
    await expect(
      validateMockResponse("/api/me", {}, jsonResponse({ message: "壞了", code: "bogus_code" }, 500)),
    ).rejects.toThrow(/code/s);
  });

  test("rejects a request path that matches no contract route", async () => {
    await expect(validateMockResponse("/api/nope", {}, jsonResponse({ ok: true }))).rejects.toThrow(
      /no contract route matches/s,
    );
  });

  test("accepts a schema-less declared status without a JSON body and rejects a JSON one", async () => {
    await expect(
      validateMockResponse("/api/me/avatar", { method: "DELETE" }, new Response(null, { status: 204 })),
    ).resolves.toBeTruthy();
    await expect(
      validateMockResponse("/api/avatars/u1/0123456789abcdef", {}, jsonResponse({ ok: true })),
    ).rejects.toThrow(/declares no JSON body/s);
    await expect(
      validateMockResponse("/api/me/avatar", { method: "DELETE" }, new Response("nope", { status: 500 })),
    ).rejects.toThrow(/declares a JSON schema/s);
  });

  test("rejects a JSON content type whose body is not valid JSON", async () => {
    const response = new Response("{not json", { status: 200, headers: { "Content-Type": "application/json" } });
    await expect(validateMockResponse("/api/me", {}, response)).rejects.toThrow(/not valid JSON/s);
  });

  test("rejects a JSON-schema status answered without a JSON content type", async () => {
    await expect(validateMockResponse("/api/me", {}, new Response("ok", { status: 200 }))).rejects.toThrow(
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
    await expect(fetch("/api/me")).rejects.toThrow(/drifted from the HTTP contract/s);
  });
});
