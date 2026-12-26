import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { expect, test } from "vitest";

const AUTH_ROOT = join(import.meta.dirname, "..");
const ORPC_DIR = join(AUTH_ROOT, "src/orpc");
const ROUTING_FILE = "src/orpc/routing.ts";

const ALLOWED_IDIOMS = [
  "Uniqueness-gated creates and upserts must fold the conflict into the statement:",
  "INSERT ... ON CONFLICT(<unique columns>) DO NOTHING / DO UPDATE.",
  "INSERT OR IGNORE / INSERT OR REPLACE / REPLACE INTO count as inserts into the routing tables and teacher_keys and must still carry ON CONFLICT(<unique columns>) on the write.",
  "UPDATE OR IGNORE / UPDATE OR REPLACE / any UPDATE OR <action> counts as an update of the routing table and stays subject to the same guards.",
  "Uniqueness-gated renames must fold the conflict into the UPDATE predicate:",
  "UPDATE ... SET name = $name ... AND NOT EXISTS (SELECT 1 FROM ... WHERE unique columns match AND id IS NOT $id).",
  "Any UPDATE of teacher_groups whose SET clause assigns the name column (including quoted or qualified identifiers, expression forms such as COALESCE(...) / TRIM(...), and row-value tuple targets such as SET (name, updated_at) = (...)) is a rename and must carry the same NOT EXISTS guard.",
  "Whole-list replacement (teacher_group_members) may DELETE then INSERT inside one batch() because the contract rejects duplicates.",
  "A SELECT or subquery that probes for a name/binding clash before a write is a check-then-act race and is banned, wherever the predicate sits (WHERE, JOIN ON, comma join, or a nested statement).",
  "Only the settings list projection, the id-locked group read, the rename NOT EXISTS UPDATE, and the bindings list query may read teacher_groups.name / teacher_group_bindings.traffic_class without tripping this ratchet.",
  "Any SELECT that projects a standalone star item (including alias.*) over teacher_groups or teacher_group_bindings counts as reading its uniqueness column (name / traffic_class) and must be id-locked or match an allowed projection.",
  "Standalone star select items are recognized anywhere in the select list and with quoted qualifiers; function arguments such as count(*) are not stars.",
  "The ratchet scans every TypeScript file under packages/auth/src/orpc, not just routing.ts, so moving SQL into a sibling module does not blind it.",
  "CTE-wrapped statements in routing SQL literals are banned because the ratchet only analyzes plain SELECT/INSERT/UPDATE/DELETE literals.",
  "Template interpolation inside routing SQL literals is banned because the ratchet analyzes literal SQL text only.",
  "Only a conjunctive id lock counts as locked: a WHERE clause that disjoins the id lock with OR is treated as an unlocked read of name/traffic_class.",
  "Bind parameter names are matched generically ($name, $newName, $at, $id, $uid, ...) so renaming a placeholder never blinds the ratchet.",
  "ON CONFLICT may omit its column target (ON CONFLICT DO NOTHING / DO UPDATE), quote the column names, and list the unique columns in any order; a present target must still name every unique column and nothing else.",
  "Rename guards may open the WHERE clause (WHERE NOT EXISTS (...)), follow an AND, be wrapped in parentheses (including NOT (EXISTS (...))), order the three predicates arbitrarily, parenthesize them, qualify them with a table alias, quote identifiers with double quotes, backticks or brackets, and project any column (SELECT 1, SELECT name, ...); single-quoted tokens are SQL string literals and are not identifier references; the guard must stay one conjunctive NOT EXISTS subquery over teacher_groups with user_id =, name =, and id IS NOT, sitting conjunctively in the statement's main WHERE clause, and never be joined to the WHERE clause with OR.",
  "A rename guard's NOT EXISTS subquery must be a single plain SELECT over teacher_groups with no GROUP BY, HAVING, OFFSET or set operation, and either no LIMIT or LIMIT 1 only; LIMIT 0 or LIMIT 2 are rejected because they can empty the subquery or change its existence semantics.",
  "A rename guard must be a standalone conjunct of the statement's main WHERE clause: trailing operators or comparisons applied to the NOT EXISTS(...) expression (such as = 0, = 1, + 0 or IS NOT 1) invert or alter its truth value and are rejected.",
  "A rename guard must appear inside the statement's main WHERE clause before any top-level ORDER BY, GROUP BY, HAVING, LIMIT or RETURNING clause, so a guard expression placed in RETURNING or ORDER BY does not count; OR disjunction detection scans the main WHERE clause outside string literals and across nested subqueries, so a quoted 'or' is not a disjunction and an OR hidden behind a quoted or nested clause keyword is still rejected.",
  "The settings list and bindings list projections may add deterministic ORDER BY tie-breakers and ASC/DESC direction without being treated as probes.",
].join(" ");

function normalizeSql(sql: string): string {
  return sql.replace(/\s+/g, " ").trim().toLowerCase().replace(/;\s*$/, "").trim();
}

const STRING_LITERAL = /`(?:\\[\s\S]|[^`\\])*`|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/;
const LITERAL_CHAIN = new RegExp(`(?:${STRING_LITERAL.source})(?:\\s*\\+\\s*(?:${STRING_LITERAL.source}))*`, "g");

function unescapeLiteral(part: string): string {
  return part
    .slice(1, -1)
    .replace(/\\([\s\S])/g, (_, escaped: string) =>
      escaped === "n" || escaped === "r" || escaped === "t" ? " " : escaped,
    );
}

function sqlStatements(source: string): string[] {
  const chains = source.match(LITERAL_CHAIN) ?? [];
  return chains
    .map((chain) => {
      const parts = chain.match(new RegExp(STRING_LITERAL.source, "g")) ?? [];
      return normalizeSql(parts.map((part) => unescapeLiteral(part)).join(""));
    })
    .filter((sql) => /^(?:with\b[\s\S]*?\b)?(?:select|insert|update|delete|replace)\b/.test(sql));
}

function tsFiles(dir: string): string[] {
  const files: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) files.push(...tsFiles(path));
    else if (/\.ts$/.test(name)) files.push(path);
  }
  return files;
}

function tableRef(table: string): string {
  return String.raw`(?:["'\x60]?[a-z_][a-z0-9_]*["'\x60]?\.)?["'\x60\[]?${table}(?![a-z0-9_])(?:["'\x60\]])?`;
}

interface RoutingStatement {
  file: string;
  sql: string;
}

const routingStatements: RoutingStatement[] = tsFiles(ORPC_DIR).flatMap((path) =>
  sqlStatements(readFileSync(path, "utf-8")).map((sql) => ({
    file: relative(AUTH_ROOT, path).replace(/\\/g, "/"),
    sql,
  })),
);

function insertsOf(table: string): string[] {
  return routingStatements
    .map((statement) => statement.sql)
    .filter((sql) =>
      new RegExp(
        `^(?:insert\\s+(?:or\\s+(?:rollback|abort|replace|fail|ignore)\\s+)?into\\s+|replace\\s+into\\s+)${tableRef(table)}`,
      ).test(sql),
    );
}

function updatesOf(table: string): string[] {
  return routingStatements
    .map((statement) => statement.sql)
    .filter((sql) =>
      new RegExp(`^update\\s+(?:or\\s+(?:rollback|abort|replace|fail|ignore)\\s+)?${tableRef(table)}`).test(sql),
    );
}

function topLevelSegments(text: string): string[] {
  const segments: string[] = [];
  let depth = 0;
  let quote: string | null = null;
  let start = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quote !== null) {
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === "`") {
      quote = ch;
      continue;
    }
    if (ch === "(") depth += 1;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    else if (ch === "," && depth === 0) {
      segments.push(text.slice(start, i));
      start = i + 1;
    }
  }
  segments.push(text.slice(start));
  return segments;
}

function columnNameOf(raw: string): string | null {
  let text = raw.trim();
  let quote: string | null = null;
  let dot = -1;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quote !== null) {
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "`" || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === "[") {
      quote = "]";
      continue;
    }
    if (ch === ".") dot = i;
  }
  if (dot >= 0) text = text.slice(dot + 1).trim();
  if (text.startsWith("[") && text.endsWith("]")) text = text.slice(1, -1);
  else if (text.length >= 2) {
    const first = text[0];
    if ((first === '"' || first === "'" || first === "`") && text[text.length - 1] === first) {
      text = text.slice(1, -1);
    }
  }
  const normalized = text.trim();
  return /^[a-z_][a-z0-9_]*$/.test(normalized) ? normalized : null;
}

function assignmentTargets(assignment: string): string[] {
  let depth = 0;
  let quote: string | null = null;
  for (let i = 0; i < assignment.length; i += 1) {
    const ch = assignment[i];
    if (quote !== null) {
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === "`") {
      quote = ch;
      continue;
    }
    if (ch === "(") depth += 1;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    else if (ch === "=" && depth === 0) {
      const target = assignment.slice(0, i).trim();
      const inner = target.startsWith("(") && target.endsWith(")") ? target.slice(1, -1) : target;
      return topLevelSegments(inner)
        .map(columnNameOf)
        .filter((column): column is string => column !== null);
    }
  }
  return [];
}

function assignsName(sql: string): boolean {
  return topLevelSegments(setClauseOf(sql)).some((assignment) => assignmentTargets(assignment).includes("name"));
}

function balancedParenBody(text: string, openIndex: number): string | null {
  if (text[openIndex] !== "(") return null;
  let depth = 0;
  let quote: string | null = null;
  for (let i = openIndex; i < text.length; i += 1) {
    const ch = text[i];
    if (quote !== null) {
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === "`") {
      quote = ch;
      continue;
    }
    if (ch === "(") depth += 1;
    else if (ch === ")") {
      depth -= 1;
      if (depth === 0) return text.slice(openIndex + 1, i);
    }
  }
  return null;
}

function quotedIdentifierPattern(pattern: string): string {
  return `(?:"${pattern}"|\`${pattern}\`|\\[${pattern}\\]|${pattern})`;
}

function guardPredicateOf(clause: string): "user" | "name" | "id" | null {
  const qualifier = `(?:${quotedIdentifierPattern("[a-z_][a-z0-9_]*")}\\s*\\.\\s*)?`;
  const column = (name: string): string => `${qualifier}${quotedIdentifierPattern(name)}`;
  if (new RegExp(`^${column("user_id")}\\s*=\\s*\\$\\w+$`).test(clause)) return "user";
  if (new RegExp(`^${column("name")}\\s*=\\s*\\$\\w+$`).test(clause)) return "name";
  if (new RegExp(`^${column("id")}\\s+is\\s+not\\s*\\$\\w+$`).test(clause)) return "id";
  return null;
}

function mainWhereIndex(sql: string): number {
  const match = /\bset\b/.exec(sql);
  if (!match) return -1;
  let depth = 0;
  let quote: string | null = null;
  for (let i = match.index + match[0].length; i < sql.length; i += 1) {
    const ch = sql[i];
    if (quote !== null) {
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === "`") {
      quote = ch;
      continue;
    }
    if (ch === "(") {
      depth += 1;
      continue;
    }
    if (ch === ")") {
      depth = Math.max(0, depth - 1);
      continue;
    }
    if (depth !== 0) continue;
    for (const keyword of ["where", "returning"]) {
      if (!sql.startsWith(keyword, i)) continue;
      const before = i === 0 ? " " : (sql[i - 1] ?? " ");
      const after = sql[i + keyword.length] ?? " ";
      if (/[a-z0-9_]/.test(before) || /[a-z0-9_]/.test(after)) continue;
      return keyword === "where" ? i : -1;
    }
  }
  return -1;
}

function renameGuardBodies(sql: string): { index: number; body: string; end: number }[] {
  const results: { index: number; body: string; end: number }[] = [];
  for (const match of sql.matchAll(/\bnot\s*(?:\(\s*)?exists\s*\(/g)) {
    const index = match.index ?? 0;
    const previous = /([a-z_][a-z0-9_]*)[\s(]*$/.exec(sql.slice(0, index));
    if (!previous) continue;
    if (previous[1] !== "and" && previous[1] !== "where") continue;
    const prefix = match[0];
    const openIndex = index + prefix.length - 1;
    const body = balancedParenBody(sql, openIndex);
    if (!body) continue;
    if (/^not\s*\(/.test(prefix)) {
      const wrapperOpen = index + prefix.indexOf("(");
      const wrapperBody = balancedParenBody(sql, wrapperOpen);
      if (!wrapperBody) continue;
      const trimmedWrapper = wrapperBody.trim();
      const existsPrefix = /^exists\s*\(/.exec(trimmedWrapper);
      if (!existsPrefix) continue;
      const closeIndex = existsPrefix[0].length + body.length;
      if (trimmedWrapper[closeIndex] !== ")") continue;
      if (trimmedWrapper.slice(closeIndex + 1).trim() !== "") continue;
      const wrapperClose = wrapperOpen + 1 + wrapperBody.length;
      results.push({ index, body, end: wrapperClose + 1 });
      continue;
    }
    const close = openIndex + 1 + body.length;
    results.push({ index, body, end: close + 1 });
  }
  return results;
}

function plainGuardSubquery(subquery: string): boolean {
  if ((subquery.match(/\bselect\b/g) ?? []).length !== 1) return false;
  if (/\b(?:group\s+by|having|offset|union|intersect|except)\b/.test(subquery)) return false;
  if ((subquery.match(/\blimit\b/g) ?? []).length > 1) return false;
  if (/\blimit\b/.test(subquery) && !/\blimit\s+1\s*$/.test(subquery)) return false;
  return true;
}

function mainWhereRegion(sql: string, whereStart: number): { text: string; end: number } {
  let depth = 0;
  let quote: string | null = null;
  for (let i = whereStart; i < sql.length; i += 1) {
    const ch = sql[i];
    if (quote !== null) {
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === "`") {
      quote = ch;
      continue;
    }
    if (ch === "[") {
      quote = "]";
      continue;
    }
    if (ch === "(") {
      depth += 1;
      continue;
    }
    if (ch === ")") {
      depth = Math.max(0, depth - 1);
      continue;
    }
    if (depth !== 0) continue;
    if (ch === ";") return { text: sql.slice(whereStart, i), end: i };
    const before = i === 0 ? " " : (sql[i - 1] ?? " ");
    if (/[a-z0-9_]/.test(before)) continue;
    if (/^(?:order\s+by|group\s+by|having|limit|returning)\b/.test(sql.slice(i))) {
      return { text: sql.slice(whereStart, i), end: i };
    }
  }
  return { text: sql.slice(whereStart), end: sql.length };
}

function stripQuotedLiterals(text: string): string {
  let result = "";
  let quote: string | null = null;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quote !== null) {
      if (ch === quote) quote = null;
      result += " ";
      continue;
    }
    if (ch === "'" || ch === '"' || ch === "`") {
      quote = ch;
      result += " ";
      continue;
    }
    if (ch === "[") {
      quote = "]";
      result += " ";
      continue;
    }
    result += ch;
  }
  return result;
}

function hasRenameGuard(sql: string): boolean {
  const whereStart = mainWhereIndex(sql);
  if (whereStart < 0) return false;
  const mainWhere = mainWhereRegion(sql, whereStart);
  if (/\bor\b/.test(stripQuotedLiterals(mainWhere.text))) return false;
  for (const entry of renameGuardBodies(sql)) {
    if (entry.index < whereStart || entry.index >= mainWhere.end) continue;
    const tail = sql.slice(entry.end);
    if (!/^[\s)]*(?:(?:and|order\s+by|group\s+by|having|limit|returning)\b|$)/.test(tail)) continue;
    const subquery = entry.body.trim();
    if (!/^select\b/.test(subquery)) continue;
    if (!plainGuardSubquery(subquery)) continue;
    if (!new RegExp(`\\bfrom\\s+${tableRef("teacher_groups")}(?:\\s|$)`).test(subquery)) continue;
    const where = whereClauseOf(subquery).replace(/[()]/g, " ").replace(/\s+/g, " ").trim();
    if (where === "" || /\bor\b/.test(where)) continue;
    const clauses = where.split(/\s+and\s+/).map((clause) => clause.trim());
    if (clauses.length !== 3) continue;
    const predicates = clauses.map(guardPredicateOf);
    if (predicates.some((predicate) => predicate === null)) continue;
    if (new Set(predicates).size === 3) return true;
  }
  return false;
}

function isRenameStatement(sql: string): boolean {
  const startsAsUpdate = new RegExp(
    `^update\\s+(?:or\\s+(?:rollback|abort|replace|fail|ignore)\\s+)?${tableRef("teacher_groups")}`,
  ).test(sql);
  return startsAsUpdate && assignsName(sql) && hasRenameGuard(sql) && (sql.match(/\bselect\b/g) ?? []).length === 1;
}

function referencesTable(sql: string, table: string): boolean {
  return new RegExp(tableRef(table)).test(sql);
}

function selectsAllColumns(sql: string): boolean {
  const qualifier = String.raw`(?:"[^"]*"|\[[^\]]*\]|\x60[^\x60]*\x60|[a-z_][a-z0-9_]*)`;
  return new RegExp(
    String.raw`(?:\bselect\b\s+(?:(?:distinct|all)\s+)?|,)\s*(?:${qualifier}\s*\.\s*)?\*\s*(?=,|from\b|$)`,
  ).test(sql);
}

function allowedGroupStatement(sql: string): boolean {
  if (
    /^select\s+id\s*,\s*name\s*,\s*strategy\s*,\s*sort_order\s*,\s*created_at\s*,\s*updated_at\s+from\s+teacher_groups\s+where\s+user_id\s*=\s*\$\w+\s+order\s+by\s+sort_order(?:\s+(?:asc|desc))?\s*,\s*created_at(?:\s+(?:asc|desc))?(?:\s*,\s*[a-z_][a-z0-9_]*(?:\s+(?:asc|desc))?)*$/.test(
      sql,
    )
  ) {
    return true;
  }
  if (isRenameStatement(sql)) return true;
  const selectCount = (sql.match(/\bselect\b/g) ?? []).length;
  return (
    selectCount === 1 &&
    /^select\b[\s\S]*\bfrom\s+teacher_groups\b[\s\S]*\bwhere\b[\s\S]*\bid\s*=\s*\$\w+\b/.test(sql) &&
    !whereMatchesColumn(sql, "name") &&
    !/\bor\b/.test(whereClauseOf(sql))
  );
}

function allowedBindingsStatement(sql: string): boolean {
  return /^select\s+traffic_class\s*,\s*group_id\s+from\s+teacher_group_bindings\s+where\s+user_id\s*=\s*\$\w+(?:\s+order\s+by\s+[a-z_][a-z0-9_]*(?:\s+(?:asc|desc))?(?:\s*,\s*[a-z_][a-z0-9_]*(?:\s+(?:asc|desc))?)*)?$/.test(
    sql,
  );
}

function probesUniqueness(sql: string): boolean {
  if (!/\bselect\b/.test(sql)) return false;
  const groupProbe =
    referencesTable(sql, "teacher_groups") &&
    (/\bname\b/.test(sql) || selectsAllColumns(sql)) &&
    !allowedGroupStatement(sql);
  const bindingProbe =
    referencesTable(sql, "teacher_group_bindings") &&
    (/\btraffic_class\b/.test(sql) || selectsAllColumns(sql)) &&
    !allowedBindingsStatement(sql);
  return groupProbe || bindingProbe;
}

function referencesRoutingTables(sql: string): boolean {
  return (
    referencesTable(sql, "teacher_groups") ||
    referencesTable(sql, "teacher_group_bindings") ||
    referencesTable(sql, "teacher_keys")
  );
}

function cteOverRoutingTables(file: string, sql: string): boolean {
  if (file === ROUTING_FILE) return /^with\b/.test(sql) || sql.includes("${");
  return referencesRoutingTables(sql) && (/^with\b/.test(sql) || sql.includes("${"));
}

function conflictPattern(columns: string, action: string): RegExp {
  const names = columns
    .split(",")
    .map((column) => column.trim())
    .filter((column) => column !== "");
  const quoted = (column: string): string => `["'\x60\\[]?${column}["'\x60\\]]?`;
  const quoteAll = (list: string[]): string => list.map(quoted).join("\\s*,\\s*");
  const orders = names.length === 2 ? [quoteAll(names), quoteAll([...names].reverse())] : [quoteAll(names)];
  const target = orders.map((order) => `\\(\\s*${order}\\s*\\)`).join("|");
  return new RegExp(`\\bon\\s+conflict(?:\\s*(?:${target}))?\\s+do\\s+${action.split(" ").join("\\s+")}`);
}

function whereClauseOf(sql: string): string {
  const match = sql.match(/\bwhere\b([\s\S]*?)(?:\border\s+by\b|\bgroup\s+by\b|\bhaving\b|\blimit\b|$)/);
  return match?.[1] ?? "";
}

function setClauseOf(sql: string): string {
  const match = /\bset\b/.exec(sql);
  if (!match) return "";
  const start = match.index + match[0].length;
  let depth = 0;
  let quote: string | null = null;
  for (let i = start; i < sql.length; i += 1) {
    const ch = sql[i];
    if (quote !== null) {
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === "`") {
      quote = ch;
      continue;
    }
    if (ch === "(") {
      depth += 1;
      continue;
    }
    if (ch === ")") {
      depth = Math.max(0, depth - 1);
      continue;
    }
    if (depth === 0) {
      for (const keyword of ["where", "returning"]) {
        if (sql.startsWith(keyword, i)) {
          const before = i === 0 ? " " : (sql[i - 1] ?? " ");
          const after = sql[i + keyword.length] ?? " ";
          if (!/[a-z0-9_]/.test(before) && !/[a-z0-9_]/.test(after)) return sql.slice(start, i);
        }
      }
    }
  }
  return sql.slice(start);
}

function whereMatchesColumn(sql: string, column: string): boolean {
  const qualified = `(?:[a-z_][a-z0-9_]*.)?${column}`;
  return new RegExp(`\\b${qualified}\\b`).test(whereClauseOf(sql));
}

test("routing group creates and bindings fold uniqueness into ON CONFLICT on their unique columns", () => {
  const groupInserts = insertsOf("teacher_groups");
  expect(groupInserts.length).toBeGreaterThan(0);
  expect(
    groupInserts.filter((sql) => !conflictPattern("user_id, name", "nothing").test(sql)),
    ALLOWED_IDIOMS,
  ).toEqual([]);

  const bindingInserts = insertsOf("teacher_group_bindings");
  expect(bindingInserts.length).toBeGreaterThan(0);
  expect(
    bindingInserts.filter((sql) => !conflictPattern("user_id, traffic_class", "update").test(sql)),
    ALLOWED_IDIOMS,
  ).toEqual([]);
  expect(
    conflictPattern("user_id, name", "nothing").test(
      "insert into teacher_groups (id, user_id, name) values ($id, $uid, $name) on conflict do nothing",
    ),
  ).toBe(true);
  expect(
    conflictPattern("user_id, name", "nothing").test(
      'insert into teacher_groups (id, user_id, name) values ($id, $uid, $name) on conflict ("user_id", "name") do nothing',
    ),
  ).toBe(true);
  expect(
    conflictPattern("user_id, name", "nothing").test(
      "insert into teacher_groups (id, user_id, name) values ($id, $uid, $name) on conflict (name, user_id) do nothing",
    ),
  ).toBe(true);
  expect(
    conflictPattern("user_id, name", "nothing").test(
      "insert into teacher_groups (id, user_id, name) values ($id, $uid, $name) on conflict (user_id) do nothing",
    ),
  ).toBe(false);
  expect(
    conflictPattern("user_id, traffic_class", "update").test(
      "insert into teacher_group_bindings (user_id, traffic_class, group_id, updated_at) values ($uid, $tc, $gid, $at) on conflict (traffic_class, user_id) do update set group_id = $gid",
    ),
  ).toBe(true);
});

test("routing group renames fold the unique-name clash into the UPDATE with NOT EXISTS", () => {
  const nameUpdates = updatesOf("teacher_groups").filter(assignsName);
  expect(nameUpdates.length).toBeGreaterThan(0);
  expect(
    nameUpdates.filter((sql) => !hasRenameGuard(sql)),
    ALLOWED_IDIOMS,
  ).toEqual([]);
  const guarded = [
    "update teacher_groups set name = $name where id = $id and user_id = $uid and not exists (select 1 from teacher_groups where name = $name and user_id = $uid and id is not $id)",
    "update teacher_groups set name = $name where id = $id and user_id = $uid and not exists (select 1 from teacher_groups where (user_id = $uid and name = $name and id is not $id))",
    "update teacher_groups set name = $name where id = $id and user_id = $uid and not exists (select g.name from teacher_groups as g where g.id is not $id and g.user_id = $uid and g.name = $name limit 1)",
    "update teacher_groups set name = $name where not exists (select 1 from teacher_groups where user_id = $uid and name = $name and id is not $id) and id = $id and user_id = $uid",
    "update teacher_groups set name = $name where id = $id and user_id = $uid and (not exists (select 1 from teacher_groups where user_id = $uid and name = $name and id is not $id))",
    "update teacher_groups set name = $name where id = $id and user_id = $uid and not (exists (select 1 from teacher_groups where user_id = $uid and name = $name and id is not $id))",
    "update teacher_groups set name = $name where id = $id and user_id = $uid and not(exists (select 1 from teacher_groups where user_id = $uid and name = $name and id is not $id))",
    "update teacher_groups set name = $name where id = $id and user_id = $uid and name != 'or' and not exists (select 1 from teacher_groups where user_id = $uid and name = $name and id is not $id)",
    "update teacher_groups set name = $name where id = $id and user_id = $uid and name != 'it''s or' and not exists (select 1 from teacher_groups where user_id = $uid and name = $name and id is not $id)",
    'update teacher_groups set name = $name where id = $id and user_id = $uid and name != "or" and not exists (select 1 from teacher_groups where user_id = $uid and name = $name and id is not $id)',
    "update teacher_groups set name = $name where id = $id and user_id = $uid and name != 'limit' and not exists (select 1 from teacher_groups where user_id = $uid and name = $name and id is not $id)",
    'update teacher_groups set name = $name where id = $id and user_id = $uid and not exists (select 1 from teacher_groups where "user_id" = $uid and "name" = $name and "id" is not $id)',
    'update teacher_groups set name = $name where id = $id and user_id = $uid and not exists (select 1 from teacher_groups where "user_id" = $uid and `name` = $name and [id] is not $id)',
    'update teacher_groups set name = $name where id = $id and user_id = $uid and not exists (select 1 from teacher_groups as g where "g"."user_id" = $uid and "g"."name" = $name and "g"."id" is not $id)',
  ];
  for (const sql of guarded) {
    expect(hasRenameGuard(sql), sql).toBe(true);
    expect(isRenameStatement(sql), sql).toBe(true);
  }
  expect(hasRenameGuard("update teacher_groups set name = $name where id = $id and user_id = $uid")).toBe(false);
  for (const quotedLiteralSql of [
    "update teacher_groups set name = $name where id = $id and user_id = $uid and not exists (select 1 from teacher_groups where 'user_id' = $uid and 'name' = $name and 'id' is not $id)",
    "update teacher_groups set name = $name where id = $id and user_id = $uid and not exists (select 1 from teacher_groups where user_id = $uid and 'name' = $name and id is not $id)",
    "update teacher_groups set name = $name where id = $id and user_id = $uid and not exists (select 1 from teacher_groups as g where 'g'.user_id = $uid and 'g'.name = $name and 'g'.id is not $id)",
  ]) {
    expect(hasRenameGuard(quotedLiteralSql), quotedLiteralSql).toBe(false);
    expect(isRenameStatement(quotedLiteralSql), quotedLiteralSql).toBe(false);
  }
  expect(
    hasRenameGuard(
      "update teacher_groups set name = $name where id = $id and user_id = $uid and not exists (select 1 from teacher_groups where user_id = $uid and name = $name and id is not $id and 1 = 0)",
    ),
  ).toBe(false);
  expect(
    hasRenameGuard(
      "update teacher_groups set name = $name where id = $id and user_id = $uid or not exists (select 1 from teacher_groups where user_id = $uid and name = $name and id is not $id)",
    ),
  ).toBe(false);
  expect(
    hasRenameGuard(
      "update teacher_groups set name = $name where id = $id and user_id = $uid and (not exists (select 1 from teacher_groups where user_id = $uid and name = $name and id is not $id)) or 1 = 1",
    ),
  ).toBe(false);
  expect(
    isRenameStatement(
      "update teacher_groups set name = $name, updated_at = case when 1 = 1 and not exists (select 1 from teacher_groups where user_id = $uid and name = $name and id is not $id) then $at else $at end where id = $id and user_id = $uid",
    ),
  ).toBe(false);
  const guardedLimitOne =
    "update teacher_groups set name = $name where id = $id and user_id = $uid and not exists (select 1 from teacher_groups where user_id = $uid and name = $name and id is not $id limit 1)";
  expect(hasRenameGuard(guardedLimitOne)).toBe(true);
  for (const suffix of ["limit 0", "limit 2", "group by 1 having 0", "offset 1", "limit 1 offset 0", "limit 1, 0"]) {
    const mutated = `update teacher_groups set name = $name where id = $id and user_id = $uid and not exists (select 1 from teacher_groups where user_id = $uid and name = $name and id is not $id ${suffix})`;
    expect(hasRenameGuard(mutated), suffix).toBe(false);
  }
  const plainGuard = `${guarded[0]}`;
  for (const tail of [" = 0", " = 1", " + 0", " is not 1"]) {
    expect(hasRenameGuard(`${plainGuard}${tail}`), tail).toBe(false);
    expect(isRenameStatement(`${plainGuard}${tail}`), tail).toBe(false);
  }
  expect(
    hasRenameGuard(
      "update teacher_groups set name = $name where id = $id and user_id = $uid and not (exists (select 1 from teacher_groups where user_id = $uid and name = $name and id is not $id limit 0))",
    ),
  ).toBe(false);
  const returningGuard =
    "update teacher_groups set name = $name where id = $id and user_id = $uid returning 1 and not exists (select 1 from teacher_groups where user_id = $uid and name = $name and id is not $id)";
  expect(hasRenameGuard(returningGuard)).toBe(false);
  expect(isRenameStatement(returningGuard)).toBe(false);
  expect(
    hasRenameGuard(
      "update teacher_groups set name = $name where id = $id and user_id = $uid order by 1 and not exists (select 1 from teacher_groups where user_id = $uid and name = $name and id is not $id)",
    ),
  ).toBe(false);
  expect(
    hasRenameGuard(
      "update teacher_groups set name = $name where id = $id and user_id = $uid and name != 'limit' or 1 = 1 and not exists (select 1 from teacher_groups where user_id = $uid and name = $name and id is not $id)",
    ),
  ).toBe(false);
});

test("routing handlers never probe uniqueness with a standalone SELECT or subquery before writing", () => {
  const probes = routingStatements
    .filter(({ file, sql }) => probesUniqueness(sql) || cteOverRoutingTables(file, sql))
    .map(({ file, sql }) => `${file}: ${sql}`);
  expect(probes, ALLOWED_IDIOMS).toEqual([]);
  expect(
    allowedGroupStatement(
      "select id, name, strategy, sort_order, created_at, updated_at from teacher_groups where user_id = $uid order by sort_order, created_at, id",
    ),
  ).toBe(true);
  expect(
    allowedGroupStatement(
      "select id, name, strategy, sort_order, created_at, updated_at from teacher_groups where user_id = $uid order by sort_order, created_at desc, id",
    ),
  ).toBe(true);
  expect(
    allowedBindingsStatement(
      "select traffic_class, group_id from teacher_group_bindings where user_id = $uid order by traffic_class",
    ),
  ).toBe(true);
  expect(
    allowedBindingsStatement(
      "select traffic_class, group_id from teacher_group_bindings where user_id = $uid order by traffic_class desc",
    ),
  ).toBe(true);
  expect(probesUniqueness("select name from teacher_groups where user_id = $uid")).toBe(true);
  expect(probesUniqueness("select id, name from teacher_groups where user_id = $uid order by sort_order")).toBe(true);
});

test("teacher key upsert keeps its atomic ON CONFLICT form on (user_id, provider_id)", () => {
  const keyInserts = insertsOf("teacher_keys");
  expect(keyInserts.length).toBeGreaterThan(0);
  expect(
    keyInserts.filter((sql) => !conflictPattern("user_id, provider_id", "update").test(sql)),
    ALLOWED_IDIOMS,
  ).toEqual([]);
});
