import { describe, expect, it } from "vitest";
import {
  D1_LIMIT_BYTES,
  STORAGE_CRITICAL_RATIO,
  STORAGE_WARNING_RATIO,
  storageHealthOf,
  storageStateOf,
} from "@socrates/lib/storage-health";

function rawOf(options: { columnNames: true }): Promise<[string[], ...unknown[]]>;
function rawOf(options?: { columnNames?: false }): Promise<unknown[]>;
async function rawOf(_options?: { columnNames?: boolean }): Promise<unknown[]> {
  return [];
}

function metaOf(overrides: Record<string, unknown>): D1Meta & Record<string, unknown> {
  return {
    duration: 0,
    size_after: 0,
    rows_read: 0,
    rows_written: 0,
    last_row_id: 0,
    changed_db: false,
    changes: 0,
    ...overrides,
  };
}

function dbOf(statement: D1PreparedStatement): D1Database {
  const db: D1Database = {
    prepare: () => statement,
    batch: async () => [],
    exec: async () => ({ count: 0, duration: 0 }),
    withSession: () => ({
      prepare: (query) => db.prepare(query),
      batch: (statements) => db.batch(statements),
      getBookmark: () => null,
    }),
    dump: async () => new ArrayBuffer(0),
  };
  return db;
}

function probeDbWithMeta(meta: D1Meta & Record<string, unknown>): D1Database {
  const statement: D1PreparedStatement = {
    bind: () => statement,
    first: async () => null,
    run: async () => ({ results: [], meta, success: true }),
    all: async () => ({ results: [], meta, success: true }),
    raw: rawOf,
  };
  return dbOf(statement);
}

function failingDb(): D1Database {
  const statement: D1PreparedStatement = {
    bind: () => statement,
    first: async () => null,
    run: async () => {
      throw new Error("D1 unavailable");
    },
    all: async () => {
      throw new Error("D1 unavailable");
    },
    raw: rawOf,
  };
  return dbOf(statement);
}

describe("storageStateOf (D1 size trigger bands)", () => {
  it("stays ok below the warning band", () => {
    expect(storageStateOf(0, D1_LIMIT_BYTES)).toBe("ok");
    expect(storageStateOf(D1_LIMIT_BYTES * (STORAGE_WARNING_RATIO - 0.01), D1_LIMIT_BYTES)).toBe("ok");
  });

  it("flips to warning at the warning band, boundary inclusive", () => {
    expect(storageStateOf(D1_LIMIT_BYTES * STORAGE_WARNING_RATIO, D1_LIMIT_BYTES)).toBe("warning");
    expect(storageStateOf(D1_LIMIT_BYTES * (STORAGE_CRITICAL_RATIO - 0.01), D1_LIMIT_BYTES)).toBe("warning");
  });

  it("flips to critical at the critical band, boundary inclusive", () => {
    expect(storageStateOf(D1_LIMIT_BYTES * STORAGE_CRITICAL_RATIO, D1_LIMIT_BYTES)).toBe("critical");
    expect(storageStateOf(D1_LIMIT_BYTES, D1_LIMIT_BYTES)).toBe("critical");
  });

  it("keeps the bands ordered and the paid-tier cap at 10 GB decimal", () => {
    expect(STORAGE_WARNING_RATIO).toBeLessThan(STORAGE_CRITICAL_RATIO);
    expect(D1_LIMIT_BYTES).toBe(10_000_000_000);
  });
});

type StorageHealthResult = Awaited<ReturnType<typeof storageHealthOf>>;

const unreadable: StorageHealthResult = { bytes: 0, limitBytes: D1_LIMIT_BYTES, state: "unknown" };

const readable = (bytes: number, state: StorageHealthResult["state"]): StorageHealthResult => ({
  bytes,
  limitBytes: D1_LIMIT_BYTES,
  state,
});

const missingSizeMeta = (): D1Meta & Record<string, unknown> => {
  const meta = metaOf({});
  Reflect.deleteProperty(meta, "size_after");
  return meta;
};

const probeClasses: Array<{
  inputClass: string;
  meta: () => D1Meta & Record<string, unknown>;
  expected: StorageHealthResult;
}> = [
  { inputClass: "valid", meta: () => metaOf({ size_after: 1_000_000 }), expected: readable(1_000_000, "ok") },
  {
    inputClass: "warning band",
    meta: () => metaOf({ size_after: 6_000_000_000 }),
    expected: readable(6_000_000_000, "warning"),
  },
  {
    inputClass: "fractional",
    meta: () => metaOf({ size_after: 8_000_000_001.9 }),
    expected: readable(8_000_000_001, "critical"),
  },
  { inputClass: "missing", meta: missingSizeMeta, expected: unreadable },
  { inputClass: "zero", meta: () => metaOf({ size_after: 0 }), expected: unreadable },
  { inputClass: "negative", meta: () => metaOf({ size_after: -16384 }), expected: unreadable },
  { inputClass: "NaN", meta: () => metaOf({ size_after: Number.NaN }), expected: unreadable },
  { inputClass: "Infinity", meta: () => metaOf({ size_after: Number.POSITIVE_INFINITY }), expected: unreadable },
  {
    inputClass: "negative Infinity",
    meta: () => metaOf({ size_after: Number.NEGATIVE_INFINITY }),
    expected: unreadable,
  },
  { inputClass: "sub-byte fractional", meta: () => metaOf({ size_after: 0.5 }), expected: unreadable },
  { inputClass: "unsafe-integer", meta: () => metaOf({ size_after: Number.MAX_VALUE }), expected: unreadable },
  { inputClass: "non-number", meta: () => metaOf({ size_after: "16384" }), expected: unreadable },
];

describe("storageHealthOf (D1 size probe input-class table)", () => {
  it.each(probeClasses)("maps $inputClass to the expected health", async ({ meta, expected }) => {
    expect(await storageHealthOf(probeDbWithMeta(meta()))).toEqual(expected);
  });

  it("reports unknown when the probe query rejects", async () => {
    expect(await storageHealthOf(failingDb())).toEqual(unreadable);
  });
});
