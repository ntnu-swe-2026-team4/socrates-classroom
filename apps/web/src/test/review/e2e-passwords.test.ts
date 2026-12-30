import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { PASSWORD_MAX, PASSWORD_MIN } from "@socrates/contract";
import { parseSync } from "vite";
import { expect, test } from "vitest";

const E2E_ROOT = join(import.meta.dirname, "../../../e2e");
const API_HELPER = join(E2E_ROOT, "utils/api.ts");
const PASSWORD_CONSTANT = "STRONG_E2E_PASSWORD";
const ACCOUNT_CREATION_PATHS = new Set(["/api/admin/users", "/api/auth/register", "/api/auth/signup"]);
const WRAPPER_TYPES = new Set([
  "ParenthesizedExpression",
  "TSAsExpression",
  "TSSatisfiesExpression",
  "TSNonNullExpression",
]);
const IDENTIFIER_TYPES = new Set([
  "Identifier",
  "IdentifierName",
  "BindingIdentifier",
  "IdentifierReference",
  "LabelIdentifier",
]);
const SCOPE_OPEN_TYPES = new Set([
  "Program",
  "BlockStatement",
  "FunctionBody",
  "FunctionDeclaration",
  "FunctionExpression",
  "ArrowFunctionExpression",
  "StaticBlock",
]);

type AstRecord = { readonly [key: string]: unknown };

interface AllowlistEntry {
  file: string;
  test: string;
  password: string;
}

const NEGATIVE_TEST_PASSWORDS: readonly AllowlistEntry[] = [
  {
    file: "e2e/auth.spec.ts",
    test: "wrong password shows the credentials error and stays on the form",
    password: "wrong-password-8",
  },
  {
    file: "e2e/auth.spec.ts",
    test: "register requires name, consent, and a password of at least 15 characters",
    password: "abcdefghijklmn",
  },
  {
    file: "e2e/auth.spec.ts",
    test: "register rejects a guessable 15-character password with the weak-password error (#617)",
    password: "aaaaaaaaaaaaaaa",
  },
  {
    file: "e2e/settings-usage-admin.spec.ts",
    test: "password change rejects a wrong current password (#519)",
    password: "not-the-password",
  },
  {
    file: "e2e/settings-usage-admin.spec.ts",
    test: "password change flags a short new password and clears the alert once it reaches the minimum (#1067)",
    password: "abcdefghijklmn",
  },
];

type PasswordResolution =
  | { kind: "constant" }
  | { kind: "fixture" }
  | { kind: "literal"; value: string }
  | { kind: "unresolved"; detail: string };

interface WalkState {
  file: string;
  source: string;
  scopes: Map<string, unknown>[];
  constantNames: Set<string>;
  testTitle: string | null;
  allowlist: readonly AllowlistEntry[];
  matched: Set<number>;
  violations: string[];
}

interface AnalysisResult {
  violations: string[];
  matchedAllowlist: Set<number>;
}

function isRecord(value: unknown): value is AstRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNode(value: unknown): value is AstRecord & { type: string } {
  return isRecord(value) && typeof value.type === "string";
}

function nodeType(node: AstRecord): string {
  const type = node.type;
  return typeof type === "string" ? type : "";
}

function stringField(node: AstRecord, key: string): string | null {
  const value = node[key];
  return typeof value === "string" ? value : null;
}

function recordField(node: AstRecord, key: string): AstRecord | null {
  const value = node[key];
  return isRecord(value) ? value : null;
}

function arrayField(node: AstRecord, key: string): readonly unknown[] {
  const value = node[key];
  return Array.isArray(value) ? value : [];
}

function unwrap(node: unknown): unknown {
  let current = node;
  let guard = 0;
  while (isNode(current) && WRAPPER_TYPES.has(nodeType(current)) && guard < 20) {
    current = current.expression;
    guard += 1;
  }
  return current;
}

function identifierName(node: unknown): string | null {
  const current = unwrap(node);
  if (!isNode(current) || !IDENTIFIER_TYPES.has(nodeType(current))) return null;
  return stringField(current, "name");
}

function stringLiteralValue(node: unknown): string | null {
  const current = unwrap(node);
  if (!isNode(current) || nodeType(current) !== "Literal") return null;
  const value = current.value;
  return typeof value === "string" ? value : null;
}

function staticTemplateValue(node: AstRecord): string | null {
  if (arrayField(node, "expressions").length > 0) return null;
  const parts: string[] = [];
  for (const quasi of arrayField(node, "quasis")) {
    if (!isNode(quasi)) return null;
    const value = recordField(quasi, "value");
    const cooked = value === null ? null : stringField(value, "cooked");
    if (cooked === null) return null;
    parts.push(cooked);
  }
  return parts.join("");
}

function memberPropertyName(node: unknown): string | null {
  const current = unwrap(node);
  if (!isNode(current) || nodeType(current) !== "MemberExpression") return null;
  const property = current.property;
  if (current.computed === true) return stringLiteralValue(property);
  return identifierName(property);
}

function propertyKeyName(node: unknown): string | null {
  return stringLiteralValue(node) ?? identifierName(node);
}

function visitAst(node: unknown, visit: (node: AstRecord & { type: string }) => void): void {
  if (Array.isArray(node)) {
    for (const child of node) visitAst(child, visit);
    return;
  }
  if (!isNode(node)) return;
  visit(node);
  for (const [key, value] of Object.entries(node)) {
    if (key === "parent") continue;
    visitAst(value, visit);
  }
}

function collectConstantReferenceNames(program: unknown): Set<string> {
  const names = new Set<string>([PASSWORD_CONSTANT]);
  visitAst(program, (node) => {
    if (nodeType(node) !== "ImportSpecifier") return;
    const importedName = identifierName(node.imported) ?? stringLiteralValue(node.imported);
    if (importedName !== PASSWORD_CONSTANT) return;
    const localName = identifierName(node.local);
    if (localName !== null) names.add(localName);
  });
  return names;
}

function exportedStringConstants(program: unknown): Map<string, string> {
  const constants = new Map<string, string>();
  visitAst(program, (node) => {
    if (nodeType(node) !== "ExportNamedDeclaration") return;
    const declaration = recordField(node, "declaration");
    if (declaration === null || nodeType(declaration) !== "VariableDeclaration") return;
    for (const declarator of arrayField(declaration, "declarations")) {
      if (!isNode(declarator) || nodeType(declarator) !== "VariableDeclarator") continue;
      const name = identifierName(declarator.id);
      const value = stringLiteralValue(declarator.init);
      if (name !== null && value !== null) constants.set(name, value);
    }
  });
  return constants;
}

function lineNumberAt(source: string, node: AstRecord): number {
  const start = node.start;
  if (typeof start !== "number") return 1;
  let line = 1;
  for (let index = 0; index < start && index < source.length; index += 1) {
    if (source.charCodeAt(index) === 10) line += 1;
  }
  return line;
}

function recordBinding(node: AstRecord, state: WalkState): void {
  const name = identifierName(node.id);
  if (name === null) return;
  const scope = state.scopes[state.scopes.length - 1];
  if (scope === undefined) return;
  scope.set(name, node.init ?? null);
}

function lookupBinding(name: string, state: WalkState): { found: boolean; value: unknown } {
  for (let index = state.scopes.length - 1; index >= 0; index -= 1) {
    const scope = state.scopes[index];
    if (scope?.has(name)) return { found: true, value: scope.get(name) };
  }
  return { found: false, value: null };
}

function resolvePasswordValue(node: unknown, state: WalkState, depth = 0): PasswordResolution {
  if (depth > 12) return { kind: "unresolved", detail: "expression nests too deeply" };
  const current = unwrap(node);
  const literal = stringLiteralValue(current);
  if (literal !== null) return { kind: "literal", value: literal };
  if (!isNode(current)) return { kind: "unresolved", detail: "password must be STRONG_E2E_PASSWORD" };
  const type = nodeType(current);
  if (type === "TemplateLiteral") {
    const staticValue = staticTemplateValue(current);
    if (staticValue !== null) return { kind: "literal", value: staticValue };
    const expressions = arrayField(current, "expressions");
    const emptyQuasis = arrayField(current, "quasis").every((quasi) => {
      if (!isNode(quasi)) return false;
      const value = recordField(quasi, "value");
      return value !== null && stringField(value, "cooked") === "";
    });
    if (expressions.length === 1 && emptyQuasis) {
      return resolvePasswordValue(expressions[0], state, depth + 1);
    }
    return { kind: "unresolved", detail: "template literal password must come from STRONG_E2E_PASSWORD" };
  }
  const name = identifierName(current);
  if (name !== null) {
    if (state.constantNames.has(name)) return { kind: "constant" };
    const binding = lookupBinding(name, state);
    if (binding.found) return resolvePasswordValue(binding.value, state, depth + 1);
    return { kind: "unresolved", detail: `identifier ${name} is not STRONG_E2E_PASSWORD` };
  }
  if (type === "AwaitExpression") return resolvePasswordValue(current.argument, state, depth + 1);
  if (type === "CallExpression") {
    if (identifierName(current.callee) === "fixturePassword") return { kind: "fixture" };
    return { kind: "unresolved", detail: "call expression is not fixturePassword or STRONG_E2E_PASSWORD" };
  }
  return { kind: "unresolved", detail: `${type} is not STRONG_E2E_PASSWORD` };
}

function allowlistIndexFor(state: WalkState, password: string): number {
  return state.allowlist.findIndex(
    (entry) => entry.file === state.file && entry.test === (state.testTitle ?? "") && entry.password === password,
  );
}

function callPath(call: AstRecord): string | null {
  const first = arrayField(call, "arguments")[0];
  const literal = stringLiteralValue(first);
  if (literal !== null) return literal;
  const unwrapped = unwrap(first);
  return isNode(unwrapped) && nodeType(unwrapped) === "TemplateLiteral" ? staticTemplateValue(unwrapped) : null;
}

function collectPasswordPropertyValues(node: unknown, found: unknown[]): void {
  if (Array.isArray(node)) {
    for (const child of node) collectPasswordPropertyValues(child, found);
    return;
  }
  if (!isNode(node)) return;
  if (nodeType(node) === "Property" && propertyKeyName(node.key) === "password") {
    found.push(node.value);
  }
  for (const [key, value] of Object.entries(node)) {
    if (key === "parent") continue;
    collectPasswordPropertyValues(value, found);
  }
}

function uiTextLabelKey(receiver: unknown): string | null {
  const current = unwrap(receiver);
  if (!isNode(current) || nodeType(current) !== "CallExpression") return null;
  if (memberPropertyName(current.callee) !== "getByLabel") return null;
  const first = unwrap(arrayField(current, "arguments")[0]);
  if (!isNode(first) || nodeType(first) !== "CallExpression") return null;
  if (identifierName(first.callee) !== "uiText") return null;
  return stringLiteralValue(arrayField(first, "arguments")[0]);
}

function analyzeAccountCreationCall(node: AstRecord, state: WalkState): void {
  if (memberPropertyName(node.callee) !== "post") return;
  const path = callPath(node);
  if (path === null || !ACCOUNT_CREATION_PATHS.has(path)) return;
  const line = lineNumberAt(state.source, node);
  const passwordValues: unknown[] = [];
  collectPasswordPropertyValues(arrayField(node, "arguments"), passwordValues);
  if (passwordValues.length === 0) {
    state.violations.push(
      `${state.file}:${line} POST ${path} has no password property — use ${PASSWORD_CONSTANT} from e2e/utils/api.ts`,
    );
    return;
  }
  for (const value of passwordValues) {
    const resolution = resolvePasswordValue(value, state);
    if (resolution.kind === "constant") continue;
    if (resolution.kind === "literal") {
      const allowIndex = allowlistIndexFor(state, resolution.value);
      if (allowIndex >= 0) {
        state.matched.add(allowIndex);
        continue;
      }
      state.violations.push(
        `${state.file}:${line} POST ${path} uses ad-hoc password "${resolution.value}" — use ${PASSWORD_CONSTANT} from e2e/utils/api.ts`,
      );
      continue;
    }
    if (resolution.kind === "fixture") {
      state.violations.push(
        `${state.file}:${line} POST ${path} uses fixturePassword — account creation must use ${PASSWORD_CONSTANT} from e2e/utils/api.ts`,
      );
      continue;
    }
    state.violations.push(
      `${state.file}:${line} POST ${path} password cannot be resolved to ${PASSWORD_CONSTANT} (${resolution.detail})`,
    );
  }
}

function analyzePasswordFillCall(node: AstRecord, state: WalkState): void {
  if (memberPropertyName(node.callee) !== "fill") return;
  const callee = unwrap(node.callee);
  if (!isNode(callee)) return;
  const labelKey = uiTextLabelKey(callee.object);
  if (labelKey === null || !labelKey.includes("password")) return;
  const line = lineNumberAt(state.source, node);
  const resolution = resolvePasswordValue(arrayField(node, "arguments")[0], state);
  if (resolution.kind === "constant") return;
  if (resolution.kind === "fixture") {
    if (labelKey === "login_password") return;
    state.violations.push(
      `${state.file}:${line} fill(${labelKey}) uses fixturePassword — only login_password may sign in a fixture account`,
    );
    return;
  }
  if (resolution.kind === "literal") {
    const allowIndex = allowlistIndexFor(state, resolution.value);
    if (allowIndex >= 0) {
      state.matched.add(allowIndex);
      return;
    }
    state.violations.push(
      `${state.file}:${line} fill(${labelKey}) uses ad-hoc password "${resolution.value}" — use ${PASSWORD_CONSTANT} from e2e/utils/api.ts`,
    );
    return;
  }
  state.violations.push(
    `${state.file}:${line} fill(${labelKey}) password cannot be resolved to ${PASSWORD_CONSTANT} (${resolution.detail})`,
  );
}

function expressionReferencesConstant(node: unknown, state: WalkState, depth: number): boolean {
  if (depth > 12) return false;
  const current = unwrap(node);
  if (Array.isArray(current)) {
    return current.some((child) => expressionReferencesConstant(child, state, depth + 1));
  }
  if (!isNode(current)) return false;
  const name = identifierName(current);
  if (name !== null) {
    if (state.constantNames.has(name)) return true;
    const binding = lookupBinding(name, state);
    return binding.found && expressionReferencesConstant(binding.value, state, depth + 1);
  }
  for (const [key, value] of Object.entries(current)) {
    if (key === "parent" || key === "start" || key === "end" || key === "type") continue;
    if (expressionReferencesConstant(value, state, depth + 1)) return true;
  }
  return false;
}

function analyzeBulkCsvFillCall(node: AstRecord, state: WalkState): void {
  if (memberPropertyName(node.callee) !== "fill") return;
  const callee = unwrap(node.callee);
  if (!isNode(callee)) return;
  if (uiTextLabelKey(callee.object) !== "admin_bulk_title") return;
  if (expressionReferencesConstant(arrayField(node, "arguments")[0], state, 0)) return;
  const line = lineNumberAt(state.source, node);
  state.violations.push(
    `${state.file}:${line} fill(admin_bulk_title) CSV must interpolate ${PASSWORD_CONSTANT} for account passwords`,
  );
}

function testCallTitle(node: AstRecord): string | null {
  if (nodeType(node) !== "CallExpression") return null;
  if (identifierName(node.callee) !== "test") return null;
  return stringLiteralValue(arrayField(node, "arguments")[0]);
}

function walkNode(node: unknown, state: WalkState): void {
  if (Array.isArray(node)) {
    for (const child of node) walkNode(child, state);
    return;
  }
  if (!isNode(node)) return;
  const type = nodeType(node);
  if (SCOPE_OPEN_TYPES.has(type)) state.scopes.push(new Map());
  const pendingTitle = testCallTitle(node);
  const previousTitle = state.testTitle;
  if (pendingTitle !== null) state.testTitle = pendingTitle;
  if (type === "VariableDeclarator") recordBinding(node, state);
  if (type === "CallExpression") {
    analyzeAccountCreationCall(node, state);
    analyzePasswordFillCall(node, state);
    analyzeBulkCsvFillCall(node, state);
  }
  for (const [key, value] of Object.entries(node)) {
    if (key === "parent") continue;
    walkNode(value, state);
  }
  if (pendingTitle !== null) state.testTitle = previousTitle;
  if (SCOPE_OPEN_TYPES.has(type)) state.scopes.pop();
}

function analyzeSource(file: string, source: string, allowlist: readonly AllowlistEntry[]): AnalysisResult {
  const parsed = parseSync("source.ts", source);
  if (parsed.errors.length > 0) throw new Error(`${file}: parse failed`);
  const program: unknown = parsed.program;
  const state: WalkState = {
    file,
    source,
    scopes: [],
    constantNames: collectConstantReferenceNames(program),
    testTitle: null,
    allowlist,
    matched: new Set<number>(),
    violations: [],
  };
  walkNode(program, state);
  return { violations: state.violations, matchedAllowlist: state.matched };
}

function readStrongPassword(): string {
  const source = readFileSync(API_HELPER, "utf8");
  const parsed = parseSync("api.ts", source);
  if (parsed.errors.length > 0) throw new Error("apps/web/e2e/utils/api.ts: parse failed");
  const value = exportedStringConstants(parsed.program).get(PASSWORD_CONSTANT);
  if (value === undefined) {
    throw new Error(`${PASSWORD_CONSTANT} must be an exported string literal in apps/web/e2e/utils/api.ts`);
  }
  return value;
}

function walkE2e(dir: string): string[] {
  const paths: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) paths.push(...walkE2e(path));
    else if (/\.(ts|tsx)$/.test(name)) paths.push(path);
  }
  return paths;
}

function hasSequenceRun(value: string): boolean {
  let ascending = 1;
  let descending = 1;
  for (let index = 1; index < value.length; index += 1) {
    const delta = value.charCodeAt(index) - value.charCodeAt(index - 1);
    ascending = delta === 1 ? ascending + 1 : 1;
    descending = delta === -1 ? descending + 1 : 1;
    if (ascending >= 4 || descending >= 4) return true;
  }
  return false;
}

function strongPasswordProblems(password: string): string[] {
  const problems: string[] = [];
  if (password.length < PASSWORD_MIN) problems.push(`shorter than PASSWORD_MIN (${PASSWORD_MIN})`);
  if (password.length > PASSWORD_MAX) problems.push(`longer than PASSWORD_MAX (${PASSWORD_MAX})`);
  if (!/[a-z]/.test(password)) problems.push("missing lowercase letter");
  if (!/[A-Z]/.test(password)) problems.push("missing uppercase letter");
  if (!/\d/.test(password)) problems.push("missing digit");
  if (!/[^A-Za-z0-9]/.test(password)) problems.push("missing symbol");
  if (new Set(password).size < 8) problems.push("fewer than 8 distinct characters");
  if (/(.)\1{2,}/.test(password)) problems.push("contains a 3+ character repeat run");
  if (hasSequenceRun(password)) problems.push("contains a 4+ character ascending or descending sequence");
  return problems;
}

test("STRONG_E2E_PASSWORD satisfies the contract password bounds and strong-password shape", () => {
  const password = readStrongPassword();
  expect(strongPasswordProblems(password), password).toEqual([]);
});

test("e2e account creation and password fields use STRONG_E2E_PASSWORD; only explicit negative-test passwords are allowlisted", () => {
  const violations: string[] = [];
  const matched = new Set<number>();
  for (const path of walkE2e(E2E_ROOT)) {
    const label = `e2e/${relative(E2E_ROOT, path).replace(/\\/g, "/")}`;
    const result = analyzeSource(label, readFileSync(path, "utf8"), NEGATIVE_TEST_PASSWORDS);
    violations.push(...result.violations);
    for (const index of result.matchedAllowlist) matched.add(index);
  }
  const stale = NEGATIVE_TEST_PASSWORDS.filter((_, index) => !matched.has(index));
  expect(stale, "stale NEGATIVE_TEST_PASSWORDS entries must be pruned").toEqual([]);
  expect(
    violations.join("\n") || "no violations",
    [
      "Every e2e account-creation call and password field fill must use STRONG_E2E_PASSWORD from e2e/utils/api.ts.",
      "Intentional negative-test passwords belong in NEGATIVE_TEST_PASSWORDS with their exact file, test title, and value.",
      "Violations:",
      ...violations,
    ].join("\n"),
  ).toBe("no violations");
});

test("the password ratchet catches the #840 weak-password regression on POST /api/admin/users", () => {
  const viaBinding = [
    'import { test } from "./utils/fixtures";',
    'test("monthly spend statement appears on the keys page once a provider key exists (#446)", async ({ adminApi }) => {',
    '  const email = "monthly@socrates.tw";',
    '  const password = "monthly-e2e-pass-1";',
    '  const created = await adminApi.post("/api/admin/users", {',
    '    data: { name: uniqueName("月報表"), email, password },',
    "  });",
    "  return created;",
    "});",
  ].join("\n");
  const bindingResult = analyzeSource("e2e/settings-usage-admin.spec.ts", viaBinding, NEGATIVE_TEST_PASSWORDS);
  expect(bindingResult.violations.join("\n")).toContain("monthly-e2e-pass-1");
  expect(bindingResult.violations.join("\n")).toContain("/api/admin/users");

  const inlineLiteral = [
    'import { test } from "./utils/fixtures";',
    'test("inline weak password", async ({ adminApi }) => {',
    '  await adminApi.post("/api/admin/users", { data: { name: "x", email, password: "monthly-e2e-pass-1" } });',
    "});",
  ].join("\n");
  const inlineResult = analyzeSource("e2e/settings-usage-admin.spec.ts", inlineLiteral, NEGATIVE_TEST_PASSWORDS);
  expect(inlineResult.violations.join("\n")).toContain("monthly-e2e-pass-1");
  expect(inlineResult.violations.join("\n")).toContain("/api/admin/users");
});

test("the password ratchet accepts STRONG_E2E_PASSWORD and explicit negative-test allowlist entries", () => {
  const accepted = [
    'import { test } from "./utils/fixtures";',
    'import { STRONG_E2E_PASSWORD } from "./utils/api";',
    'test("strong account creation", async ({ adminApi, page }) => {',
    "  const password = STRONG_E2E_PASSWORD;",
    '  await adminApi.post("/api/admin/users", { data: { name: "x", email, password } });',
    '  await adminApi.post("/api/auth/signup", { data: { name: "x", email, password: STRONG_E2E_PASSWORD } });',
    '  await page.getByLabel(uiText("login_password")).fill(STRONG_E2E_PASSWORD);',
    "});",
  ].join("\n");
  expect(analyzeSource("e2e/accepted.spec.ts", accepted, []).violations).toEqual([]);

  const negative = [
    'import { test } from "./utils/fixtures";',
    'test("register rejects a guessable 15-character password with the weak-password error (#617)", async ({ page }) => {',
    '  await page.getByLabel(uiText("login_password")).fill("aaaaaaaaaaaaaaa");',
    "});",
  ].join("\n");
  const allowlist: readonly AllowlistEntry[] = [
    {
      file: "e2e/auth.spec.ts",
      test: "register rejects a guessable 15-character password with the weak-password error (#617)",
      password: "aaaaaaaaaaaaaaa",
    },
  ];
  expect(analyzeSource("e2e/auth.spec.ts", negative, allowlist).violations).toEqual([]);
  const withoutAllowlist = analyzeSource("e2e/auth.spec.ts", negative, []);
  expect(withoutAllowlist.violations.join("\n")).toContain("aaaaaaaaaaaaaaa");
});
