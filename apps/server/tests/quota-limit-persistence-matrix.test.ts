import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import {
  AdminKeyCreateInputSchema,
  AdminKeyModelInputSchema,
  AdminKeyUpdateInputSchema,
  QUOTA_WINDOW_KINDS,
} from "@socrates/contract";
import { beforeAll, describe, expect, inject, test } from "vitest";
import { one } from "@socrates/lib/d1";
import { seedFixture } from "../src/seed";
import { call, cookieOf, must, str } from "./helpers";

const migrations = inject("d1Migrations");
const LEG_MODEL = "z-ai/glm-5.3-flash";

interface FieldSpec {
  column: string;
  value: string | number;
  updated: string | number;
  cleared: string | number | null;
}

const KEY_TRANSPORT_FIELDS = new Set(["provider", "key"]);
const MODEL_TRANSPORT_FIELDS = new Set(["model"]);

const windowKinds = [...QUOTA_WINDOW_KINDS];
const defaultWindow = windowKinds[0] ?? "monthly";
const alternateWindows = windowKinds.length > 1 ? windowKinds.slice(1) : windowKinds;
const windowCreate = alternateWindows[0] ?? defaultWindow;
const windowUpdate = alternateWindows[1] ?? windowCreate;

const KEY_FIELD_SPECS: Record<string, FieldSpec> = {
  maxConcurrency: { column: "max_concurrency", value: 9, updated: 4, cleared: null },
  monthlyQuotaUsd: { column: "monthly_quota_usd", value: 25, updated: 12.5, cleared: null },
  quotaWindow: { column: "quota_window", value: windowCreate, updated: windowUpdate, cleared: defaultWindow },
};

const MODEL_FIELD_SPECS: Record<string, FieldSpec> = {
  maxConcurrency: { column: "max_concurrency", value: 6, updated: 2, cleared: null },
  rpmLimit: { column: "rpm_limit", value: 240, updated: 30, cleared: null },
  spendCapMonthly: { column: "spend_cap_monthly", value: 15.5, updated: 3.5, cleared: null },
};

const shapeKeys = (shape: Record<string, unknown>): string[] => Object.keys(shape);
const byCodeUnit = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const KEY_SCHEMA_FIELDS = [
  ...new Set([...shapeKeys(AdminKeyCreateInputSchema.shape), ...shapeKeys(AdminKeyUpdateInputSchema.shape)]),
]
  .filter((field) => !KEY_TRANSPORT_FIELDS.has(field))
  .sort(byCodeUnit);
const MODEL_SCHEMA_FIELDS = shapeKeys(AdminKeyModelInputSchema.shape)
  .filter((field) => !MODEL_TRANSPORT_FIELDS.has(field))
  .sort(byCodeUnit);

function jsonInit(body: unknown, cookie: string): RequestInit {
  return {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify(body),
  };
}

function putInit(body: unknown, cookie: string): RequestInit {
  return {
    method: "PUT",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify(body),
  };
}

async function login(email: string): Promise<string> {
  const res = await call("/api/auth/login", jsonInit({ email, password: "demo-demo" }, ""));
  expect(res.status).toBe(200);
  return cookieOf(res);
}

async function columnValue(
  table: string,
  column: string,
  where: string,
  params: Record<string, unknown>,
): Promise<unknown> {
  const row = await one<{ value: unknown }>(env.DB, `SELECT ${column} AS value FROM ${table} WHERE ${where}`, params);
  return must(row, `${table}.${column}`).value;
}

function otherFieldOf(specs: Record<string, FieldSpec>, field: string): { name: string; spec: FieldSpec } {
  const name = must(
    Object.keys(specs).find((candidate) => candidate !== field),
    `matrix row for another ${field} sibling`,
  );
  return { name, spec: must(specs[name], `matrix row ${name}`) };
}

let admin: string;
let student: string;
let studentId: string;

async function deleteTeacherKey(): Promise<void> {
  await call("/api/settings/keys/openrouter", { method: "DELETE", headers: { Cookie: student } });
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
  admin = await login("admin@socrates.tw");
  student = await login("student-a@socrates.tw");
  const row = await one<{ id: string }>(env.DB, "SELECT id FROM users WHERE email = $email", {
    email: "student-a@socrates.tw",
  });
  studentId = must(row, "student fixture").id;
});

describe("#476 quota and limit persistence matrix", () => {
  test("matrix rows cover exactly the quota and limit fields declared by the contract schemas", () => {
    expect(Object.keys(KEY_FIELD_SPECS).sort(byCodeUnit)).toEqual(KEY_SCHEMA_FIELDS);
    expect(Object.keys(MODEL_FIELD_SPECS).sort(byCodeUnit)).toEqual(MODEL_SCHEMA_FIELDS);
  });

  test("every contract quota window kind persists for admin and teacher keys", async () => {
    for (const kind of QUOTA_WINDOW_KINDS) {
      const adminCreate = await call(
        "/api/admin/keys",
        jsonInit({ provider: "openrouter", key: "sk-or-v1-windowkind", quotaWindow: kind }, admin),
      );
      expect(adminCreate.status).toBe(201);
      const id = str(await adminCreate.json(), "id");
      try {
        expect(await columnValue("admin_keys", "quota_window", "id = $id", { id })).toBe(kind);
      } finally {
        await call(`/api/admin/keys/${id}`, { method: "DELETE", headers: { Cookie: admin } });
      }

      await deleteTeacherKey();
      const teacherPut = await call(
        "/api/settings/keys/openrouter",
        putInit({ key: "sk-or-v1-windowkind", quotaWindow: kind }, student),
      );
      expect(teacherPut.status).toBe(200);
      try {
        expect(
          await columnValue("teacher_keys", "quota_window", "user_id = $uid AND provider_id = $pid", {
            uid: studentId,
            pid: "openrouter",
          }),
        ).toBe(kind);
      } finally {
        await deleteTeacherKey();
      }
    }
  });
});

describe("admin key-level persistence", () => {
  for (const [field, spec] of Object.entries(KEY_FIELD_SPECS)) {
    test(`${field} persists create, update, preserve and clear in D1`, async () => {
      const created = await call(
        "/api/admin/keys",
        jsonInit({ provider: "openrouter", key: `sk-or-v1-key${field}`, [field]: spec.value }, admin),
      );
      expect(created.status).toBe(201);
      const id = str(await created.json(), "id");
      try {
        expect(await columnValue("admin_keys", spec.column, "id = $id", { id })).toBe(spec.value);

        const updated = await call(`/api/admin/keys/${id}`, putInit({ [field]: spec.updated }, admin));
        expect(updated.status).toBe(200);
        expect(await columnValue("admin_keys", spec.column, "id = $id", { id })).toBe(spec.updated);

        const other = otherFieldOf(KEY_FIELD_SPECS, field);
        const preserved = await call(`/api/admin/keys/${id}`, putInit({ [other.name]: other.spec.updated }, admin));
        expect(preserved.status).toBe(200);
        expect(await columnValue("admin_keys", spec.column, "id = $id", { id })).toBe(spec.updated);

        const cleared = await call(`/api/admin/keys/${id}`, putInit({ [field]: spec.cleared }, admin));
        expect(cleared.status).toBe(200);
        expect(await columnValue("admin_keys", spec.column, "id = $id", { id })).toBe(spec.cleared);
      } finally {
        await call(`/api/admin/keys/${id}`, { method: "DELETE", headers: { Cookie: admin } });
      }
    });
  }
});

describe("teacher key-level persistence", () => {
  for (const [field, spec] of Object.entries(KEY_FIELD_SPECS)) {
    test(`${field} persists create, update, preserve and clear in D1`, async () => {
      await deleteTeacherKey();
      const created = await call(
        "/api/settings/keys/openrouter",
        putInit({ key: `sk-or-v1-tkey${field}`, [field]: spec.value }, student),
      );
      expect(created.status).toBe(200);
      const where = "user_id = $uid AND provider_id = $pid";
      const params = { uid: studentId, pid: "openrouter" };
      try {
        expect(await columnValue("teacher_keys", spec.column, where, params)).toBe(spec.value);

        const updated = await call("/api/settings/keys/openrouter", putInit({ [field]: spec.updated }, student));
        expect(updated.status).toBe(200);
        expect(await columnValue("teacher_keys", spec.column, where, params)).toBe(spec.updated);

        const other = otherFieldOf(KEY_FIELD_SPECS, field);
        const preserved = await call(
          "/api/settings/keys/openrouter",
          putInit({ [other.name]: other.spec.updated }, student),
        );
        expect(preserved.status).toBe(200);
        expect(await columnValue("teacher_keys", spec.column, where, params)).toBe(spec.updated);

        const cleared = await call("/api/settings/keys/openrouter", putInit({ [field]: spec.cleared }, student));
        expect(cleared.status).toBe(200);
        expect(await columnValue("teacher_keys", spec.column, where, params)).toBe(spec.cleared);
      } finally {
        await deleteTeacherKey();
      }
    });
  }
});

describe("admin leg-level persistence", () => {
  for (const [field, spec] of Object.entries(MODEL_FIELD_SPECS)) {
    test(`${field} persists create, update, preserve and clear in D1`, async () => {
      const key = await call(
        "/api/admin/keys",
        jsonInit({ provider: "openrouter", key: `sk-or-v1-leg${field}` }, admin),
      );
      expect(key.status).toBe(201);
      const id = str(await key.json(), "id");
      const where = "admin_key_id = $id AND model = $model";
      const params = { id, model: LEG_MODEL };
      try {
        const created = await call(
          `/api/admin/keys/${id}/models`,
          putInit({ model: LEG_MODEL, [field]: spec.value }, admin),
        );
        expect(created.status).toBe(200);
        expect(await columnValue("admin_key_models", spec.column, where, params)).toBe(spec.value);

        const updated = await call(
          `/api/admin/keys/${id}/models`,
          putInit({ model: LEG_MODEL, [field]: spec.updated }, admin),
        );
        expect(updated.status).toBe(200);
        expect(await columnValue("admin_key_models", spec.column, where, params)).toBe(spec.updated);

        const other = otherFieldOf(MODEL_FIELD_SPECS, field);
        const preserved = await call(
          `/api/admin/keys/${id}/models`,
          putInit({ model: LEG_MODEL, [other.name]: other.spec.updated }, admin),
        );
        expect(preserved.status).toBe(200);
        expect(await columnValue("admin_key_models", spec.column, where, params)).toBe(spec.updated);

        const cleared = await call(
          `/api/admin/keys/${id}/models`,
          putInit({ model: LEG_MODEL, [field]: spec.cleared }, admin),
        );
        expect(cleared.status).toBe(200);
        expect(await columnValue("admin_key_models", spec.column, where, params)).toBe(spec.cleared);
      } finally {
        await call(`/api/admin/keys/${id}`, { method: "DELETE", headers: { Cookie: admin } });
      }
    });
  }
});

describe("teacher leg-level persistence", () => {
  for (const [field, spec] of Object.entries(MODEL_FIELD_SPECS)) {
    test(`${field} persists create, update, preserve and clear in D1`, async () => {
      await deleteTeacherKey();
      const key = await call("/api/settings/keys/openrouter", putInit({ key: `sk-or-v1-tleg${field}` }, student));
      expect(key.status).toBe(200);
      const where = "user_id = $uid AND provider_id = $pid AND model = $model";
      const params = { uid: studentId, pid: "openrouter", model: LEG_MODEL };
      try {
        const created = await call(
          "/api/settings/keys/openrouter/models",
          putInit({ model: LEG_MODEL, [field]: spec.value }, student),
        );
        expect(created.status).toBe(200);
        expect(await columnValue("teacher_key_models", spec.column, where, params)).toBe(spec.value);

        const updated = await call(
          "/api/settings/keys/openrouter/models",
          putInit({ model: LEG_MODEL, [field]: spec.updated }, student),
        );
        expect(updated.status).toBe(200);
        expect(await columnValue("teacher_key_models", spec.column, where, params)).toBe(spec.updated);

        const other = otherFieldOf(MODEL_FIELD_SPECS, field);
        const preserved = await call(
          "/api/settings/keys/openrouter/models",
          putInit({ model: LEG_MODEL, [other.name]: other.spec.updated }, student),
        );
        expect(preserved.status).toBe(200);
        expect(await columnValue("teacher_key_models", spec.column, where, params)).toBe(spec.updated);

        const cleared = await call(
          "/api/settings/keys/openrouter/models",
          putInit({ model: LEG_MODEL, [field]: spec.cleared }, student),
        );
        expect(cleared.status).toBe(200);
        expect(await columnValue("teacher_key_models", spec.column, where, params)).toBe(spec.cleared);
      } finally {
        await deleteTeacherKey();
      }
    });
  }
});
