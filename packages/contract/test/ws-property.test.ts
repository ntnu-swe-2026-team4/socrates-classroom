import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { CONCLUSION_KINDS } from "../src/conclusion";
import {
  WS_ERROR_CODES,
  parseServerMessage,
  parseWsRequest,
  SOCRATES_WS_PROTOCOL,
  type WsMethod,
  WsMethods,
  WsRequestFrameSchema,
} from "../src/ws";

const RUNS = 200;

const idArb = fc.string({ minLength: 1, maxLength: 20 });
const entryIdArb = fc.integer({ min: -1_000_000, max: 1_000_000 });
const sessionArb = fc.string({ minLength: 1, maxLength: 20 });

// WS method params: valid values of each WsMethods[m].params schema.
const paramsArb = fc.oneof(
  // submit: trim().min(1).max(2000)
  fc
    .record({
      input: fc
        .string({ maxLength: 120 })
        .map((value) => value.trim())
        .filter((value) => value.length >= 1),
      operationId: fc.option(sessionArb, { nil: undefined }),
    })
    .map((params) => Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined))),
  // entries
  fc
    .record({
      query: fc.record({
        minEntryId: fc.option(entryIdArb, { nil: undefined }),
        maxEntryId: fc.option(entryIdArb, { nil: undefined }),
        order: fc.option(fc.constantFrom("ascending", "descending"), { nil: undefined }),
      }),
      limit: fc.integer({ min: 1, max: 100 }),
    })
    .map(({ query, limit }) => ({
      query: Object.fromEntries(Object.entries(query).filter(([, value]) => value !== undefined)),
      limit,
    })),
  // btw
  fc
    .record({ session: fc.option(sessionArb, { nil: undefined }) })
    .map((params) => Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined))),
  // abort
  fc.constant({}),
  // watch
  fc
    .record({ from: fc.option(entryIdArb, { nil: undefined }) })
    .map((params) => Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined))),
);

const requestFrameArb = fc
  .record({
    id: idArb,
    method: fc.constantFrom(...(Object.keys(WsMethods) as WsMethod[])),
    params: paramsArb,
  })
  // pair the params with the matching method
  .chain(({ id, method }) => {
    const paramsFor = {
      submit: fc.oneof(
        fc
          .record({
            input: fc
              .string({ maxLength: 120 })
              .map((value) => value.trim())
              .filter((value) => value.length >= 1),
            operationId: fc.option(sessionArb, { nil: undefined }),
          })
          .map((params) => Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined))),
      ),
      entries: fc.record({
        query: fc
          .record({
            minEntryId: fc.option(entryIdArb, { nil: undefined }),
            maxEntryId: fc.option(entryIdArb, { nil: undefined }),
            order: fc.option(fc.constantFrom("ascending", "descending"), { nil: undefined }),
          })
          .map((query) => Object.fromEntries(Object.entries(query).filter(([, value]) => value !== undefined))),
        limit: fc.integer({ min: 1, max: 100 }),
      }),
      btw: fc
        .record({ session: fc.option(sessionArb, { nil: undefined }) })
        .map((params) => Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined))),
      abort: fc.constant({}),
      conclude: fc.constant({}),
      watch: fc
        .record({ from: fc.option(entryIdArb, { nil: undefined }) })
        .map((params) => Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined))),
    } as const;
    return fc.record({ id: fc.constant(id), method: fc.constant(method), params: paramsFor[method] });
  });

const entryRecordArb = fc.record({
  id: entryIdArb,
  kind: fc.string({ minLength: 1, maxLength: 12 }),
  conversationId: fc.string({ minLength: 1, maxLength: 12 }),
});

const entriesValueArb = fc
  .record({
    items: fc.array(entryRecordArb, { maxLength: 5 }),
    next: fc.option(fc.oneof(fc.string({ maxLength: 12 }), fc.integer()), { nil: undefined }),
  })
  .map((page) => Object.fromEntries(Object.entries(page).filter(([, value]) => value !== undefined)));

const conversationViewArb = fc.record({
  entries: fc.array(entryRecordArb, { maxLength: 5 }),
  before: fc.option(entryIdArb, { nil: undefined }),
});

const opArb = fc.oneof(
  fc.tuple(fc.constant("r"), fc.jsonValue()),
  fc.tuple(fc.constant("s"), fc.array(fc.integer({ min: 0, max: 20 }), { minLength: 1, maxLength: 3 }), fc.jsonValue()),
  fc.tuple(fc.constant("d"), fc.array(fc.integer({ min: 0, max: 20 }), { minLength: 1, maxLength: 3 })),
);

const errorCodes: string[] = [...WS_ERROR_CODES];

const serverMessageArb = fc.oneof(
  // ok responses, per method value shape
  fc.record({
    type: fc.constant("response"),
    id: idArb,
    ok: fc.constant(true),
    method: fc.constant("submit"),
    value: fc.record({ operationId: sessionArb, session: sessionArb }),
  }),
  fc.record({
    type: fc.constant("response"),
    id: idArb,
    ok: fc.constant(true),
    method: fc.constant("entries"),
    value: entriesValueArb,
  }),
  fc.record({
    type: fc.constant("response"),
    id: idArb,
    ok: fc.constant(true),
    method: fc.constant("btw"),
    value: fc.record({ session: sessionArb }),
  }),
  fc.record({
    type: fc.constant("response"),
    id: idArb,
    ok: fc.constant(true),
    method: fc.constant("abort"),
    value: fc.record({ aborted: fc.boolean() }),
  }),
  fc.record({
    type: fc.constant("response"),
    id: idArb,
    ok: fc.constant(true),
    method: fc.constant("watch"),
    value: fc.constant(null),
  }),
  // error response
  fc.record({
    type: fc.constant("response"),
    id: idArb,
    ok: fc.constant(false),
    error: fc.record({ code: fc.constantFrom(...errorCodes), message: fc.string({ maxLength: 40 }) }),
  }),
  // events
  fc.record({
    type: fc.constant("event"),
    event: fc.constant("hello"),
    protocol: fc.constant(SOCRATES_WS_PROTOCOL),
    conclusion: fc.constantFrom(...CONCLUSION_KINDS),
    tools: fc.array(
      fc.record({ name: fc.string({ minLength: 1, maxLength: 12 }), description: fc.string({ maxLength: 40 }) }),
      {
        maxLength: 3,
      },
    ),
  }),
  fc.record({
    type: fc.constant("event"),
    event: fc.constant("view"),
    seq: fc.nat(1000),
    cursor: fc.nat(1000),
    view: conversationViewArb,
  }),
  fc.tuple(fc.nat(1000), fc.integer({ min: 1, max: 50 }), fc.nat(1000)).map(([from, width, cursor]) => ({
    type: "event",
    event: "ops",
    from,
    to: from + width,
    cursor,
    ops: fc.sample(opArb, 1).filter((op) => op !== undefined),
  })),
  fc.record({
    type: fc.constant("event"),
    event: fc.constant("settled"),
    operationId: sessionArb,
    session: sessionArb,
    outcome: fc.oneof(
      fc.record({ status: fc.constant("done"), text: fc.string({ maxLength: 40 }) }),
      fc.record({ status: fc.constant("unanswered"), reason: fc.string({ maxLength: 40 }) }),
      fc.record({ status: fc.constant("aborted") }),
    ),
  }),
  fc.record({ type: fc.constant("event"), event: fc.constant("run_failed"), code: fc.constant("llm_unavailable") }),
  fc.record({
    type: fc.constant("event"),
    event: fc.constant("protocol_error"),
    message: fc.string({ maxLength: 40 }),
  }),
);

describe("WS v2 frame properties", () => {
  it("request frames: JSON wire round-trip through parseWsRequest is lossless", () => {
    fc.assert(
      fc.property(requestFrameArb, (frame) => {
        const wire = JSON.stringify(frame);
        // The reference is what the JSON wire itself carries: JSON.stringify
        // collapses -0 to 0 (and similar edge cases), which is wire-level
        // loss, not parser loss.
        const wireValue = JSON.parse(wire);
        const result = parseWsRequest(wire);
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        expect(result.request).toEqual(wireValue);
        // parse the wire value again through the raw schema: identical
        expect(WsRequestFrameSchema.parse(wireValue)).toEqual(wireValue);
      }),
      { numRuns: RUNS },
    );
  });

  it("unknown methods are classified as unknown_method, not invalid_params", () => {
    const methods = new Set(Object.keys(WsMethods));
    fc.assert(
      fc.property(
        idArb,
        fc.string({ minLength: 1, maxLength: 12 }).filter((method) => !methods.has(method)),
        (id, method) => {
          const result = parseWsRequest(JSON.stringify({ id, method, params: {} }));
          expect(result.ok).toBe(false);
          if (result.ok) return;
          expect(result.issue).toEqual({ kind: "unknown_method", id, method });
        },
      ),
      { numRuns: 100 },
    );
  });

  it("known methods with bad params are classified as invalid_params with the original id", () => {
    fc.assert(
      fc.property(idArb, (id) => {
        for (const wire of [
          JSON.stringify({ id, method: "submit", params: { input: "   " } }),
          JSON.stringify({ id, method: "submit", params: { input: "" } }),
          JSON.stringify({ id, method: "entries", params: { query: {}, limit: 0 } }),
          JSON.stringify({ id, method: "entries", params: { query: {}, limit: 101 } }),
        ]) {
          const result = parseWsRequest(wire);
          expect(result.ok).toBe(false);
          if (result.ok) continue;
          expect(result.issue.kind).toBe("invalid_params");
          if (result.issue.kind === "invalid_params") expect(result.issue.id).toBe(id);
        }
      }),
      { numRuns: 100 },
    );
  });

  it("malformed frames (non-object, missing id/method, invalid JSON) never parse", () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.integer(),
          fc.string({ maxLength: 20 }),
          fc.constant(null),
          fc.array(fc.jsonValue(), { maxLength: 3 }),
        ),
        (value) => {
          expect(parseWsRequest(JSON.stringify(value)).ok).toBe(false);
        },
      ),
      { numRuns: 100 },
    );
    expect(parseWsRequest("not json").ok).toBe(false);
    expect(parseWsRequest(JSON.stringify({ method: "abort", params: {} })).ok).toBe(false);
    expect(parseWsRequest(JSON.stringify({ id: "", method: "abort", params: {} })).ok).toBe(false);
  });

  it("server messages: JSON wire round-trip through parseServerMessage is lossless", () => {
    fc.assert(
      fc.property(serverMessageArb, (message) => {
        const wire = JSON.stringify(message);
        // The reference is what the JSON wire itself carries: JSON.stringify
        // collapses -0 to 0 (and similar edge cases), which is wire-level
        // loss, not parser loss.
        const wireValue = JSON.parse(wire);
        const parsed = parseServerMessage(wire);
        expect(parsed).toEqual(wireValue);
        expect(parseServerMessage(JSON.stringify(parsed))).toEqual(parsed);
      }),
      { numRuns: RUNS },
    );
  });

  it("non-object server payloads and non-empty ops ranges are enforced", () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.integer(),
          fc.string({ maxLength: 20 }),
          fc.constant(null),
          fc.array(fc.jsonValue(), { maxLength: 3 }),
        ),
        (value) => {
          expect(parseServerMessage(JSON.stringify(value))).toBeNull();
        },
      ),
      { numRuns: 100 },
    );
    // to <= from is illegal on the ops event
    fc.assert(
      fc.property(fc.nat(1000), fc.integer({ min: -50, max: 0 }), fc.nat(1000), (from, delta, cursor) => {
        const message = { type: "event", event: "ops", from, to: from + delta, cursor, ops: [] };
        expect(parseServerMessage(JSON.stringify(message))).toBeNull();
      }),
      { numRuns: 100 },
    );
    // a hello event with any other protocol string is rejected
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 20 }).filter((protocol) => protocol !== SOCRATES_WS_PROTOCOL),
        fc.array(fc.record({ name: fc.string(), description: fc.string() }), { maxLength: 2 }),
        (protocol, tools) => {
          expect(parseServerMessage(JSON.stringify({ type: "event", event: "hello", protocol, tools }))).toBeNull();
        },
      ),
      { numRuns: 100 },
    );
  });
});
