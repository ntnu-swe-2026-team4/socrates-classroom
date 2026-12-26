import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { parseSync } from "vite";
import { expect, test } from "vitest";

const WEB_ROOT = join(import.meta.dirname, "../../..");
const SCAN_ROOT = join(WEB_ROOT, "src");

interface AllowedMessageRead {
  file: string;
  line: string;
  reason: string;
}

const ALLOWED_MESSAGE_READS: readonly AllowedMessageRead[] = [
  {
    file: "src/routes/reset-password.tsx",
    line: '{state.message ? t(state.message) : t("common_error")}',
    reason: "state.message is a MessageKey selected by the route and rendered through t(), not a caught Error",
  },
];

const BASE_ERROR_NAMES = ["err", "error", "caught", "exception"];
const BASE_NAME_SET = new Set(BASE_ERROR_NAMES);

const RESERVED_NAMES = new Set([
  "async",
  "await",
  "function",
  "new",
  "null",
  "undefined",
  "true",
  "false",
  "void",
  "typeof",
  "return",
  "class",
]);

const LEAK_KEYS = new Set(["message", "stack", "cause", "toJSON", "toString", "toLocaleString"]);

const STRING_METHODS = new Set([
  "at",
  "charAt",
  "concat",
  "match",
  "matchAll",
  "normalize",
  "padEnd",
  "padStart",
  "repeat",
  "replace",
  "replaceAll",
  "slice",
  "split",
  "substr",
  "substring",
  "toLocaleLowerCase",
  "toLocaleUpperCase",
  "toLowerCase",
  "toUpperCase",
  "trim",
  "trimEnd",
  "trimStart",
  "valueOf",
]);

const GLOBAL_OBJECTS = new Set(["window", "globalThis", "self"]);

const DOM_STRING_PROPS = new Set([
  "textContent",
  "innerText",
  "innerHTML",
  "outerHTML",
  "outerText",
  "title",
  "value",
  "defaultValue",
  "nodeValue",
  "className",
  "id",
  "href",
  "src",
  "alt",
  "placeholder",
  "cssText",
]);

const DOM_STRING_SINKS = new Set([
  "setAttribute",
  "setAttributeNS",
  "append",
  "prepend",
  "before",
  "after",
  "replaceWith",
  "replaceChildren",
  "insertAdjacentText",
  "insertAdjacentHTML",
  "createTextNode",
  "fillText",
  "strokeText",
  "writeText",
  "setRangeText",
  "setProperty",
]);

const DIALOG_SINKS = new Set(["alert", "confirm", "prompt"]);

interface AstNode {
  type: string;
  start: number;
  end: number;
  [key: string]: unknown;
}

interface ParamAccess {
  index: number;
  path: string[];
}

interface ErrorCauseParam extends ParamAccess {
  kind: "options" | "value";
}

interface ErrorClassInfo {
  messageParams: ParamAccess[];
  causeParams: ErrorCauseParam[];
}

interface ClassRecord {
  superName: string | null;
  ctor: AstNode | null;
}

interface CaughtNames {
  all: Set<string>;
  derived: Set<string>;
  causeCarriers: Set<string>;
  errorClasses: Map<string, ErrorClassInfo>;
}

interface HandlerDefinition {
  fn: AstNode;
  start: number;
}

function isNode(value: unknown): value is AstNode {
  if (typeof value !== "object" || value === null) return false;
  if (!("type" in value)) return false;
  return typeof value.type === "string";
}

function nodeField(node: AstNode, key: string): AstNode | null {
  const value = node[key];
  return isNode(value) ? value : null;
}

function nodesField(node: AstNode, key: string): AstNode[] {
  const value = node[key];
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is AstNode => isNode(item));
}

function stringField(node: AstNode, key: string): string | null {
  const value = node[key];
  return typeof value === "string" ? value : null;
}

function walkAst(node: AstNode, visit: (node: AstNode) => void): void {
  visit(node);
  for (const [key, value] of Object.entries(node)) {
    if (key === "type" || key === "start" || key === "end") continue;
    if (isNode(value)) walkAst(value, visit);
    else if (Array.isArray(value)) {
      for (const item of value) {
        if (isNode(item)) walkAst(item, visit);
      }
    }
  }
}

const UNWRAP_TYPES = new Set([
  "ChainExpression",
  "TSAsExpression",
  "TSSatisfiesExpression",
  "TSNonNullExpression",
  "TSTypeAssertion",
  "TSInstantiationExpression",
  "ParenthesizedExpression",
]);

function unwrapExpression(expr: AstNode): AstNode {
  let current = expr;
  for (let depth = 0; depth < 32; depth += 1) {
    if (!UNWRAP_TYPES.has(current.type)) return current;
    const inner = nodeField(current, "expression");
    if (!inner) return current;
    current = inner;
  }
  return current;
}

function staticStringValue(node: AstNode | null): string | null {
  if (!node) return null;
  const inner = unwrapExpression(node);
  if (inner.type === "Literal") {
    const value = inner.value;
    return typeof value === "string" ? value : null;
  }
  if (inner.type === "TemplateLiteral") {
    if (nodesField(inner, "expressions").length > 0) return null;
    const first = nodesField(inner, "quasis")[0];
    if (!first) return null;
    const templateValue = first.value;
    if (typeof templateValue !== "object" || templateValue === null) return null;
    const cooked = "cooked" in templateValue ? templateValue.cooked : null;
    if (typeof cooked === "string") return cooked;
    const raw = "raw" in templateValue ? templateValue.raw : null;
    return typeof raw === "string" ? raw : null;
  }
  return null;
}

interface MemberInfo {
  name: string | null;
  staticName: string | null;
  computed: boolean;
}

function memberPropertyInfo(node: AstNode): MemberInfo | null {
  if (node.type !== "MemberExpression") return null;
  const computed = node.computed === true;
  const property = nodeField(node, "property");
  if (!computed) {
    const name = property && property.type === "Identifier" ? stringField(property, "name") : null;
    return { name, staticName: name, computed };
  }
  const staticName = staticStringValue(property);
  return { name: staticName, staticName, computed };
}

function propertyKeyName(property: AstNode): string | null {
  const computed = property.computed === true;
  const key = nodeField(property, "key");
  if (!key) return null;
  if (!computed && key.type === "Identifier") return stringField(key, "name");
  if (!computed && key.type === "Literal") {
    const value = key.value;
    return typeof value === "string" ? value : null;
  }
  return staticStringValue(key);
}

const CALLABLE_ERROR_CTORS = new Set([
  "AggregateError",
  "Error",
  "EvalError",
  "RangeError",
  "ReferenceError",
  "SyntaxError",
  "TypeError",
  "URIError",
]);

function errorLikeCtorName(node: AstNode): string | null {
  const unwrapped = unwrapExpression(node);
  const callee = nodeField(unwrapped, "callee");
  const name = callee ? globalIdentifierName(callee) : null;
  if (!name) return null;
  if (unwrapped.type === "CallExpression") return CALLABLE_ERROR_CTORS.has(name) ? name : null;
  if (name === "DOMException" || name.endsWith("Error")) return name;
  return null;
}

function bindingAccessPath(pattern: AstNode, name: string, path: string[]): string[] | null {
  if (pattern.type === "AssignmentPattern") {
    const left = nodeField(pattern, "left");
    return left ? bindingAccessPath(left, name, path) : null;
  }
  if (pattern.type === "TSParameterProperty") {
    const inner = nodeField(pattern, "parameter");
    return inner ? bindingAccessPath(inner, name, path) : null;
  }
  if (pattern.type === "RestElement") {
    const argument = nodeField(pattern, "argument");
    return argument ? bindingAccessPath(argument, name, path) : null;
  }
  if (pattern.type === "Identifier") {
    return stringField(pattern, "name") === name ? path : null;
  }
  if (pattern.type === "ObjectPattern") {
    for (const property of nodesField(pattern, "properties")) {
      if (property.type === "RestElement") {
        const argument = nodeField(property, "argument");
        if (!argument) continue;
        if (argument.type === "Identifier" && stringField(argument, "name") === name) return path;
        const found = bindingAccessPath(argument, name, path);
        if (found) return found;
        continue;
      }
      if (property.type !== "Property") continue;
      const keyName = propertyKeyName(property);
      const value = nodeField(property, "value");
      if (!keyName || !value) continue;
      const found = bindingAccessPath(value, name, [...path, keyName]);
      if (found) return found;
    }
    return null;
  }
  if (pattern.type === "ArrayPattern") {
    const elements = nodesField(pattern, "elements");
    for (let index = 0; index < elements.length; index += 1) {
      const element = elements[index];
      if (!element) continue;
      const found = bindingAccessPath(element, name, [...path, String(index)]);
      if (found) return found;
    }
  }
  return null;
}

function paramAccessOf(fn: AstNode, name: string): ParamAccess | null {
  if (!name) return null;
  const params = nodesField(fn, "params");
  for (let index = 0; index < params.length; index += 1) {
    const param = params[index];
    if (!param) continue;
    const path = bindingAccessPath(param, name, []);
    if (path) return { index, path };
  }
  return null;
}

function findSuperCall(node: AstNode, root: AstNode, depth = 0): AstNode | null {
  if (depth > 16) return null;
  if (node !== root && isFunctionNode(node)) return null;
  if (node.type === "CallExpression") {
    const callee = nodeField(node, "callee");
    const inner = callee ? unwrapExpression(callee) : null;
    if (inner?.type === "Super") return node;
  }
  for (const [key, value] of Object.entries(node)) {
    if (key === "type" || key === "start" || key === "end") continue;
    if (isNode(value)) {
      const found = findSuperCall(value, root, depth + 1);
      if (found) return found;
    } else if (Array.isArray(value)) {
      for (const item of value) {
        if (!isNode(item)) continue;
        const found = findSuperCall(item, root, depth + 1);
        if (found) return found;
      }
    }
  }
  return null;
}

function pushParamAccess(out: ParamAccess[], access: ParamAccess): void {
  const key = `${access.index}\u0000${access.path.join("\u0000")}`;
  if (out.some((item) => `${item.index}\u0000${item.path.join("\u0000")}` === key)) return;
  out.push({ index: access.index, path: [...access.path] });
}

function memberAccessOf(node: AstNode, ctor: AstNode): ParamAccess | null {
  const inner = unwrapExpression(node);
  if (inner.type === "Identifier") return paramAccessOf(ctor, stringField(inner, "name") ?? "");
  if (inner.type !== "MemberExpression") return null;
  const info = memberPropertyInfo(inner);
  if (!info || info.name === null) return null;
  const object = nodeField(inner, "object");
  if (!object) return null;
  const base = memberAccessOf(object, ctor);
  if (!base) return null;
  return { index: base.index, path: [...base.path, info.name] };
}

function collectParamAccesses(expr: AstNode, ctor: AstNode, out: ParamAccess[]): void {
  const node = unwrapExpression(expr);
  if (node.type === "Identifier") {
    const access = paramAccessOf(ctor, stringField(node, "name") ?? "");
    if (access) pushParamAccess(out, access);
    return;
  }
  if (node.type === "MemberExpression") {
    const access = memberAccessOf(node, ctor);
    if (access) {
      pushParamAccess(out, access);
      return;
    }
    const object = nodeField(node, "object");
    if (object) collectParamAccesses(object, ctor, out);
    if (node.computed === true) {
      const property = nodeField(node, "property");
      if (property) collectParamAccesses(property, ctor, out);
    }
    return;
  }
  if (node.type === "ObjectExpression") {
    for (const property of nodesField(node, "properties")) {
      if (property.type === "SpreadElement") {
        const argument = nodeField(property, "argument");
        if (argument) collectParamAccesses(argument, ctor, out);
        continue;
      }
      if (property.type !== "Property") continue;
      if (property.computed === true) {
        const key = nodeField(property, "key");
        if (key) collectParamAccesses(key, ctor, out);
      }
      const value = nodeField(property, "value");
      if (value) collectParamAccesses(value, ctor, out);
    }
    return;
  }
  if (node.type === "Property") {
    const value = nodeField(node, "value");
    if (value) collectParamAccesses(value, ctor, out);
    return;
  }
  if (node.type === "SpreadElement") {
    const argument = nodeField(node, "argument");
    if (argument) collectParamAccesses(argument, ctor, out);
    return;
  }
  if (isFunctionNode(node)) return;
  if (node.type === "CallExpression" || node.type === "NewExpression") {
    const callee = nodeField(node, "callee");
    if (callee) {
      const innerCallee = unwrapExpression(callee);
      if (innerCallee.type !== "Identifier") collectParamAccesses(innerCallee, ctor, out);
    }
    for (const argument of nodesField(node, "arguments")) collectParamAccesses(argument, ctor, out);
    return;
  }
  if (node.type === "TaggedTemplateExpression") {
    const tag = nodeField(node, "tag");
    if (tag) {
      const innerTag = unwrapExpression(tag);
      if (innerTag.type !== "Identifier") collectParamAccesses(innerTag, ctor, out);
    }
    const quasi = nodeField(node, "quasi");
    if (quasi) collectParamAccesses(quasi, ctor, out);
    return;
  }
  for (const [key, value] of Object.entries(node)) {
    if (key === "type" || key === "start" || key === "end") continue;
    if (isNode(value)) collectParamAccesses(value, ctor, out);
    else if (Array.isArray(value)) {
      for (const item of value) {
        if (isNode(item)) collectParamAccesses(item, ctor, out);
      }
    }
  }
}

function pushValueAtPath(expr: AstNode, path: string[], out: AstNode[]): void {
  const node = unwrapExpression(expr);
  const head = path[0];
  if (head === undefined) {
    out.push(node);
    return;
  }
  const rest = path.slice(1);
  if (node.type === "ConditionalExpression") {
    const consequent = nodeField(node, "consequent");
    const alternate = nodeField(node, "alternate");
    if (consequent) pushValueAtPath(consequent, path, out);
    if (alternate) pushValueAtPath(alternate, path, out);
    return;
  }
  if (node.type === "LogicalExpression") {
    const left = nodeField(node, "left");
    const right = nodeField(node, "right");
    if (left) pushValueAtPath(left, path, out);
    if (right) pushValueAtPath(right, path, out);
    return;
  }
  if (node.type === "SequenceExpression") {
    const expressions = nodesField(node, "expressions");
    const last = expressions[expressions.length - 1];
    if (last) pushValueAtPath(last, path, out);
    return;
  }
  if (node.type === "AwaitExpression") {
    const argument = nodeField(node, "argument");
    if (argument) pushValueAtPath(argument, path, out);
    return;
  }
  if (node.type === "ObjectExpression") {
    let matched: AstNode | null = null;
    let spreads: AstNode[] = [];
    for (const property of nodesField(node, "properties")) {
      if (property.type === "SpreadElement") {
        const argument = nodeField(property, "argument");
        if (argument) spreads.push(argument);
        continue;
      }
      if (property.type !== "Property") continue;
      if (propertyKeyName(property) !== head) continue;
      const value = nodeField(property, "value");
      if (!value) continue;
      matched = value;
      spreads = [];
    }
    if (matched) {
      pushValueAtPath(matched, rest, out);
      for (const spread of spreads) pushValueAtPath(spread, path, out);
      return;
    }
    for (const spread of spreads) pushValueAtPath(spread, path, out);
    return;
  }
  if (node.type === "ArrayExpression") {
    const index = Number(head);
    if (Number.isInteger(index) && index >= 0) {
      const element = nodesField(node, "elements")[index];
      if (element) pushValueAtPath(element, rest, out);
    }
    return;
  }
  out.push(node);
}

function valuesAtPath(expr: AstNode, path: string[]): AstNode[] {
  const out: AstNode[] = [];
  pushValueAtPath(expr, path, out);
  return out;
}

function visitValueAtPath(
  expr: AstNode,
  path: string[],
  ctor: AstNode,
  onValue: (node: AstNode) => void,
  onAccess: (access: ParamAccess) => void,
): void {
  const node = unwrapExpression(expr);
  const head = path[0];
  if (head === undefined) {
    onValue(node);
    return;
  }
  const rest = path.slice(1);
  if (node.type === "ConditionalExpression") {
    const consequent = nodeField(node, "consequent");
    const alternate = nodeField(node, "alternate");
    if (consequent) visitValueAtPath(consequent, path, ctor, onValue, onAccess);
    if (alternate) visitValueAtPath(alternate, path, ctor, onValue, onAccess);
    return;
  }
  if (node.type === "LogicalExpression") {
    const left = nodeField(node, "left");
    const right = nodeField(node, "right");
    if (left) visitValueAtPath(left, path, ctor, onValue, onAccess);
    if (right) visitValueAtPath(right, path, ctor, onValue, onAccess);
    return;
  }
  if (node.type === "SequenceExpression") {
    const expressions = nodesField(node, "expressions");
    const last = expressions[expressions.length - 1];
    if (last) visitValueAtPath(last, path, ctor, onValue, onAccess);
    return;
  }
  if (node.type === "AwaitExpression") {
    const argument = nodeField(node, "argument");
    if (argument) visitValueAtPath(argument, path, ctor, onValue, onAccess);
    return;
  }
  if (node.type === "ObjectExpression") {
    let matched: AstNode | null = null;
    let spreads: AstNode[] = [];
    for (const property of nodesField(node, "properties")) {
      if (property.type === "SpreadElement") {
        const argument = nodeField(property, "argument");
        if (argument) spreads.push(argument);
        continue;
      }
      if (property.type !== "Property") continue;
      if (propertyKeyName(property) !== head) continue;
      const value = nodeField(property, "value");
      if (!value) continue;
      matched = value;
      spreads = [];
    }
    if (matched) {
      visitValueAtPath(matched, rest, ctor, onValue, onAccess);
      for (const spread of spreads) visitValueAtPath(spread, path, ctor, onValue, onAccess);
      return;
    }
    for (const spread of spreads) visitValueAtPath(spread, path, ctor, onValue, onAccess);
    return;
  }
  if (node.type === "ArrayExpression") {
    const index = Number(head);
    if (Number.isInteger(index) && index >= 0) {
      const element = nodesField(node, "elements")[index];
      if (element) visitValueAtPath(element, rest, ctor, onValue, onAccess);
    }
    return;
  }
  const accesses: ParamAccess[] = [];
  collectParamAccesses(node, ctor, accesses);
  for (const access of accesses) {
    onAccess({ index: access.index, path: [...access.path, ...path] });
  }
}

function collectAccessesAtPath(expr: AstNode, path: string[], ctor: AstNode): ParamAccess[] {
  const out: ParamAccess[] = [];
  visitValueAtPath(
    expr,
    path,
    ctor,
    (valueNode) => collectParamAccesses(valueNode, ctor, out),
    (access) => pushParamAccess(out, access),
  );
  return out;
}

function collectCauseAccesses(
  expression: AstNode,
  causeSpec: ErrorCauseParam,
  ctor: AstNode,
): { access: ParamAccess; kind: "options" | "value" }[] {
  const out: { access: ParamAccess; kind: "options" | "value" }[] = [];
  const add = (access: ParamAccess, kind: "options" | "value"): void => {
    const key = `${access.index}\u0000${access.path.join("\u0000")}\u0000${kind}`;
    if (out.some((item) => `${item.access.index}\u0000${item.access.path.join("\u0000")}\u0000${item.kind}` === key))
      return;
    out.push({ access: { index: access.index, path: [...access.path] }, kind });
  };
  if (causeSpec.kind === "value") {
    for (const access of collectAccessesAtPath(expression, causeSpec.path, ctor)) add(access, "value");
    return out;
  }
  visitValueAtPath(
    expression,
    causeSpec.path,
    ctor,
    (valueNode) => {
      const unwrapped = unwrapExpression(valueNode);
      if (unwrapped.type === "ObjectExpression") {
        for (const access of collectAccessesAtPath(unwrapped, ["cause"], ctor)) add(access, "value");
        return;
      }
      const accesses: ParamAccess[] = [];
      collectParamAccesses(unwrapped, ctor, accesses);
      for (const access of accesses) add(access, "options");
    },
    (access) => add(access, "options"),
  );
  return out;
}

function mayBeRawAtPath(expr: AstNode, path: string[], state: CaughtNames, withCarry: boolean): boolean {
  return valuesAtPath(expr, path).some(
    (value) => mayBeRawValue(value, state) || (withCarry && carriesRawError(value, state)),
  );
}

function optionsAtPathHasRawCause(expr: AstNode, path: string[], state: CaughtNames): boolean {
  return valuesAtPath(expr, path).some((value) => {
    const unwrapped = unwrapExpression(value);
    return unwrapped.type === "ObjectExpression" && objectExpressionHasRawCause(unwrapped, state);
  });
}

interface RestSpreadInfo {
  superIndex: number;
  paramIndex: number;
}

function restSpreadOf(superArgs: AstNode[], ctor: AstNode): RestSpreadInfo | null {
  for (let index = 0; index < superArgs.length; index += 1) {
    const arg = superArgs[index];
    if (!arg) continue;
    const inner = unwrapExpression(arg);
    if (inner.type !== "SpreadElement") continue;
    const argument = nodeField(inner, "argument");
    if (!argument) continue;
    const target = unwrapExpression(argument);
    if (target.type !== "Identifier") continue;
    const access = paramAccessOf(ctor, stringField(target, "name") ?? "");
    if (!access || access.path.length > 0) continue;
    const rawParam = nodesField(ctor, "params")[access.index];
    if (rawParam?.type !== "RestElement") continue;
    return { superIndex: index, paramIndex: access.index };
  }
  return null;
}

function defaultErrorClassInfo(): ErrorClassInfo {
  return { messageParams: [{ index: 0, path: [] }], causeParams: [{ index: 1, kind: "options", path: [] }] };
}

function builtinErrorClassInfo(name: string | null): ErrorClassInfo | null {
  if (name === "AggregateError") {
    return { messageParams: [{ index: 1, path: [] }], causeParams: [{ index: 2, kind: "options", path: [] }] };
  }
  if (name === "DOMException") {
    return {
      messageParams: [
        { index: 0, path: [] },
        { index: 1, path: [] },
      ],
      causeParams: [],
    };
  }
  if (name?.endsWith("Error")) return defaultErrorClassInfo();
  return null;
}

function analyzeConstructor(ctor: AstNode, parentInfo: ErrorClassInfo): ErrorClassInfo {
  const superCall = findSuperCall(ctor, ctor);
  const superArgs = superCall ? nodesField(superCall, "arguments") : [];
  const spread = restSpreadOf(superArgs, ctor);
  const messageMap = new Map<string, ParamAccess>();
  const causeParams: ErrorCauseParam[] = [];
  const addMessage = (access: ParamAccess): void => {
    if (access.index < 0) return;
    const key = `${access.index}\u0000${access.path.join("\u0000")}`;
    if (messageMap.has(key)) return;
    messageMap.set(key, { index: access.index, path: [...access.path] });
  };
  const addCause = (access: ParamAccess, kind: "options" | "value"): void => {
    if (access.index < 0) return;
    const pathKey = access.path.join("\u0000");
    if (
      causeParams.some(
        (param) => param.index === access.index && param.kind === kind && param.path.join("\u0000") === pathKey,
      )
    ) {
      return;
    }
    causeParams.push({ index: access.index, kind, path: [...access.path] });
  };
  const mappedChildIndex = (parentIndex: number): number | null => {
    if (!spread || parentIndex < spread.superIndex) return null;
    return spread.paramIndex + (parentIndex - spread.superIndex);
  };
  const parentArgument = (parentIndex: number): AstNode | null => {
    if (spread && parentIndex >= spread.superIndex) return null;
    return superArgs[parentIndex] ?? null;
  };
  let foundMessageProperty = false;
  for (const arg of superArgs) {
    if (!arg) continue;
    const inner = unwrapExpression(arg);
    if (inner.type !== "ObjectExpression") continue;
    for (const property of nodesField(inner, "properties")) {
      if (property.type !== "Property") continue;
      if (propertyKeyName(property) !== "message") continue;
      foundMessageProperty = true;
      const value = nodeField(property, "value");
      if (!value) continue;
      const accesses: ParamAccess[] = [];
      collectParamAccesses(value, ctor, accesses);
      for (const access of accesses) addMessage(access);
    }
  }
  if (!foundMessageProperty) {
    for (const messageSpec of parentInfo.messageParams) {
      const mapped = mappedChildIndex(messageSpec.index);
      if (mapped !== null) {
        addMessage({ index: mapped, path: messageSpec.path });
        continue;
      }
      const expression = parentArgument(messageSpec.index);
      if (!expression) continue;
      for (const access of collectAccessesAtPath(expression, messageSpec.path, ctor)) addMessage(access);
    }
  }
  for (const causeSpec of parentInfo.causeParams) {
    const mapped = mappedChildIndex(causeSpec.index);
    if (mapped !== null) {
      addCause({ index: mapped, path: causeSpec.path }, causeSpec.kind);
      continue;
    }
    const expression = parentArgument(causeSpec.index);
    if (!expression) continue;
    for (const entry of collectCauseAccesses(expression, causeSpec, ctor)) addCause(entry.access, entry.kind);
  }
  const constructorBody = nodeField(ctor, "body");
  if (constructorBody) {
    walkAst(constructorBody, (candidate) => {
      if (candidate.type !== "AssignmentExpression") return;
      const left = nodeField(candidate, "left");
      const right = nodeField(candidate, "right");
      if (!left || !right || left.type !== "MemberExpression") return;
      const info = memberPropertyInfo(left);
      if (!info || info.computed || info.name !== "cause") return;
      const object = nodeField(left, "object");
      if (!object || unwrapExpression(object).type !== "ThisExpression") return;
      const accesses: ParamAccess[] = [];
      collectParamAccesses(right, ctor, accesses);
      for (const access of accesses) addCause(access, "value");
    });
  }
  const messageParams = [...messageMap.values()].sort((a, b) => {
    if (a.index !== b.index) return a.index - b.index;
    return a.path.join("\u0000").localeCompare(b.path.join("\u0000"));
  });
  return { messageParams, causeParams };
}

function classRecordOf(node: AstNode): ClassRecord | null {
  const body = nodeField(node, "body");
  if (!body) return null;
  const superClass = nodeField(node, "superClass");
  const superInner = superClass ? unwrapExpression(superClass) : null;
  const superName = superInner?.type === "Identifier" ? stringField(superInner, "name") : null;
  let ctor: AstNode | null = null;
  for (const member of nodesField(body, "body")) {
    if (member.type !== "MethodDefinition") continue;
    if (stringField(member, "kind") !== "constructor") continue;
    const value = nodeField(member, "value");
    if (value && isFunctionNode(value)) {
      ctor = value;
      break;
    }
  }
  return { superName, ctor };
}

function collectClassRecords(program: AstNode): Map<string, ClassRecord> {
  const records = new Map<string, ClassRecord>();
  const register = (name: string | null, node: AstNode): void => {
    if (!name?.endsWith("Error")) return;
    const record = classRecordOf(node);
    if (record) records.set(name, record);
  };
  walkAst(program, (node) => {
    if (node.type === "ClassDeclaration" || node.type === "ClassExpression") {
      const id = nodeField(node, "id");
      const name = id && id.type === "Identifier" ? stringField(id, "name") : null;
      register(name, node);
      return;
    }
    if (node.type !== "VariableDeclarator") return;
    const id = nodeField(node, "id");
    const init = nodeField(node, "init");
    if (id?.type !== "Identifier" || !init) return;
    const inner = unwrapExpression(init);
    if (inner.type === "ClassExpression") register(stringField(id, "name"), inner);
  });
  return records;
}

function resolveClassInfo(
  name: string,
  records: Map<string, ClassRecord>,
  resolved: Map<string, ErrorClassInfo>,
  visiting: Set<string>,
): ErrorClassInfo | null {
  const cached = resolved.get(name);
  if (cached) return cached;
  const record = records.get(name);
  if (!record) return null;
  if (visiting.has(name)) return defaultErrorClassInfo();
  visiting.add(name);
  const parentInfo =
    (record.superName ? resolveClassInfo(record.superName, records, resolved, visiting) : null) ??
    builtinErrorClassInfo(record.superName) ??
    defaultErrorClassInfo();
  const info = record.ctor ? analyzeConstructor(record.ctor, parentInfo) : parentInfo;
  visiting.delete(name);
  resolved.set(name, info);
  return info;
}

function buildErrorClasses(program: AstNode): Map<string, ErrorClassInfo> {
  const records = collectClassRecords(program);
  const resolved = new Map<string, ErrorClassInfo>();
  for (const name of records.keys()) resolveClassInfo(name, records, resolved, new Set<string>());
  return resolved;
}

function objectExpressionHasRawCause(unwrapped: AstNode, state: CaughtNames): boolean {
  return nodesField(unwrapped, "properties").some((property) => {
    if (property.type === "SpreadElement") {
      const argument = nodeField(property, "argument");
      return argument ? mayBeRawValue(argument, state) : false;
    }
    if (property.type !== "Property") return false;
    if (propertyKeyName(property) !== "cause") return false;
    const value = nodeField(property, "value");
    return value ? mayBeRawValue(value, state) || carriesRawError(value, state) : false;
  });
}

function newErrorHasRawMessage(node: AstNode, state: CaughtNames): boolean {
  const target = unwrapExpression(node);
  const name = errorLikeCtorName(target);
  if (!name) return false;
  const args = nodesField(target, "arguments");
  if (name === "DOMException") return args.some((argument) => mayBeRawValue(argument, state));
  const custom = state.errorClasses.get(name);
  if (custom) {
    return custom.messageParams.some((spec) => {
      const message = args[spec.index];
      return message ? mayBeRawAtPath(message, spec.path, state, false) : false;
    });
  }
  if (name === "AggregateError") {
    const message = args[1];
    return message ? mayBeRawValue(message, state) : false;
  }
  const message = args[0];
  return message ? mayBeRawValue(message, state) : false;
}

function newErrorCarriesRawCause(node: AstNode, state: CaughtNames): boolean {
  const target = unwrapExpression(node);
  const name = errorLikeCtorName(target);
  if (!name || name === "DOMException") return false;
  const args = nodesField(target, "arguments");
  const custom = state.errorClasses.get(name);
  if (custom) {
    return custom.causeParams.some((spec) => {
      const causeArg = args[spec.index];
      if (!causeArg) return false;
      if (spec.kind === "value") return mayBeRawAtPath(causeArg, spec.path, state, true);
      return optionsAtPathHasRawCause(causeArg, spec.path, state);
    });
  }
  const optionsIndex = name === "AggregateError" ? 2 : 1;
  const options = args[optionsIndex];
  if (!options) return false;
  const unwrapped = unwrapExpression(options);
  if (unwrapped.type !== "ObjectExpression") return false;
  return objectExpressionHasRawCause(unwrapped, state);
}

function carriesRawError(expr: AstNode, state: CaughtNames): boolean {
  const node = unwrapExpression(expr);
  if (isRawErrorExpression(node, state)) return true;
  if (node.type === "Identifier") {
    const name = stringField(node, "name");
    return name !== null && state.causeCarriers.has(name);
  }
  if (node.type === "NewExpression" || node.type === "CallExpression") return newErrorCarriesRawCause(node, state);
  if (node.type === "MemberExpression") {
    const info = memberPropertyInfo(node);
    if (info?.name === "cause") {
      const object = nodeField(node, "object");
      return object ? carriesRawError(object, state) : false;
    }
    return false;
  }
  if (node.type === "ConditionalExpression") {
    const consequent = nodeField(node, "consequent");
    const alternate = nodeField(node, "alternate");
    return Boolean(
      (consequent && carriesRawError(consequent, state)) || (alternate && carriesRawError(alternate, state)),
    );
  }
  if (node.type === "LogicalExpression") {
    const operator = stringField(node, "operator");
    const left = nodeField(node, "left");
    const right = nodeField(node, "right");
    if (operator === "&&") return right ? carriesRawError(right, state) : false;
    return Boolean((left && carriesRawError(left, state)) || (right && carriesRawError(right, state)));
  }
  if (node.type === "SequenceExpression") {
    const expressions = nodesField(node, "expressions");
    const last = expressions[expressions.length - 1];
    return last ? carriesRawError(last, state) : false;
  }
  if (node.type === "AwaitExpression") {
    const argument = nodeField(node, "argument");
    return argument ? carriesRawError(argument, state) : false;
  }
  return false;
}

function isRawErrorExpression(expr: AstNode, state: CaughtNames): boolean {
  const node = unwrapExpression(expr);
  if (node.type === "Identifier") {
    const name = stringField(node, "name");
    return name !== null && state.all.has(name);
  }
  if (node.type === "MemberExpression") {
    const info = memberPropertyInfo(node);
    if (!info || info.name === null) return false;
    if (info.name === "cause") {
      const object = nodeField(node, "object");
      return object ? carriesRawError(object, state) : false;
    }
    return !info.computed && state.all.has(info.name);
  }
  return false;
}

function mayYieldRawError(expr: AstNode, state: CaughtNames): boolean {
  const node = unwrapExpression(expr);
  if (isRawErrorExpression(node, state)) return true;
  if (node.type === "ConditionalExpression") {
    const consequent = nodeField(node, "consequent");
    const alternate = nodeField(node, "alternate");
    return Boolean(
      (consequent && mayYieldRawError(consequent, state)) || (alternate && mayYieldRawError(alternate, state)),
    );
  }
  if (node.type === "LogicalExpression") {
    const operator = stringField(node, "operator");
    const left = nodeField(node, "left");
    const right = nodeField(node, "right");
    if (operator === "&&") return right ? mayYieldRawError(right, state) : false;
    return Boolean((left && mayYieldRawError(left, state)) || (right && mayYieldRawError(right, state)));
  }
  if (node.type === "SequenceExpression") {
    const expressions = nodesField(node, "expressions");
    const last = expressions[expressions.length - 1];
    return last ? mayYieldRawError(last, state) : false;
  }
  if (node.type === "AwaitExpression") {
    const argument = nodeField(node, "argument");
    return argument ? mayYieldRawError(argument, state) : false;
  }
  if (node.type === "NewExpression" || node.type === "CallExpression") return newErrorHasRawMessage(node, state);
  return false;
}

function globalIdentifierName(node: AstNode): string | null {
  const unwrapped = unwrapExpression(node);
  if (unwrapped.type === "Identifier") return stringField(unwrapped, "name");
  if (unwrapped.type === "MemberExpression") {
    const info = memberPropertyInfo(unwrapped);
    if (!info || info.computed || info.name === null) return null;
    const object = nodeField(unwrapped, "object");
    if (!object) return null;
    const objectNode = unwrapExpression(object);
    if (objectNode.type === "Identifier" && GLOBAL_OBJECTS.has(stringField(objectNode, "name") ?? "")) return info.name;
  }
  return null;
}

function mayBeRawValue(expr: AstNode, state: CaughtNames): boolean {
  const node = unwrapExpression(expr);
  if (isRawErrorExpression(node, state)) return true;
  if (node.type === "SpreadElement") {
    const argument = nodeField(node, "argument");
    return argument ? mayBeRawValue(argument, state) : false;
  }
  if (node.type === "NewExpression" || node.type === "CallExpression") return newErrorHasRawMessage(node, state);
  if (node.type === "ConditionalExpression") {
    const consequent = nodeField(node, "consequent");
    const alternate = nodeField(node, "alternate");
    return Boolean((consequent && mayBeRawValue(consequent, state)) || (alternate && mayBeRawValue(alternate, state)));
  }
  if (node.type === "LogicalExpression") {
    const operator = stringField(node, "operator");
    const left = nodeField(node, "left");
    const right = nodeField(node, "right");
    if (operator === "&&") return right ? mayBeRawValue(right, state) : false;
    return Boolean((left && mayBeRawValue(left, state)) || (right && mayBeRawValue(right, state)));
  }
  if (node.type === "BinaryExpression") {
    if (stringField(node, "operator") !== "+") return false;
    const left = nodeField(node, "left");
    const right = nodeField(node, "right");
    return Boolean((left && mayBeRawValue(left, state)) || (right && mayBeRawValue(right, state)));
  }
  if (node.type === "SequenceExpression") {
    const expressions = nodesField(node, "expressions");
    const last = expressions[expressions.length - 1];
    return last ? mayBeRawValue(last, state) : false;
  }
  if (node.type === "ArrayExpression") {
    return nodesField(node, "elements").some((element) => {
      if (element.type === "SpreadElement") {
        const argument = nodeField(element, "argument");
        return argument ? mayBeRawValue(argument, state) : false;
      }
      return mayBeRawValue(element, state);
    });
  }
  if (node.type === "ObjectExpression") {
    return nodesField(node, "properties").some((property) => {
      if (property.type === "SpreadElement") {
        const argument = nodeField(property, "argument");
        return argument ? mayBeRawValue(argument, state) : false;
      }
      if (property.type !== "Property") return false;
      const value = nodeField(property, "value");
      return value ? mayBeRawValue(value, state) : false;
    });
  }
  if (node.type === "TemplateLiteral") {
    return nodesField(node, "expressions").some((expression) => mayBeRawValue(expression, state));
  }
  if (node.type === "AwaitExpression") {
    const argument = nodeField(node, "argument");
    return argument ? mayBeRawValue(argument, state) : false;
  }
  return false;
}

function mayBeRawEntrySource(expr: AstNode, state: CaughtNames): boolean {
  if (mayBeRawValue(expr, state)) return true;
  const node = unwrapExpression(expr);
  if (node.type === "ArrayExpression") {
    return nodesField(node, "elements").some((element) => {
      if (element.type === "SpreadElement") {
        const argument = nodeField(element, "argument");
        return Boolean(argument && (mayBeRawValue(argument, state) || mayBeRawEntrySource(argument, state)));
      }
      return mayBeRawValue(element, state) || mayBeRawEntrySource(element, state);
    });
  }
  if (node.type === "NewExpression") {
    const callee = nodeField(node, "callee");
    const name = callee ? globalIdentifierName(callee) : null;
    if (name !== "Map" && name !== "Set") return false;
    return nodesField(node, "arguments").some(
      (argument) => mayBeRawValue(argument, state) || mayBeRawEntrySource(argument, state),
    );
  }
  if (node.type === "CallExpression") {
    const callee = nodeField(node, "callee");
    if (callee?.type !== "MemberExpression") return false;
    const info = memberPropertyInfo(callee);
    if (!info || info.name === null) return false;
    const object = nodeField(callee, "object");
    const args = nodesField(node, "arguments");
    if (info.name === "entries" || info.name === "values") return object ? mayBeRawEntrySource(object, state) : false;
    if (info.name === "set" || info.name === "add") {
      return (
        args.some((argument) => mayBeRawValue(argument, state) || mayBeRawEntrySource(argument, state)) ||
        (object ? mayBeRawEntrySource(object, state) : false)
      );
    }
  }
  return false;
}

function mayBeRawJsxValue(expr: AstNode, state: CaughtNames): boolean {
  const node = expr;
  if (node.type === "SpreadElement") {
    const argument = nodeField(node, "argument");
    return argument ? mayBeRawJsxValue(argument, state) : false;
  }
  if (node.type === "TSAsExpression" || node.type === "TSSatisfiesExpression" || node.type === "TSTypeAssertion") {
    const inner = nodeField(node, "expression");
    return Boolean(inner && (isRawErrorExpression(inner, state) || mayBeRawJsxValue(inner, state)));
  }
  if (
    node.type === "TSNonNullExpression" ||
    node.type === "ChainExpression" ||
    node.type === "ParenthesizedExpression"
  ) {
    const inner = nodeField(node, "expression");
    return inner ? mayBeRawJsxValue(inner, state) : false;
  }
  if (node.type === "Identifier") {
    const name = stringField(node, "name");
    return name !== null && state.derived.has(name) && !BASE_NAME_SET.has(name);
  }
  if (node.type === "MemberExpression") return isRawErrorExpression(node, state);
  if (node.type === "ConditionalExpression") {
    const consequent = nodeField(node, "consequent");
    const alternate = nodeField(node, "alternate");
    return Boolean(
      (consequent && mayBeRawJsxValue(consequent, state)) || (alternate && mayBeRawJsxValue(alternate, state)),
    );
  }
  if (node.type === "LogicalExpression") {
    const operator = stringField(node, "operator");
    const left = nodeField(node, "left");
    const right = nodeField(node, "right");
    if (operator === "&&") return right ? mayBeRawJsxValue(right, state) : false;
    return Boolean((left && mayBeRawJsxValue(left, state)) || (right && mayBeRawJsxValue(right, state)));
  }
  if (node.type === "SequenceExpression") {
    const expressions = nodesField(node, "expressions");
    const last = expressions[expressions.length - 1];
    return last ? mayBeRawJsxValue(last, state) : false;
  }
  if (node.type === "ArrayExpression") {
    return nodesField(node, "elements").some((element) => {
      if (element.type === "SpreadElement") {
        const argument = nodeField(element, "argument");
        return argument ? mayBeRawJsxValue(argument, state) : false;
      }
      return mayBeRawJsxValue(element, state);
    });
  }
  if (node.type === "ObjectExpression") {
    return nodesField(node, "properties").some((property) => {
      if (property.type === "SpreadElement") {
        const argument = nodeField(property, "argument");
        return argument ? mayBeRawJsxValue(argument, state) : false;
      }
      if (property.type !== "Property") return false;
      const value = nodeField(property, "value");
      return value ? mayBeRawJsxValue(value, state) : false;
    });
  }
  if (node.type === "TemplateLiteral") {
    return nodesField(node, "expressions").some((expression) => mayBeRawValue(expression, state));
  }
  return false;
}

function patternContainsMessage(pattern: AstNode): boolean {
  if (pattern.type === "ObjectPattern") {
    for (const property of nodesField(pattern, "properties")) {
      if (property.type === "RestElement") {
        const argument = nodeField(property, "argument");
        if (argument && patternContainsMessage(argument)) return true;
        continue;
      }
      if (property.type !== "Property") continue;
      if (propertyKeyName(property) === "message") return true;
      const value = nodeField(property, "value");
      if (value && patternContainsMessage(value)) return true;
    }
    return false;
  }
  if (pattern.type === "ArrayPattern") {
    return nodesField(pattern, "elements").some((element) => patternContainsMessage(element));
  }
  if (pattern.type === "AssignmentPattern") {
    const left = nodeField(pattern, "left");
    return left ? patternContainsMessage(left) : false;
  }
  if (pattern.type === "RestElement") {
    const argument = nodeField(pattern, "argument");
    return argument ? patternContainsMessage(argument) : false;
  }
  return false;
}

function patternContainsCauseMessage(pattern: AstNode): boolean {
  if (pattern.type === "ObjectPattern") {
    for (const property of nodesField(pattern, "properties")) {
      if (property.type === "RestElement") {
        const argument = nodeField(property, "argument");
        if (argument && patternContainsCauseMessage(argument)) return true;
        continue;
      }
      if (property.type !== "Property") continue;
      const keyName = propertyKeyName(property);
      const value = nodeField(property, "value");
      if (!value) continue;
      if (keyName === "cause") {
        if (patternContainsMessage(value)) return true;
        continue;
      }
      if (keyName === "message") continue;
      if (patternContainsCauseMessage(value)) return true;
    }
    return false;
  }
  if (pattern.type === "ArrayPattern") {
    return nodesField(pattern, "elements").some((element) => patternContainsCauseMessage(element));
  }
  if (pattern.type === "AssignmentPattern") {
    const left = nodeField(pattern, "left");
    return left ? patternContainsCauseMessage(left) : false;
  }
  if (pattern.type === "RestElement") {
    const argument = nodeField(pattern, "argument");
    return argument ? patternContainsCauseMessage(argument) : false;
  }
  return false;
}

function addCaughtName(state: CaughtNames, name: string | null): boolean {
  if (!name || RESERVED_NAMES.has(name)) return false;
  if (state.all.has(name)) return false;
  state.all.add(name);
  state.derived.add(name);
  return true;
}

function addCauseCarrier(state: CaughtNames, name: string | null): boolean {
  if (!name || RESERVED_NAMES.has(name)) return false;
  if (state.causeCarriers.has(name) || state.all.has(name)) return false;
  state.causeCarriers.add(name);
  return true;
}

function addMatchedAlias(value: AstNode, state: CaughtNames, causeOnly: boolean): boolean {
  if (value.type === "Identifier") return addCaughtName(state, stringField(value, "name"));
  if (value.type === "AssignmentPattern") {
    const left = nodeField(value, "left");
    if (!left) return false;
    if (left.type === "Identifier") return addCaughtName(state, stringField(left, "name"));
    return addPatternAliases(left, state, causeOnly);
  }
  return addPatternAliases(value, state, causeOnly);
}

function addPatternAliases(pattern: AstNode, state: CaughtNames, causeOnly = false): boolean {
  if (pattern.type === "ObjectPattern") {
    let changed = false;
    for (const property of nodesField(pattern, "properties")) {
      if (property.type === "RestElement") {
        const argument = nodeField(property, "argument");
        if (argument) changed = addPatternAliases(argument, state, causeOnly) || changed;
        continue;
      }
      if (property.type !== "Property") continue;
      const keyName = propertyKeyName(property);
      const value = nodeField(property, "value");
      if (!value) continue;
      if (keyName === "cause" || (!causeOnly && keyName === "stack")) {
        const nestedCauseOnly = keyName === "cause" ? false : causeOnly;
        changed = addMatchedAlias(value, state, nestedCauseOnly) || changed;
      } else {
        changed = addPatternAliases(value, state, causeOnly) || changed;
      }
    }
    return changed;
  }
  if (pattern.type === "ArrayPattern") {
    let changed = false;
    for (const element of nodesField(pattern, "elements"))
      changed = addPatternAliases(element, state, causeOnly) || changed;
    return changed;
  }
  if (pattern.type === "AssignmentPattern") {
    const left = nodeField(pattern, "left");
    return left ? addPatternAliases(left, state, causeOnly) : false;
  }
  if (pattern.type === "RestElement") {
    const argument = nodeField(pattern, "argument");
    return argument ? addPatternAliases(argument, state, causeOnly) : false;
  }
  return false;
}

function isFunctionNode(node: AstNode): boolean {
  return (
    node.type === "FunctionDeclaration" || node.type === "FunctionExpression" || node.type === "ArrowFunctionExpression"
  );
}

function findFunctionLike(expr: AstNode | null, depth = 0): AstNode | null {
  if (!expr || depth > 8) return null;
  if (isFunctionNode(expr)) return expr;
  const unwrapped = unwrapExpression(expr);
  if (unwrapped !== expr) return findFunctionLike(unwrapped, depth + 1);
  if (unwrapped.type === "CallExpression") {
    for (const arg of nodesField(unwrapped, "arguments")) {
      const found = findFunctionLike(arg, depth + 1);
      if (found) return found;
    }
  }
  return null;
}

function addParamBindingNames(param: AstNode, state: CaughtNames): boolean {
  if (param.type === "Identifier") return addCaughtName(state, stringField(param, "name"));
  if (param.type === "ObjectPattern") return addPatternAliases(param, state);
  if (param.type === "AssignmentPattern") {
    const left = nodeField(param, "left");
    return left ? addParamBindingNames(left, state) : false;
  }
  return false;
}

function addFirstParamNames(fn: AstNode, state: CaughtNames): boolean {
  const first = nodesField(fn, "params")[0];
  return first ? addParamBindingNames(first, state) : false;
}

function buildHandlerDefinitions(program: AstNode): Map<string, HandlerDefinition[]> {
  const definitions = new Map<string, HandlerDefinition[]>();
  const add = (name: string | null, fn: AstNode, start: number): void => {
    if (!name) return;
    const list = definitions.get(name) ?? [];
    list.push({ fn, start });
    definitions.set(name, list);
  };
  walkAst(program, (node) => {
    if (node.type === "FunctionDeclaration") {
      const id = nodeField(node, "id");
      const name = id && id.type === "Identifier" ? stringField(id, "name") : null;
      add(name, node, node.start);
      return;
    }
    if (node.type === "VariableDeclarator") {
      const id = nodeField(node, "id");
      const init = nodeField(node, "init");
      if (id?.type !== "Identifier" || !init) return;
      const fn = findFunctionLike(init);
      if (fn) add(stringField(id, "name"), fn, node.start);
    }
  });
  return definitions;
}

function collectCaughtNames(program: AstNode, definitions: Map<string, HandlerDefinition[]>): CaughtNames {
  const state: CaughtNames = {
    all: new Set(BASE_ERROR_NAMES),
    derived: new Set<string>(),
    causeCarriers: new Set<string>(),
    errorClasses: buildErrorClasses(program),
  };
  const handlerRefs = new Set<string>();
  walkAst(program, (node) => {
    if (node.type === "CatchClause") {
      const param = nodeField(node, "param");
      if (param) addParamBindingNames(param, state);
      return;
    }
    if (node.type !== "CallExpression") return;
    const callee = nodeField(node, "callee");
    if (callee?.type !== "MemberExpression") return;
    const info = memberPropertyInfo(callee);
    if (!info || info.computed) return;
    if (info.name !== "catch" && info.name !== "then") return;
    const args = nodesField(node, "arguments");
    const handler = info.name === "catch" ? args[0] : args[1];
    if (!handler) return;
    if (handler.type === "Identifier") {
      const name = stringField(handler, "name");
      if (name) handlerRefs.add(name);
      return;
    }
    const fn = findFunctionLike(handler);
    if (fn) addFirstParamNames(fn, state);
  });
  for (const ref of handlerRefs) {
    for (const definition of definitions.get(ref) ?? []) addFirstParamNames(definition.fn, state);
  }
  let changed = true;
  let guard = 0;
  while (changed && guard < 20) {
    changed = false;
    guard += 1;
    walkAst(program, (node) => {
      if (node.type === "VariableDeclarator") {
        const id = nodeField(node, "id");
        const init = nodeField(node, "init");
        if (!id || !init) return;
        if (mayYieldRawError(init, state)) {
          if (id.type === "Identifier") changed = addCaughtName(state, stringField(id, "name")) || changed;
          else if (id.type === "ObjectPattern") changed = addPatternAliases(id, state) || changed;
          return;
        }
        if (carriesRawError(init, state)) {
          if (id.type === "Identifier") changed = addCauseCarrier(state, stringField(id, "name")) || changed;
          else if (id.type === "ObjectPattern") changed = addPatternAliases(id, state, true) || changed;
        }
        return;
      }
      if (node.type === "AssignmentExpression") {
        const operator = stringField(node, "operator");
        if (operator !== "=" && operator !== "||=" && operator !== "??=" && operator !== "&&=") return;
        const left = nodeField(node, "left");
        const right = nodeField(node, "right");
        if (!left || !right) return;
        if (mayYieldRawError(right, state)) {
          if (left.type === "Identifier") changed = addCaughtName(state, stringField(left, "name")) || changed;
          else if (left.type === "ObjectPattern") changed = addPatternAliases(left, state) || changed;
          return;
        }
        if (carriesRawError(right, state)) {
          if (left.type === "Identifier") changed = addCauseCarrier(state, stringField(left, "name")) || changed;
          else if (left.type === "ObjectPattern") changed = addPatternAliases(left, state, true) || changed;
        }
      }
    });
  }
  return state;
}

function unwrapTypeAnnotation(annotation: AstNode | null): AstNode | null {
  if (!annotation) return null;
  if (annotation.type === "TSTypeAnnotation") return nodeField(annotation, "typeAnnotation");
  return annotation;
}

function isTranslatorKeyType(node: AstNode | null): boolean {
  const inner = unwrapTypeAnnotation(node);
  if (!inner) return false;
  if (inner.type === "TSStringKeyword") return true;
  if (inner.type === "TSTypeReference") {
    const typeName = nodeField(inner, "typeName");
    return Boolean(typeName && typeName.type === "Identifier" && stringField(typeName, "name") === "MessageKey");
  }
  return false;
}

function isStructuralTranslatorFunctionType(node: AstNode): boolean {
  if (node.type !== "TSFunctionType") return false;
  const first = nodesField(node, "params")[0];
  const returnType = nodeField(node, "returnType");
  if (!first || !returnType) return false;
  const firstInner = unwrapTypeAnnotation(nodeField(first, "typeAnnotation"));
  const returnInner = unwrapTypeAnnotation(returnType);
  return isTranslatorKeyType(firstInner) && returnInner?.type === "TSStringKeyword";
}

function isTranslatorTypeAnnotation(annotation: AstNode | null, typeNames: Set<string>): boolean {
  const inner = unwrapTypeAnnotation(annotation);
  if (!inner) return false;
  if (inner.type === "TSTypeReference") {
    const typeName = nodeField(inner, "typeName");
    return Boolean(typeName && typeName.type === "Identifier" && typeNames.has(stringField(typeName, "name") ?? ""));
  }
  return isStructuralTranslatorFunctionType(inner);
}

function collectTranslatorTypeNames(program: AstNode): Set<string> {
  const names = new Set(["Translate"]);
  let changed = true;
  let guard = 0;
  while (changed && guard < 20) {
    changed = false;
    guard += 1;
    walkAst(program, (node) => {
      if (node.type !== "TSTypeAliasDeclaration") return;
      const id = nodeField(node, "id");
      if (id?.type !== "Identifier") return;
      const name = stringField(id, "name");
      if (!name || names.has(name)) return;
      const annotation = nodeField(node, "typeAnnotation");
      if (!annotation) return;
      const inner = unwrapTypeAnnotation(annotation);
      if (!inner) return;
      if (inner.type === "TSTypeReference") {
        const typeName = nodeField(inner, "typeName");
        if (typeName?.type === "Identifier" && names.has(stringField(typeName, "name") ?? "")) {
          names.add(name);
          changed = true;
        }
        return;
      }
      if (isStructuralTranslatorFunctionType(inner)) {
        names.add(name);
        changed = true;
      }
    });
  }
  return names;
}

function isTranslatorHookExpression(expr: AstNode | null): boolean {
  if (!expr) return false;
  const node = unwrapExpression(expr);
  if (node.type === "CallExpression") {
    const callee = nodeField(node, "callee");
    return callee?.type === "Identifier" && stringField(callee, "name") === "useT";
  }
  if (node.type === "MemberExpression") {
    const info = memberPropertyInfo(node);
    if (!info || info.computed || info.name !== "t") return false;
    const object = nodeField(node, "object");
    const objectNode = object ? unwrapExpression(object) : null;
    if (objectNode?.type !== "CallExpression") return false;
    const callee = nodeField(objectNode, "callee");
    return callee?.type === "Identifier" && stringField(callee, "name") === "useI18n";
  }
  return false;
}

function collectTranslatorIds(program: AstNode): Set<string> {
  const typeNames = collectTranslatorTypeNames(program);
  const ids = new Set(["t", "translate"]);
  const add = (name: string | null): boolean => {
    if (!name || RESERVED_NAMES.has(name) || ids.has(name)) return false;
    ids.add(name);
    return true;
  };
  let changed = true;
  let guard = 0;
  while (changed && guard < 20) {
    changed = false;
    guard += 1;
    const processParam = (param: AstNode): void => {
      if (param.type === "Identifier") {
        if (isTranslatorTypeAnnotation(nodeField(param, "typeAnnotation"), typeNames)) {
          changed = add(stringField(param, "name")) || changed;
        }
        return;
      }
      if (param.type === "AssignmentPattern") {
        const left = nodeField(param, "left");
        const right = nodeField(param, "right");
        if (left?.type === "Identifier") {
          if (
            isTranslatorTypeAnnotation(nodeField(left, "typeAnnotation"), typeNames) ||
            isTranslatorHookExpression(right)
          ) {
            changed = add(stringField(left, "name")) || changed;
          }
          return;
        }
        if (left) processParam(left);
        return;
      }
      if (param.type !== "ObjectPattern") return;
      for (const property of nodesField(param, "properties")) {
        if (property.type !== "Property") continue;
        const keyName = propertyKeyName(property);
        if (keyName !== "t" && keyName !== "translate") continue;
        const value = nodeField(property, "value");
        if (!value) continue;
        if (value.type === "Identifier") changed = add(stringField(value, "name")) || changed;
        else if (value.type === "AssignmentPattern") {
          const left = nodeField(value, "left");
          if (left?.type === "Identifier") changed = add(stringField(left, "name")) || changed;
        }
      }
    };
    walkAst(program, (node) => {
      if (isFunctionNode(node)) {
        for (const param of nodesField(node, "params")) processParam(param);
        return;
      }
      if (node.type === "TSPropertySignature" || node.type === "PropertyDefinition") {
        const keyName = propertyKeyName(node);
        if (keyName && isTranslatorTypeAnnotation(nodeField(node, "typeAnnotation"), typeNames)) {
          changed = add(keyName) || changed;
        }
        return;
      }
      if (node.type !== "VariableDeclarator") return;
      const id = nodeField(node, "id");
      const init = nodeField(node, "init");
      if (!id) return;
      if (id.type === "Identifier") {
        const name = stringField(id, "name");
        if (!name) return;
        if (isTranslatorTypeAnnotation(nodeField(id, "typeAnnotation"), typeNames)) {
          changed = add(name) || changed;
          return;
        }
        if (!init) return;
        const initNode = unwrapExpression(init);
        if (initNode.type === "CallExpression") {
          const callee = nodeField(initNode, "callee");
          if (callee && callee.type === "Identifier" && stringField(callee, "name") === "useT") {
            changed = add(name) || changed;
          }
          return;
        }
        if (initNode.type === "Identifier") {
          const sourceName = stringField(initNode, "name");
          if (sourceName && ids.has(sourceName)) changed = add(name) || changed;
          return;
        }
        if (initNode.type === "MemberExpression") {
          const info = memberPropertyInfo(initNode);
          if (info && !info.computed && info.name !== null && ids.has(info.name)) changed = add(name) || changed;
        }
        return;
      }
      if (id.type !== "ObjectPattern" || !init) return;
      if (isTranslatorTypeAnnotation(nodeField(id, "typeAnnotation"), typeNames)) {
        for (const property of nodesField(id, "properties")) {
          if (property.type !== "Property") continue;
          const value = nodeField(property, "value");
          if (value?.type === "Identifier") changed = add(stringField(value, "name")) || changed;
          else if (value?.type === "AssignmentPattern") {
            const left = nodeField(value, "left");
            if (left?.type === "Identifier") changed = add(stringField(left, "name")) || changed;
          }
        }
        return;
      }
      const initNode = unwrapExpression(init);
      if (initNode.type !== "CallExpression") return;
      const callee = nodeField(initNode, "callee");
      if (callee?.type !== "Identifier" || stringField(callee, "name") !== "useI18n") return;
      for (const property of nodesField(id, "properties")) {
        if (property.type !== "Property") continue;
        const keyName = propertyKeyName(property);
        if (keyName !== "t" && keyName !== "translate") continue;
        const value = nodeField(property, "value");
        if (!value) continue;
        if (value.type === "Identifier") changed = add(stringField(value, "name")) || changed;
        else if (value.type === "AssignmentPattern") {
          const left = nodeField(value, "left");
          if (left?.type === "Identifier") changed = add(stringField(left, "name")) || changed;
        }
      }
    });
  }
  return ids;
}

function isDomStringProp(name: string): boolean {
  return DOM_STRING_PROPS.has(name) || /^aria[A-Z][A-Za-z]*$/.test(name);
}

function isDatasetTarget(node: AstNode): boolean {
  if (node.type !== "MemberExpression") return false;
  const object = nodeField(node, "object");
  if (!object) return false;
  const unwrapped = unwrapExpression(object);
  if (unwrapped.type !== "MemberExpression") return false;
  const info = memberPropertyInfo(unwrapped);
  return Boolean(info && !info.computed && info.name === "dataset");
}

function isDocumentObject(node: AstNode): boolean {
  const unwrapped = unwrapExpression(node);
  if (unwrapped.type === "Identifier") return stringField(unwrapped, "name") === "document";
  if (unwrapped.type === "MemberExpression") {
    const info = memberPropertyInfo(unwrapped);
    return Boolean(info && !info.computed && info.name === "document");
  }
  return false;
}

function handlerMessageDestructures(
  handler: AstNode,
  definitions: Map<string, HandlerDefinition[]>,
): { start: number; named: boolean }[] {
  const results: { start: number; named: boolean }[] = [];
  if (handler.type === "Identifier") {
    const name = stringField(handler, "name");
    if (!name) return results;
    for (const definition of definitions.get(name) ?? []) {
      if (nodesField(definition.fn, "params").some((param) => patternContainsMessage(param))) {
        results.push({ start: definition.start, named: true });
      }
    }
    return results;
  }
  const fn = findFunctionLike(handler);
  if (fn && nodesField(fn, "params").some((param) => patternContainsMessage(param))) {
    results.push({ start: handler.start, named: false });
  }
  return results;
}

function walk(dir: string): string[] {
  const paths: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      if (path === join(SCAN_ROOT, "test")) continue;
      paths.push(...walk(path));
    } else if (/\.(ts|tsx)$/.test(name)) paths.push(path);
  }
  return paths;
}

function relative(path: string): string {
  return path
    .slice(WEB_ROOT.length)
    .replace(/^[/\\]/, "")
    .replace(/\\/g, "/");
}

function lineAt(source: string, index: number): number {
  return source.slice(0, Math.max(0, index)).split("\n").length;
}

function violationsForSource(file: string, source: string, usedAllowList?: Set<string>): string[] {
  const violations: string[] = [];
  const lines = source.split("\n");
  const parsed = parseSync(file, source);
  const program: unknown = parsed.program;
  if (!isNode(program)) return violations;
  const definitions = buildHandlerDefinitions(program);
  const state = collectCaughtNames(program, definitions);
  const translatorIds = collectTranslatorIds(program);

  const report = (label: string, start: number): void => {
    const lineNumber = lineAt(source, start);
    const line = lines[lineNumber - 1] ?? "";
    const allowed = ALLOWED_MESSAGE_READS.find((entry) => entry.file === file && entry.line === line.trim());
    if (allowed) {
      usedAllowList?.add(`${allowed.file}\u0000${allowed.line}`);
      return;
    }
    violations.push(`${file}:${lineNumber} ${label}: ${line.trim()}`);
  };

  const checkI18n = (args: AstNode[]): void => {
    for (const arg of args) {
      const vars = unwrapExpression(arg);
      if (vars.type !== "ObjectExpression") continue;
      for (const property of nodesField(vars, "properties")) {
        if (property.type === "SpreadElement") {
          const argument = nodeField(property, "argument");
          if (argument && mayBeRawValue(argument, state)) {
            report("caught error interpolated into an i18n string via t()/translate()", argument.start);
          }
          continue;
        }
        if (property.type !== "Property") continue;
        const value = nodeField(property, "value");
        if (value && mayBeRawValue(value, state)) {
          report("caught error interpolated into an i18n string via t()/translate()", value.start);
        }
      }
    }
  };

  const handleCall = (node: AstNode): void => {
    const callee = nodeField(node, "callee");
    const args = nodesField(node, "arguments");
    if (!callee) return;
    const calleeIdName = globalIdentifierName(callee);
    const calleeProp = callee.type === "MemberExpression" ? memberPropertyInfo(callee) : null;
    if (calleeIdName === "String" && args.some((arg) => mayBeRawValue(arg, state))) {
      report("caught error rendered through String(error)", node.start);
    }
    if (calleeIdName && DIALOG_SINKS.has(calleeIdName) && args.some((arg) => mayBeRawValue(arg, state))) {
      report("caught error rendered through a browser dialog", node.start);
    }
    if (calleeIdName && translatorIds.has(calleeIdName)) checkI18n(args);
    if (node.type === "NewExpression" && calleeIdName) {
      if (
        (calleeIdName === "Text" || calleeIdName === "Notification" || calleeIdName === "Option") &&
        args.some((arg) => mayBeRawValue(arg, state))
      ) {
        report("caught error passed to a DOM string sink", node.start);
      }
    }
    if (
      calleeIdName &&
      (calleeIdName === "createElement" || calleeIdName === "cloneElement") &&
      args.some((arg) => mayBeRawValue(arg, state))
    ) {
      report("caught error rendered through a UI element factory", node.start);
    }
    if (callee.type !== "MemberExpression") return;
    const object = nodeField(callee, "object");
    const propName = calleeProp && !calleeProp.computed ? calleeProp.name : null;
    const objectIdName = object ? globalIdentifierName(object) : null;
    if (
      propName &&
      (propName === "createElement" || propName === "cloneElement") &&
      args.some((arg) => mayBeRawValue(arg, state))
    ) {
      report("caught error rendered through a UI element factory", node.start);
    }
    if (objectIdName === "String" && propName === "raw" && args.some((arg) => mayBeRawValue(arg, state))) {
      report("caught error rendered through String.raw", node.start);
    }
    if (objectIdName === "JSON" && propName === "stringify" && args.some((arg) => mayBeRawValue(arg, state))) {
      report("caught error serialized through JSON.stringify", node.start);
    }
    if (
      objectIdName === "Object" &&
      (propName === "values" ||
        propName === "entries" ||
        propName === "getOwnPropertyDescriptor" ||
        propName === "getOwnPropertyDescriptors" ||
        propName === "assign" ||
        propName === "freeze" ||
        propName === "seal" ||
        propName === "preventExtensions") &&
      args.some((arg) => mayBeRawValue(arg, state))
    ) {
      report("caught error reflected through Object enumeration", node.start);
    }
    if (
      objectIdName === "Object" &&
      propName === "fromEntries" &&
      (args.some((arg) => mayBeRawValue(arg, state)) || args.some((arg) => mayBeRawEntrySource(arg, state)))
    ) {
      report("caught error reflected through Object enumeration", node.start);
    }
    if (objectIdName === "Reflect" && propName === "get") {
      const target = args[0];
      const key = args[1] ?? null;
      if (target && mayBeRawValue(target, state)) {
        const keyName = staticStringValue(key);
        if (keyName === null || LEAK_KEYS.has(keyName)) report("caught error read through Reflect.get", node.start);
      }
    }
    if (propName && (propName === "join" || propName === "toLocaleString" || propName === "toString")) {
      const objectUnwrapped = object ? unwrapExpression(object) : null;
      if (objectUnwrapped && objectUnwrapped.type === "ArrayExpression") {
        const leaks = nodesField(objectUnwrapped, "elements").some((element) => {
          if (element.type === "SpreadElement") {
            const argument = nodeField(element, "argument");
            return argument ? mayBeRawValue(argument, state) : false;
          }
          return mayBeRawValue(element, state);
        });
        if (leaks) report("caught error rendered through array stringification", node.start);
      }
    }
    const receiver = object ? unwrapExpression(object) : null;
    if (
      propName &&
      (propName === "toString" || propName === "toLocaleString" || propName === "toJSON") &&
      receiver &&
      receiver.type !== "ArrayExpression" &&
      receiver.type !== "ObjectExpression" &&
      mayBeRawValue(receiver, state)
    ) {
      report(`caught error rendered through ${propName}()`, node.start);
    }
    if (propName && STRING_METHODS.has(propName)) {
      if (propName === "concat") {
        if ((object && mayBeRawValue(object, state)) || args.some((arg) => mayBeRawValue(arg, state))) {
          report("caught error concatenated into a string", node.start);
        }
      } else if (object && mayBeRawValue(object, state)) {
        report(`caught error rendered through ${propName}()`, node.start);
      }
    }
    const docWrite = (propName === "write" || propName === "writeln") && object && isDocumentObject(object);
    if (((propName && DOM_STRING_SINKS.has(propName)) || docWrite) && args.some((arg) => mayBeRawValue(arg, state))) {
      report("caught error passed to a DOM string sink", node.start);
    }
    if (propName && DIALOG_SINKS.has(propName) && args.some((arg) => mayBeRawValue(arg, state))) {
      report("caught error rendered through a browser dialog", node.start);
    }
    if (propName && translatorIds.has(propName)) checkI18n(args);
    if (propName === "catch" || propName === "then") {
      const handler = propName === "catch" ? args[0] : args[1];
      if (!handler) return;
      for (const entry of handlerMessageDestructures(handler, definitions)) {
        const label = entry.named
          ? "destructured message in a named reject handler"
          : propName === "catch"
            ? "destructured message in a catch handler"
            : "destructured message in a then rejection handler";
        report(label, entry.start);
      }
    }
  };

  walkAst(program, (node) => {
    if (node.type === "MemberExpression") {
      const info = memberPropertyInfo(node);
      if (!info) return;
      if (!info.computed && info.name === "message") report("raw error .message access", node.start);
      if (!info.computed && info.name === "stack") report("raw error .stack access", node.start);
      if (info.computed && info.staticName === "message") report("raw error ['message'] access", node.start);
      if (info.computed) {
        const object = nodeField(node, "object");
        if (object && isRawErrorExpression(object, state)) {
          if (info.staticName === null || LEAK_KEYS.has(info.staticName)) {
            report("caught error indexed by a computed property", node.start);
          }
        }
      }
      return;
    }
    if (node.type === "CallExpression" || node.type === "NewExpression") {
      handleCall(node);
      return;
    }
    if (node.type === "AssignmentExpression") {
      const left = nodeField(node, "left");
      const right = nodeField(node, "right");
      if (!left || !right) return;
      const operator = stringField(node, "operator");
      if (
        operator === "=" &&
        left.type === "ObjectPattern" &&
        patternContainsMessage(left) &&
        (mayYieldRawError(right, state) || (carriesRawError(right, state) && patternContainsCauseMessage(left)))
      ) {
        report("destructured message out of a caught error", node.start);
      }
      if (
        left.type === "MemberExpression" &&
        (operator === "=" || operator === "+=" || operator === "||=" || operator === "??=" || operator === "&&=") &&
        mayBeRawValue(right, state)
      ) {
        const info = memberPropertyInfo(left);
        const propName = info?.name ?? null;
        if (propName && isDomStringProp(propName)) {
          report("caught error assigned to a DOM string property", node.start);
        } else if (isDatasetTarget(left)) {
          report("caught error assigned to a DOM dataset string property", node.start);
        }
      }
      if (operator === "+=" && mayBeRawValue(right, state)) {
        report("caught error concatenated into a string", node.start);
      }
      return;
    }
    if (node.type === "BinaryExpression" && stringField(node, "operator") === "+") {
      const left = nodeField(node, "left");
      const right = nodeField(node, "right");
      if ((left && mayBeRawValue(left, state)) || (right && mayBeRawValue(right, state))) {
        report("caught error concatenated into a string", node.start);
      }
      return;
    }
    if (node.type === "TemplateLiteral") {
      for (const expression of nodesField(node, "expressions")) {
        if (mayBeRawValue(expression, state)) {
          report("caught error interpolated into a template literal", expression.start);
        }
      }
      return;
    }
    if (node.type === "JSXAttribute") {
      const value = nodeField(node, "value");
      if (value && value.type === "JSXExpressionContainer") {
        const expression = nodeField(value, "expression");
        if (expression && expression.type !== "JSXEmptyExpression" && mayBeRawValue(expression, state)) {
          report("caught error rendered into a JSX attribute", expression.start);
        }
      }
      return;
    }
    if (node.type === "JSXSpreadAttribute") {
      const expression = nodeField(node, "expression") ?? nodeField(node, "argument");
      if (expression && mayBeRawValue(expression, state)) {
        report("caught error rendered into a JSX attribute", expression.start);
      }
      return;
    }
    if (node.type === "JSXElement" || node.type === "JSXFragment") {
      for (const child of nodesField(node, "children")) {
        if (child.type !== "JSXExpressionContainer" && child.type !== "JSXSpreadChild") continue;
        const expression = nodeField(child, "expression");
        if (expression && expression.type !== "JSXEmptyExpression" && mayBeRawJsxValue(expression, state)) {
          report("caught error rendered into JSX children", expression.start);
        }
      }
      return;
    }
    if (node.type === "VariableDeclarator") {
      const id = nodeField(node, "id");
      const init = nodeField(node, "init");
      if (
        id &&
        id.type === "ObjectPattern" &&
        init &&
        patternContainsMessage(id) &&
        (mayYieldRawError(init, state) || (carriesRawError(init, state) && patternContainsCauseMessage(id)))
      ) {
        report("destructured message out of a caught error", node.start);
      }
      return;
    }
    if (node.type === "CatchClause") {
      const param = nodeField(node, "param");
      if (param && patternContainsMessage(param)) {
        report("destructured message in a catch clause", node.start);
      }
    }
  });
  return violations;
}

test("components, routes, hooks and api helpers never surface a caught error's raw message — render API errors through apiErrorMessage", () => {
  const violations: string[] = [];
  const usedAllowList = new Set<string>();
  for (const path of walk(SCAN_ROOT)) {
    const file = relative(path);
    const source = readFileSync(path, "utf-8");
    violations.push(...violationsForSource(file, source, usedAllowList));
  }
  const staleAllowed = ALLOWED_MESSAGE_READS.filter(
    (entry) => !usedAllowList.has(`${entry.file}\u0000${entry.line}`),
  ).map((entry) => `${entry.file}: ${entry.line} (${entry.reason})`);
  const unsafeProbe = [
    "export function probe(el: HTMLElement, flag: boolean) {",
    '  el.setAttribute("data-error", flag ? error : "");',
    '  alert(flag ? error : "");',
    "  const { cause: { message } } = error as Error;",
    '  const raw = String.raw({ raw: [""] }, flag ? error : "");',
    '  el.insertAdjacentText("beforeend", flag ? "" : error);',
    "  el.outerText = error;",
    "  return { message, raw };",
    "}",
  ].join("\n");
  const unsafeViolations = violationsForSource("src/components/Probe.tsx", unsafeProbe).join("\n");
  expect(unsafeViolations).toContain("el.setAttribute");
  expect(unsafeViolations).toContain("alert");
  expect(unsafeViolations).toContain("cause: { message }");
  expect(unsafeViolations).toContain("String.raw");
  expect(unsafeViolations).toContain("insertAdjacentText");
  expect(unsafeViolations).toContain("outerText");
  const memberProbe = [
    "export function memberProbe(query: { error: Error }, props: { error?: string }, el: HTMLElement) {",
    "  const a = String(query.error);",
    ["  const b = `$", "{props.error}`;"].join(""),
    "  const c = JSON.stringify({ detail: query.error });",
    "  const { message } = query.error;",
    "  el.textContent = props.error;",
    "  return { a, b, c, message };",
    "}",
  ].join("\n");
  const memberViolations = violationsForSource("src/components/Probe.tsx", memberProbe).join("\n");
  expect(memberViolations).toContain("String(error)");
  expect(memberViolations).toContain("template literal");
  expect(memberViolations).toContain("JSON.stringify");
  expect(memberViolations).toContain("destructured message");
  expect(memberViolations).toContain("DOM string property");
  const ownerProbe = [
    "export function ownerProbe(query: { data?: { error: Error } }, items: { error: Error }[], el: HTMLElement, error: { cause?: { cause?: Error } }, rows: { id: string; error: Error }[], id: string, flag: boolean) {",
    "  const a = String(query.data!.error);",
    ["  const b = `$", "{items[0].error}`;"].join(""),
    "  const c = JSON.stringify({ detail: query.data!.error });",
    '  const d = t("key", { detail: items[0].error });',
    "  const { message } = query.data!.error;",
    "  el.textContent = query.data!.error as unknown as string;",
    "  el.ariaDescription = items[0].error as unknown as string;",
    "  document.write(query.data!.error as unknown as string);",
    "  navigator.clipboard.writeText(items[0].error as unknown as string);",
    '  prompt("Failure", query.data!.error as unknown as string);',
    "  const { stack: trace } = query.data!.error;",
    "  const traceText = String(trace);",
    "  const found = String(rows.find((row) => row.id === id)?.error);",
    '  el.setAttribute("title", (flag ? error : "") as unknown as string);',
    '  alert((flag ? error : ""));',
    "  const nestedCause = String(error.cause!.cause);",
    '  const rawReflect = Reflect.get(query.data!.error, "message");',
    "  return { a, b, c, d, message, traceText, found, nestedCause, rawReflect };",
    "}",
  ].join("\n");
  const ownerViolations = violationsForSource("src/components/Probe.tsx", ownerProbe).join("\n");
  expect(ownerViolations).toContain("String(query.data!.error)");
  expect(ownerViolations).toContain("detail: query.data!.error");
  expect(ownerViolations).toContain("detail: items[0].error");
  expect(ownerViolations).toContain("const { message } = query.data!.error");
  expect(ownerViolations).toContain("el.textContent = query.data!.error");
  expect(ownerViolations).toContain("el.ariaDescription = items[0].error");
  expect(ownerViolations).toContain("document.write(query.data!.error");
  expect(ownerViolations).toContain("navigator.clipboard.writeText(items[0].error");
  expect(ownerViolations).toContain('prompt("Failure", query.data!.error');
  expect(ownerViolations).toContain("String(trace)");
  expect(ownerViolations).toContain("items[0].error");
  expect(ownerViolations).toContain("String(rows.find((row) => row.id === id)?.error)");
  expect(ownerViolations).toContain('el.setAttribute("title", (flag ? error');
  expect(ownerViolations).toContain("alert((flag ? error");
  expect(ownerViolations).toContain("String(error.cause!.cause)");
  expect(ownerViolations).toContain('Reflect.get(query.data!.error, "message")');
  const safeProbe = [
    "export function probe(el: HTMLElement, error: unknown, flag: boolean, prefix: string, logger: { error?: (x: string) => string }) {",
    "  const boolErr = String(error === null);",
    "  const instanceErr = String(error instanceof Error);",
    ["  const logicalErr = `$", '{error && "failed"}`;'].join(""),
    '  el.title = apiErrorMessage(t, flag ? error : "");',
    '  const helperString = String(apiErrorMessage(t, flag ? error : ""));',
    ["  const helperTemplate = `$", '{apiErrorMessage(t, flag ? error : "")}`;'].join(""),
    '  const helperJson = JSON.stringify({ detail: apiErrorMessage(t, flag ? error : "") });',
    "  const helperObject = Object.values({ detail: apiErrorMessage(t, error) });",
    '  const helperConcat = apiErrorMessage(t, error) + " suffix";',
    '  const helperReflect = Reflect.get(error, "code");',
    "  const typed = error as { code: string };",
    "  const code = String(typed.code);",
    ["  const key = `request $", "{typed.code}`;"].join(""),
    '  const joined = [prefix, typed.code].join(":");',
    "  el.title = typed.code;",
    "  el.dataset.state = typed.code;",
    '  el.setAttribute("data-code", typed.code);',
    "  const serialized = JSON.stringify({ detail: typed.code });",
    '  const localized = t("key", { detail: typed.code });',
    '  const branch = flag ? typed.code : "";',
    "  const castCode = String((error as Error & { code: string }).code);",
    "  const objectCastCode = String((error as { code: string }).code);",
    "  const parenCode = String((typed).code);",
    '  const bracketCode = typed["code"];',
    "  const compared = el.title === typed.code;",
    "  const bracketErrorCode = String((error as { code: string })['code']);",
    "  const optionalBracketErrorCode = String((error as { code?: string } | undefined)?.['code']);",
    "  const deepCast = String((error as { a: { b: { c: string } } }).a.b.c);",
    "  const multilineCast = String((error as {",
    "    code: string;",
    "  }).code);",
    "  const loggerSafe = String(logger.error?.('x'));",
    "  el.setAttribute('data-code', apiErrorMessage(t, error));",
    "  el.append(apiErrorMessage(t, error));",
    "  alert(apiErrorMessage(t, error));",
    "  return { code, key, joined, serialized, localized, branch, castCode, objectCastCode, parenCode, bracketCode, compared, bracketErrorCode, optionalBracketErrorCode, deepCast, multilineCast, loggerSafe, boolErr, instanceErr, logicalErr, helperString, helperTemplate, helperJson, helperObject, helperConcat, helperReflect };",
    "}",
  ].join("\n");
  expect(violationsForSource("src/components/Probe.tsx", safeProbe)).toEqual([]);
  const jsxProbe = [
    "export function jsxProbe({ error, query, flag, el }: { error: unknown; query: { error: Error }; flag: boolean; el: HTMLElement }) {",
    "  const tr = useT();",
    '  el.setAttribute?.("title", error as string);',
    '  el["textContent"] = error as string;',
    "  el.appendChild(new Text(error as string));",
    '  const translated = tr("key", { detail: error });',
    '  return (<div {...{ title: error as string }}><p>{error as string}</p><p>{flag ? (error as string) : ""}</p><p>{query.error as unknown as string}</p></div>);',
    "}",
  ].join("\n");
  const jsxViolations = violationsForSource("src/components/Probe.tsx", jsxProbe).join("\n");
  expect(jsxViolations).toContain("el.setAttribute?.");
  expect(jsxViolations).toContain('el["textContent"] = error');
  expect(jsxViolations).toContain("new Text(error");
  expect(jsxViolations).toContain('tr("key", { detail: error })');
  expect(jsxViolations).toContain("<div {...{ title: error as string }}");
  expect(jsxViolations).toContain("<p>{error as string}</p>");
  expect(jsxViolations).toContain('flag ? (error as string) : ""');
  expect(jsxViolations).toContain("query.error as unknown as string");
  const safeJsxProbe = [
    "export function safeJsxProbe({ error, flag, t: tr, code }: { error: string | null; flag: boolean; t: (k: string, v?: Record<string, unknown>) => string; code: string }) {",
    '  const trSafe = tr("key", { detail: code });',
    '  el.setAttribute?.("title", apiErrorMessage({} as never, error));',
    '  return <p title={apiErrorMessage({} as never, flag ? error : "")}>{flag ? error : ""}</p>;',
    "}",
  ].join("\n");
  expect(violationsForSource("src/components/Probe.tsx", safeJsxProbe)).toEqual([]);
  const roundProbe = [
    "export function concatProbe(el: HTMLElement, prefix: string, error: unknown) {",
    "  el.textContent = prefix.concat(error as string);",
    "}",
    "export function trimProbe(el: HTMLElement, error: unknown) {",
    "  el.textContent = (error as string).trim();",
    "}",
    "export function aliasProbe(el: HTMLElement, flag: boolean, error: unknown) {",
    '  const messageFromFlag = flag ? (error as string) : "";',
    "  el.textContent = messageFromFlag;",
    "}",
    "export function logicalDestructureProbe(error: unknown) {",
    '  const { message } = (error as Error) || new Error("x");',
    "  return String(message);",
    "}",
    "export function logicalAssignProbe(el: HTMLElement, error: unknown) {",
    '  let messageFromAssign = "";',
    "  messageFromAssign ||= error as string;",
    "  el.textContent = messageFromAssign;",
    "}",
    "export function qualifiedNotificationProbe(error: unknown) {",
    "  new window.Notification(error as string);",
    "}",
    "export function wrappedErrorProbe(el: HTMLElement, error: unknown) {",
    "  el.textContent = String(new Error(error as string));",
    "}",
    "export function spreadProbe(el: HTMLElement, error: unknown) {",
    "  el.textContent = JSON.stringify({ ...(error as object) });",
    "}",
  ].join("\n");
  const roundViolations = violationsForSource("src/components/Probe.tsx", roundProbe).join("\n");
  expect(roundViolations).toContain("prefix.concat(error as string)");
  expect(roundViolations).toContain("(error as string).trim()");
  expect(roundViolations).toContain("el.textContent = messageFromFlag");
  expect(roundViolations).toContain('const { message } = (error as Error) || new Error("x")');
  expect(roundViolations).toContain("el.textContent = messageFromAssign");
  expect(roundViolations).toContain("new window.Notification(error as string)");
  expect(roundViolations).toContain("String(new Error(error as string))");
  expect(roundViolations).toContain("JSON.stringify({ ...(error as object) })");
  const roundSafeProbe = [
    "export function safeRoundProbe(el: HTMLElement, row: { cause: string }, error: unknown, wrap: (x: unknown) => string, t: (k: string, v?: Record<string, unknown>) => string, logger: { error?: (x: string) => string }) {",
    "  el.textContent = String(row.cause);",
    "  el.title = row.cause;",
    '  const rowCause = t("key", { detail: row.cause });',
    '  const helper = t("key", { detail: wrap({ raw: error }) });',
    '  const nestedHelper = t("key", { detail: { nested: wrap({ raw: error }) } });',
    '  const code = (error as { code?: string }).code?.trim() ?? "";',
    '  const loggerSafe = String(logger.error?.("x"));',
    '  const safeBranch = error === null ? "x" : "y";',
    "  return { rowCause, helper, nestedHelper, code, loggerSafe, safeBranch };",
    "}",
  ].join("\n");
  expect(violationsForSource("src/components/Probe.tsx", roundSafeProbe)).toEqual([]);
  const round26Probe = [
    "export function spreadBaseProbe(error: unknown) {",
    "  return <div {...{ title: error }} />;",
    "}",
    "export function spreadLogicalProbe(flag: boolean, error: unknown) {",
    "  return <Banner {...(flag && { error })} />;",
    "}",
    "export function wrappedToStringProbe(el: HTMLElement, error: unknown) {",
    "  el.textContent = new Error(error as string).toString();",
    "}",
    "export function wrappedAliasProbe(el: HTMLElement, error: unknown) {",
    "  const wrappedAlias = new Error(error as string);",
    "  el.textContent = String(wrappedAlias);",
    "}",
    "export function wrappedDestructureProbe(error: unknown) {",
    "  const { message } = new Error(error as string);",
    "  return message;",
    "}",
    "export function optionSinkProbe(error: unknown) {",
    "  document.body.append(new Option(error as string));",
    "}",
    "export function domExceptionProbe(el: HTMLElement, error: unknown) {",
    "  el.textContent = String(new DOMException(error as string));",
    "}",
    "export function causeCarrierProbe(el: HTMLElement, error: unknown) {",
    '  const carrierProbeWrapped = new Error("Upload failed", { cause: error });',
    "  el.textContent = String(carrierProbeWrapped.cause);",
    "}",
    "export function causeCarrierDestructureProbe(el: HTMLElement, error: unknown) {",
    '  const carrierDestructWrapped = new Error("Upload failed", { cause: error });',
    "  const { cause: carrierDestructRoot } = carrierDestructWrapped;",
    "  el.textContent = String(carrierDestructRoot);",
    "}",
  ].join("\n");
  const round26Violations = violationsForSource("src/components/Probe.tsx", round26Probe).join("\n");
  expect(round26Violations).toContain("<div {...{ title: error }} />");
  expect(round26Violations).toContain("<Banner {...(flag && { error })} />");
  expect(round26Violations).toContain("new Error(error as string).toString()");
  expect(round26Violations).toContain("el.textContent = String(wrappedAlias)");
  expect(round26Violations).toContain("const { message } = new Error(error as string)");
  expect(round26Violations).toContain("new Option(error as string)");
  expect(round26Violations).toContain("String(new DOMException(error as string))");
  expect(round26Violations).toContain("String(carrierProbeWrapped.cause)");
  expect(round26Violations).toContain("String(carrierDestructRoot)");
  const round26SafeProbe = [
    "export function safeSpreadProbe() {",
    '  return <div {...{ title: "static" }} />;',
    "}",
    "export function safeWrappedProbe(el: HTMLElement) {",
    '  const wrapped = new Error("static");',
    "  el.textContent = String(wrapped);",
    '  el.title = new Error("static").toString();',
    "  return wrapped;",
    "}",
    "export function safeCauseWrapperProbe(el: HTMLElement, error: unknown) {",
    '  const wrapped = new Error("Upload failed", { cause: error });',
    "  const { message } = wrapped;",
    "  el.textContent = String(wrapped);",
    "  el.textContent = wrapped.toString();",
    '  const typed = new TypeError("safe", { cause: error });',
    "  el.textContent = typed.toString();",
    "  return message;",
    "}",
    "export function safeObjectLiteralProbe(el: HTMLElement, error: unknown) {",
    "  el.textContent = ({ detail: error as string }).toString();",
    "}",
    "export function safeOptionProbe() {",
    '  return new Option("Label", "value");',
    "}",
  ].join("\n");
  expect(violationsForSource("src/components/Probe.tsx", round26SafeProbe)).toEqual([]);
  const round28Probe = [
    "export function errorCallNoNewProbe(el: HTMLElement, error: unknown) {",
    "  const errorCallAlias = Error(error as string);",
    "  el.textContent = String(errorCallAlias);",
    "}",
    "export function errorCallNoNewDirectProbe(el: HTMLElement, error: unknown) {",
    "  el.textContent = String(TypeError(error as string));",
    "}",
    "export function qualifiedErrorCallProbe(el: HTMLElement, error: unknown) {",
    "  el.textContent = String(window.Error(error as string));",
    "}",
    "export function causeCallCarrierProbe(el: HTMLElement, error: unknown) {",
    '  const errorCallCarrier = Error("static failure", { cause: error });',
    "  el.textContent = String(errorCallCarrier.cause);",
    "}",
    "export function causeDestructureVarProbe(el: HTMLElement, error: unknown) {",
    '  const wrappedForCauseD = new Error("Upload failed", { cause: error });',
    "  const { cause: causeAliasD } = wrappedForCauseD;",
    "  el.textContent = String(causeAliasD);",
    "}",
    "export function causeCastProbe(el: HTMLElement, error: unknown) {",
    '  const wrappedForCast = new Error("Upload failed", { cause: error }) as Error;',
    "  el.textContent = String(wrappedForCast.cause);",
    "}",
    "export function causeParenProbe(el: HTMLElement, error: unknown) {",
    '  const wrappedForParen = (new Error("Upload failed", { cause: error }));',
    "  el.textContent = String(wrappedForParen.cause);",
    "}",
    "export function causeConditionalProbe(el: HTMLElement, flag: boolean, error: unknown) {",
    '  const wrappedForCond = flag ? new Error("Upload failed", { cause: error }) : new Error("safe");',
    "  el.textContent = String(wrappedForCond.cause);",
    "}",
    "export function causeNestedMessageProbe(el: HTMLElement, error: unknown) {",
    '  const wrappedForNestedMessage = new Error("Upload failed", { cause: error });',
    "  const { cause: { message: nestedCauseMessage } } = wrappedForNestedMessage as Error & { cause: { message: string } };",
    "  el.textContent = nestedCauseMessage;",
    "}",
    "export function createElementProbe(error: unknown) {",
    '  return React.createElement("div", { title: error as string });',
    "}",
    "export function cloneElementProbe(node: React.ReactElement, error: unknown) {",
    "  return React.cloneElement(node, { title: error as string });",
    "}",
    "export function fromEntriesProbe(error: unknown) {",
    '  return JSON.stringify(Object.fromEntries([["detail", error as string]]));',
    "}",
    "export function freezeProbe(error: unknown) {",
    "  return JSON.stringify(Object.freeze({ detail: error as string }));",
    "}",
  ].join("\n");
  const round28Violations = violationsForSource("src/components/Probe.tsx", round28Probe).join("\n");
  expect(round28Violations).toContain("String(errorCallAlias)");
  expect(round28Violations).toContain("String(TypeError(error as string))");
  expect(round28Violations).toContain("String(window.Error(error as string))");
  expect(round28Violations).toContain("String(errorCallCarrier.cause)");
  expect(round28Violations).toContain("String(causeAliasD)");
  expect(round28Violations).toContain("String(wrappedForCast.cause)");
  expect(round28Violations).toContain("String(wrappedForParen.cause)");
  expect(round28Violations).toContain("String(wrappedForCond.cause)");
  expect(round28Violations).toContain("const { cause: { message: nestedCauseMessage } } = wrappedForNestedMessage");
  expect(round28Violations).toContain('React.createElement("div", { title: error as string })');
  expect(round28Violations).toContain("React.cloneElement(node, { title: error as string })");
  expect(round28Violations).toContain("Object.fromEntries([");
  expect(round28Violations).toContain("Object.freeze({ detail: error as string })");
  const round28SafeProbe = [
    "export function safeRound28Probe(el: HTMLElement, error: unknown, t: (k: string, v?: Record<string, unknown>) => string) {",
    '  const safeErrorCall = Error("static failure");',
    "  el.textContent = String(safeErrorCall);",
    '  el.textContent = String(new Error("static", { cause: error }));',
    '  const causeWrapper = new Error("static", { cause: error });',
    "  const { message: safeMessage } = causeWrapper;",
    '  const safeCreate = React.createElement("div", { title: "static" });',
    '  const safeCreateHelper = React.createElement("div", { title: t("key", { detail: (error as { code: string }).code }) });',
    '  const safeFromEntries = JSON.stringify(Object.fromEntries([["detail", "static"]]));',
    "  const safeFreeze = JSON.stringify(Object.freeze({ detail: (error as { code: string }).code }));",
    "  return { safeMessage, safeCreate, safeCreateHelper, safeFromEntries, safeFreeze };",
    "}",
  ].join("\n");
  expect(violationsForSource("src/components/Probe.tsx", round28SafeProbe)).toEqual([]);
  const round29Probe = [
    "export function round29CauseDefaultDirect(el: HTMLElement, error: unknown) {",
    '  const { cause: causeDefaultDirect = new Error("fallback") } = error as Error;',
    "  el.textContent = String(causeDefaultDirect);",
    "}",
    "export function round29CauseDefaultCarrier(el: HTMLElement, error: unknown) {",
    '  const carrierDefaultWrapped = new Error("Upload failed", { cause: error });',
    '  const { cause: causeDefaultCarrier = new Error("fallback") } = carrierDefaultWrapped;',
    "  el.textContent = String(causeDefaultCarrier);",
    "}",
    "export function round29CauseDefaultFactory(el: HTMLElement, error: unknown) {",
    '  const factoryDefaultWrapped = Error("static failure", { cause: error });',
    '  const { cause: causeDefaultFactory = new Error("fallback") } = factoryDefaultWrapped;',
    "  el.textContent = String(causeDefaultFactory);",
    "}",
    "export function round29CauseDefaultConditional(el: HTMLElement, flag: boolean, error: unknown) {",
    '  const conditionalDefaultWrapped = flag ? new Error("x", { cause: error }) : undefined;',
    '  const { cause: causeDefaultConditional = new Error("fallback") } = conditionalDefaultWrapped ?? new Error("safe");',
    "  el.textContent = String(causeDefaultConditional);",
    "}",
    "export function round29CauseNestedStackAlias(el: HTMLElement, error: unknown) {",
    '  const nestedStackWrapped = new Error("Upload failed", { cause: error });',
    "  const { cause: { stack: nestedStackTrace } } = nestedStackWrapped as Error & { cause: { stack: string } };",
    "  el.textContent = nestedStackTrace;",
    "}",
    "export function round29TranslatorParam(error: unknown, tr: (key: string, vars?: Record<string, string>) => string) {",
    '  return tr("key", { detail: error as string });',
    "}",
    "export function round29TranslatorParamType(error: unknown, trAlias: Translate) {",
    '  return trAlias("common_error", { detail: error as string });',
    "}",
    "export function round29FromEntriesMap(error: unknown) {",
    '  return JSON.stringify(Object.fromEntries(new Map([["detail", error as string]])));',
    "}",
    "export function round29PreventExtensions(error: unknown) {",
    "  return JSON.stringify(Object.preventExtensions({ detail: error as string }));",
    "}",
    "export function round29Seal(error: unknown) {",
    "  return JSON.stringify(Object.seal({ detail: error as string }));",
    "}",
  ].join("\n");
  const round29Violations = violationsForSource("src/components/Probe.tsx", round29Probe).join("\n");
  expect(round29Violations).toContain("String(causeDefaultDirect)");
  expect(round29Violations).toContain("String(causeDefaultCarrier)");
  expect(round29Violations).toContain("String(causeDefaultFactory)");
  expect(round29Violations).toContain("String(causeDefaultConditional)");
  expect(round29Violations).toContain("nestedStackTrace");
  expect(round29Violations).toContain('tr("key", { detail: error as string })');
  expect(round29Violations).toContain('trAlias("common_error", { detail: error as string })');
  expect(round29Violations).toContain("Object.fromEntries(new Map");
  expect(round29Violations).toContain("Object.preventExtensions");
  expect(round29Violations).toContain("Object.seal");
  const round29SafeProbe = [
    "export function round29SafeDomainCause(el: HTMLElement, row: { cause?: string }) {",
    '  const { cause: safeDomainCause = "none" } = row;',
    "  el.textContent = safeDomainCause;",
    "}",
    "export function round29SafeCarrierDefault(el: HTMLElement, error: unknown, t: (k: string, v?: Record<string, unknown>) => string) {",
    '  const safeCarrierWrapped = new Error("Upload failed", { cause: error });',
    '  const { cause: safeCarrierCause = "none" } = safeCarrierWrapped;',
    '  el.textContent = safeCarrierCause === null ? "x" : t("key", { detail: apiErrorMessage(t, error) });',
    "}",
    "export function round29SafeHelperParam(error: unknown, wrap: (value: { raw: unknown }) => string) {",
    "  return wrap({ raw: error });",
    "}",
    "export function round29SafeDomainFields(el: HTMLElement, row: { cause: string }, error: unknown) {",
    '  const safeEntries = JSON.stringify(Object.fromEntries([["detail", row.cause]]));',
    "  const safeFrozen = JSON.stringify(Object.freeze({ detail: row.cause }));",
    "  const safePrevented = JSON.stringify(Object.preventExtensions({ detail: (error as { code: string }).code }));",
    '  const safeCreated = React.createElement("div", { title: row.cause });',
    "  el.textContent = row.cause;",
    "  return { safeEntries, safeFrozen, safePrevented, safeCreated };",
    "}",
    "export function round29SafeNewMap(error: unknown, t: (k: string, v?: Record<string, unknown>) => string) {",
    '  return JSON.stringify(Object.fromEntries(new Map([["detail", apiErrorMessage(t, error)]])));',
    "}",
  ].join("\n");
  expect(violationsForSource("src/components/Probe.tsx", round29SafeProbe)).toEqual([]);
  const round30Probe = [
    'import type { MessageKey, Translate } from "@/i18n";',
    "type Round30Tr = Translate;",
    "export function round30InlineMessageKey(error: unknown, tr: (key: MessageKey, vars?: Record<string, string | number>) => string) {",
    '  return tr("common_error", { detail: error as string, probe: "inline" });',
    "}",
    "export function round30AliasType(error: unknown, tr: Round30Tr) {",
    '  return tr("common_error", { detail: error as string, probe: "alias" });',
    "}",
    "export function round30WrapperConst(error: unknown, t: Translate) {",
    "  const tr: Translate = (key, vars) => t(key, vars);",
    '  return tr("common_error", { detail: error as string, probe: "wrapper" });',
    "}",
    "export function round30MemberTyped(error: unknown, i18n: { tr: Translate }) {",
    '  return i18n.tr("common_error", { detail: error as string, probe: "member" });',
    "}",
    "export function round30HookDefault(error: unknown, tr = useT()) {",
    '  return tr("common_error", { detail: error as string, probe: "hookdefault" });',
    "}",
    "export function round30DestructuredDefault(error: unknown, t: Translate, { t: tr }: { t: Translate } = { t }) {",
    '  return tr("common_error", { detail: error as string, probe: "destructureddefault" });',
    "}",
    "export function round30MapEntries(error: unknown) {",
    '  return JSON.stringify(Object.fromEntries(new Map([["detail", error as string]]).entries()));',
    "}",
    "export function round30MapBuilder(error: unknown) {",
    '  return JSON.stringify(Object.fromEntries(new Map<string, string>().set("detail", error as string)));',
    "}",
    "export function round30MapSpread(error: unknown) {",
    '  return JSON.stringify(Object.fromEntries([...new Map([["detail", error as string]])]));',
    "}",
    "class Round30MessageError extends Error {",
    "  constructor(message: unknown) {",
    "    super(message as string);",
    "  }",
    "}",
    "export function round30CustomMessageCtor(el: HTMLElement, error: unknown) {",
    "  el.textContent = String(new Round30MessageError(error as string));",
    "}",
    "export function round30CustomCauseAssign(el: HTMLElement, error: unknown) {",
    "  class Round30CauseError extends Error {",
    "    constructor(cause: unknown) {",
    '      super("failed");',
    "      this.cause = cause;",
    "    }",
    "  }",
    "  const wrapped = new Round30CauseError(error);",
    "  el.textContent = String(wrapped.cause);",
    "}",
    "class Round30ParamCauseError extends Error {",
    "  constructor(private readonly cause: unknown) {",
    '    super("failed", { cause });',
    "  }",
    "}",
    "export function round30ParameterPropertyCause(el: HTMLElement, error: unknown) {",
    "  el.textContent = String(new Round30ParamCauseError(error).cause);",
    "}",
    "export function round30CatchCauseProbe(el: HTMLElement) {",
    "  try {",
    '    throw new Error("x");',
    "  } catch (cause) {",
    "    el.textContent = String(cause);",
    "  }",
    "}",
  ].join("\n");
  const round30Violations = violationsForSource("src/components/Probe.tsx", round30Probe).join("\n");
  expect(round30Violations).toContain('probe: "inline"');
  expect(round30Violations).toContain('probe: "alias"');
  expect(round30Violations).toContain('probe: "wrapper"');
  expect(round30Violations).toContain('probe: "member"');
  expect(round30Violations).toContain('probe: "hookdefault"');
  expect(round30Violations).toContain('probe: "destructureddefault"');
  expect(round30Violations).toContain("Object.fromEntries(new Map");
  expect(round30Violations).toContain('new Map<string, string>().set("detail", error as string)');
  expect(round30Violations).toContain("Object.fromEntries([...new Map");
  expect(round30Violations).toContain("String(new Round30MessageError(error as string))");
  expect(round30Violations).toContain("String(wrapped.cause)");
  expect(round30Violations).toContain("String(new Round30ParamCauseError(error).cause)");
  expect(round30Violations).toContain("String(cause)");
  const round30SafeProbe = [
    'import type { MessageKey, Translate } from "@/i18n";',
    "type Round30SafeTr = Translate;",
    "export function round30SafeInlineMessageKey(tr: (key: MessageKey, vars?: Record<string, string | number>) => string, code: string) {",
    '  return tr("common_error", { detail: code });',
    "}",
    "export function round30SafeAliasType(tr: Round30SafeTr, code: string) {",
    '  return tr("common_error", { detail: code });',
    "}",
    "export function round30SafeWrapperConst(t: Translate, code: string) {",
    "  const tr: Translate = (key, vars) => t(key, vars);",
    '  return tr("common_error", { detail: code });',
    "}",
    "export function round30SafeMemberTyped(i18n: { tr: Translate }, code: string) {",
    '  return i18n.tr("common_error", { detail: code });',
    "}",
    "export function round30SafeHookDefault(code: string) {",
    "  const tr = useT();",
    '  return tr("common_error", { detail: code });',
    "}",
    "export function round30SafeMapEntries(error: unknown) {",
    '  return JSON.stringify(Object.fromEntries(new Map([["detail", (error as { code: string }).code]]).entries()));',
    "}",
    "export function round30SafeMapBuilder(row: { cause: string }) {",
    '  return JSON.stringify(Object.fromEntries(new Map<string, string>().set("detail", row.cause)));',
    "}",
    "export function round30SafeMapSpread(error: unknown, t: Translate) {",
    '  return JSON.stringify(Object.fromEntries([...new Map([["detail", apiErrorMessage(t, error)]])]));',
    "}",
    "class Round30SafeWrappedError extends Error {",
    "  constructor(cause: unknown) {",
    '    super("failed", { cause });',
    "  }",
    "}",
    "class Round30SafeManualWrappedError extends Error {",
    "  constructor(cause: unknown) {",
    '    super("failed");',
    "    this.cause = cause;",
    "  }",
    "}",
    "export function round30SafeWrapped(el: HTMLElement, error: unknown) {",
    "  const wrapped = new Round30SafeWrappedError(error);",
    "  const manual = new Round30SafeManualWrappedError(error);",
    "  el.textContent = String(wrapped);",
    "  el.textContent = String(manual);",
    "  return { wrapped, manual };",
    "}",
    "export function round30SafeDomainCause(el: HTMLElement, row: { cause: string }) {",
    "  const cause = row.cause;",
    "  el.textContent = cause;",
    "}",
    "export function round30SafeDomainCauseDestructure(el: HTMLElement, row: { cause: { stack: string; message: string } }) {",
    "  const { cause: { stack, message: domainMessage } } = row;",
    "  el.textContent = stack;",
    "  el.textContent = domainMessage;",
    "}",
  ].join("\n");
  expect(violationsForSource("src/components/Probe.tsx", round30SafeProbe)).toEqual([]);
  const round31Probe = [
    "class Round31NoCtorError extends Error {}",
    "export function round31NoCtorCause(el: HTMLElement, error: unknown) {",
    '  const wrapped = new Round31NoCtorError("Upload failed", { cause: error });',
    "  el.textContent = String(wrapped.cause);",
    "}",
    "export function round31NoCtorMessage(el: HTMLElement, error: unknown) {",
    "  el.textContent = String(new Round31NoCtorError(error as string));",
    "}",
    "class Round31ForwardingError extends Error {",
    "  constructor(...args: ConstructorParameters<typeof Error>) {",
    "    super(...args);",
    "  }",
    "}",
    "export function round31ForwardingCause(el: HTMLElement, error: unknown) {",
    '  const wrapped = new Round31ForwardingError("Upload failed", { cause: error });',
    "  el.textContent = String(wrapped.cause);",
    "}",
    "export function round31ForwardingMessage(el: HTMLElement, error: unknown) {",
    "  el.textContent = String(new Round31ForwardingError(error as string));",
    "}",
    "class Round31TemplateError extends Error {",
    "  constructor(detail: string) {",
    "    super(`Upload failed: $" + "{detail}`);",
    "  }",
    "}",
    "export function round31TemplateMessage(el: HTMLElement, error: unknown) {",
    "  el.textContent = String(new Round31TemplateError(error as string));",
    "}",
    "class Round31DestructuredError extends Error {",
    "  constructor({ detail }: { detail: string }) {",
    "    super(detail);",
    "  }",
    "}",
    "export function round31DestructuredMessage(el: HTMLElement, error: unknown) {",
    "  el.textContent = String(new Round31DestructuredError({ detail: error as string }));",
    "}",
    "class Round31BaseError extends Error {",
    "  constructor(cause: unknown) {",
    '    super("failed", { cause });',
    "  }",
    "}",
    "class Round31ChildError extends Round31BaseError {}",
    "export function round31ChildCause(el: HTMLElement, error: unknown) {",
    "  const wrapped = new Round31ChildError(error);",
    "  el.textContent = String(wrapped.cause);",
    "}",
    "class Round31StaticRestError extends Error {",
    "  constructor(...args: unknown[]) {",
    '    super("failed", ...args);',
    "  }",
    "}",
    "export function round31StaticRestCause(el: HTMLElement, error: unknown) {",
    "  el.textContent = String(new Round31StaticRestError({ cause: error }).cause);",
    "}",
  ].join("\n");
  const round31Violations = violationsForSource("src/components/Probe.tsx", round31Probe).join("\n");
  expect(round31Violations).toContain("String(wrapped.cause)");
  expect(round31Violations).toContain("String(new Round31NoCtorError(error as string))");
  expect(round31Violations).toContain("String(new Round31ForwardingError(error as string))");
  expect(round31Violations).toContain("String(new Round31TemplateError(error as string))");
  expect(round31Violations).toContain("String(new Round31DestructuredError({ detail: error as string }))");
  expect(round31Violations).toContain("String(new Round31StaticRestError({ cause: error }).cause)");
  const round31SafeProbe = [
    "class Round31SafeDetailError extends Error {",
    "  constructor(readonly detail: string) {",
    '    super("failed");',
    "  }",
    "}",
    "class Round31SafeTemplateError extends Error {",
    "  constructor(detail: string) {",
    "    super(`Upload failed: $" + "{detail}`);",
    "  }",
    "}",
    "class Round31SafeBaseError extends Error {",
    "  constructor(cause: unknown) {",
    '    super("failed", { cause });',
    "  }",
    "}",
    "class Round31SafeChildError extends Round31SafeBaseError {}",
    "class Round31SafeRestError extends Error {",
    "  constructor(...args: unknown[]) {",
    '    super("failed", ...args);',
    "  }",
    "}",
    "export function round31Safe(el: HTMLElement, error: unknown, row: { cause: string }) {",
    "  el.textContent = String(new Round31SafeDetailError(error as string));",
    "  el.textContent = String(new Round31SafeTemplateError(row.cause));",
    "  el.textContent = String(new Round31SafeChildError(error));",
    "  el.textContent = String(new Round31SafeRestError(error as string));",
    "  const cause = row.cause;",
    "  el.textContent = cause;",
    "  return { row };",
    "}",
  ].join("\n");
  expect(violationsForSource("src/components/Probe.tsx", round31SafeProbe)).toEqual([]);
  const round32Probe = [
    "class Round32OptionsError extends Error {",
    "  constructor({ message, cause }: { message: string; cause?: unknown }) {",
    "    super(message, { cause });",
    "  }",
    "}",
    "class Round32DetailCauseError extends Error {",
    "  constructor({ detail, cause }: { detail: string; cause?: unknown }) {",
    "    super(detail, { cause });",
    "  }",
    "}",
    "class Round32ConfigError extends Error {",
    "  constructor(config: { label: string; cause?: unknown }) {",
    "    super(`failed: $" + "{config.label}`, { cause: config.cause });",
    "  }",
    "}",
    "const Round32AnonStaticError = class extends Error {",
    "  constructor(cause: unknown) {",
    '    super("failed", { cause });',
    "  }",
    "};",
    "const Round32AnonRawError = class extends Error {",
    "  constructor(message: string) {",
    "    super(message);",
    "  }",
    "};",
    "const Round32AliasError = class Round32InnerError extends Error {",
    "  constructor(cause: unknown) {",
    '    super("failed", { cause });',
    "  }",
    "};",
    "export function round32Probe(el: HTMLElement, error: unknown) {",
    "  const optsMessage = new Round32OptionsError({ message: error as string });",
    "  const detailMessage = new Round32DetailCauseError({ detail: error as string });",
    "  const configMessage = new Round32ConfigError({ label: error as string });",
    "  const anonRawMessage = new Round32AnonRawError(error as string);",
    '  const optsCause = new Round32OptionsError({ message: "Upload failed", cause: error });',
    '  const detailCause = new Round32DetailCauseError({ detail: "Upload failed", cause: error });',
    '  const configCause = new Round32ConfigError({ label: "upload", cause: error });',
    "  const anonCause = new Round32AnonStaticError(error);",
    "  const aliasCause = new Round32AliasError(error);",
    "  el.textContent = String(optsMessage);",
    "  el.textContent = String(detailMessage);",
    "  el.textContent = String(configMessage);",
    "  el.textContent = String(anonRawMessage);",
    "  el.textContent = String(optsCause.cause);",
    "  el.textContent = String(detailCause.cause);",
    "  el.textContent = String(configCause.cause);",
    "  el.textContent = String(anonCause.cause);",
    "  el.textContent = String(aliasCause.cause);",
    "}",
  ].join("\n");
  const round32Violations = violationsForSource("src/components/Probe.tsx", round32Probe).join("\n");
  expect(round32Violations).toContain("String(optsMessage)");
  expect(round32Violations).toContain("String(detailMessage)");
  expect(round32Violations).toContain("String(configMessage)");
  expect(round32Violations).toContain("String(anonRawMessage)");
  expect(round32Violations).toContain("String(optsCause.cause)");
  expect(round32Violations).toContain("String(detailCause.cause)");
  expect(round32Violations).toContain("String(configCause.cause)");
  expect(round32Violations).toContain("String(anonCause.cause)");
  expect(round32Violations).toContain("String(aliasCause.cause)");
  const round32SafeProbe = [
    "class Round32SafeOptionsError extends Error {",
    "  constructor({ message, cause }: { message: string; cause?: unknown }) {",
    "    super(message, { cause });",
    "  }",
    "}",
    "class Round32SafeDetailCauseError extends Error {",
    "  constructor({ detail, cause }: { detail: string; cause?: unknown }) {",
    "    super(detail, { cause });",
    "  }",
    "}",
    "class Round32SafeConfigError extends Error {",
    "  constructor(config: { label: string; cause?: unknown }) {",
    "    super(`failed: $" + "{config.label}`, { cause: config.cause });",
    "  }",
    "}",
    "const Round32SafeAnonStaticError = class extends Error {",
    "  constructor(cause: unknown) {",
    '    super("failed", { cause });',
    "  }",
    "};",
    "const Round32SafeAliasError = class Round32SafeInnerError extends Error {",
    "  constructor(cause: unknown) {",
    '    super("failed", { cause });',
    "  }",
    "};",
    "export function round32Safe(el: HTMLElement, error: unknown, row: { cause: string }) {",
    '  const safeOpts = new Round32SafeOptionsError({ message: "Upload failed", cause: error });',
    '  const safeDetail = new Round32SafeDetailCauseError({ detail: "Upload failed", cause: error });',
    '  const safeConfig = new Round32SafeConfigError({ label: "upload", cause: error });',
    "  const safeAnon = new Round32SafeAnonStaticError(error);",
    "  const safeAlias = new Round32SafeAliasError(error);",
    "  el.textContent = String(safeOpts);",
    "  el.textContent = String(safeDetail);",
    "  el.textContent = String(safeConfig);",
    "  el.textContent = String(safeAnon);",
    "  el.textContent = String(safeAlias);",
    "  el.textContent = row.cause;",
    "  return row;",
    "}",
  ].join("\n");
  expect(violationsForSource("src/components/Probe.tsx", round32SafeProbe)).toEqual([]);
  const round33Probe = [
    "class Round33BaseError extends Error {",
    "  constructor({ message, cause }: { message: string; cause?: unknown }) {",
    "    super(message, { cause });",
    "  }",
    "}",
    "class Round33ForwardError extends Round33BaseError {",
    "  constructor(options: { message: string; cause?: unknown }) {",
    "    super(options);",
    "  }",
    "}",
    "class Round33BaseConfigError extends Error {",
    "  constructor(config: { label: string; cause?: unknown }) {",
    "    super(config.label, { cause: config.cause });",
    "  }",
    "}",
    "class Round33ForwardConfigError extends Round33BaseConfigError {",
    "  constructor(config: { label: string; cause?: unknown }) {",
    "    super(config);",
    "  }",
    "}",
    "class Round33SpreadError extends Error {",
    "  constructor({ message, cause }: { message: string; cause?: unknown }) {",
    "    super(message, { cause });",
    "  }",
    "}",
    "export function round33Probe(el: HTMLElement, error: unknown) {",
    "  const rawMessage = new Round33ForwardError({ message: error as string });",
    '  const rawCause = new Round33ForwardError({ message: "Upload failed", cause: error });',
    "  const rawConfigMessage = new Round33ForwardConfigError({ label: error as string });",
    '  const rawConfigCause = new Round33ForwardConfigError({ label: "upload", cause: error });',
    '  const spreadOverride = new Round33SpreadError({ message: "Upload failed", ...{ message: error as string } });',
    "  const spreadEarlier = new Round33SpreadError({ ...{ message: error as string }, ...{ cause: error } });",
    "  el.textContent = String(rawMessage);",
    "  el.textContent = String(rawCause.cause);",
    "  el.textContent = String(rawConfigMessage);",
    "  el.textContent = String(rawConfigCause.cause);",
    "  el.textContent = String(spreadOverride);",
    "  el.textContent = String(spreadEarlier);",
    "}",
  ].join("\n");
  const round33Violations = violationsForSource("src/components/Probe.tsx", round33Probe).join("\n");
  expect(round33Violations).toContain("String(rawMessage)");
  expect(round33Violations).toContain("String(rawCause.cause)");
  expect(round33Violations).toContain("String(rawConfigMessage)");
  expect(round33Violations).toContain("String(rawConfigCause.cause)");
  expect(round33Violations).toContain("String(spreadOverride)");
  expect(round33Violations).toContain("String(spreadEarlier)");
  const round33SafeProbe = [
    "class Round33SafeBaseError extends Error {",
    "  constructor({ message, cause }: { message: string; cause?: unknown }) {",
    "    super(message, { cause });",
    "  }",
    "}",
    "class Round33SafeForwardError extends Round33SafeBaseError {",
    "  constructor(options: { message: string; cause?: unknown }) {",
    "    super(options);",
    "  }",
    "}",
    "class Round33SafeBaseConfigError extends Error {",
    "  constructor(config: { label: string; cause?: unknown }) {",
    "    super(config.label, { cause: config.cause });",
    "  }",
    "}",
    "class Round33SafeForwardConfigError extends Round33SafeBaseConfigError {",
    "  constructor(config: { label: string; cause?: unknown }) {",
    "    super(config);",
    "  }",
    "}",
    "class Round33SafeSpreadError extends Error {",
    "  constructor({ message, cause }: { message: string; cause?: unknown }) {",
    "    super(message, { cause });",
    "  }",
    "}",
    "export function round33Safe(el: HTMLElement, error: unknown) {",
    '  const forwarded = new Round33SafeForwardError({ message: "Upload failed", cause: error });',
    '  const forwardedConfig = new Round33SafeForwardConfigError({ label: "upload", cause: error });',
    '  const spreadStatic = new Round33SafeSpreadError({ message: "Upload failed", ...{ cause: error } });',
    '  const spreadOverrideToStatic = new Round33SafeSpreadError({ ...{ message: error as string }, message: "Upload failed", cause: error });',
    '  const spreadStaticFirst = new Round33SafeSpreadError({ ...{ message: "Upload failed", cause: error }, ...{ cause: error } });',
    "  el.textContent = String(forwarded);",
    "  el.textContent = String(forwardedConfig);",
    "  el.textContent = String(spreadStatic);",
    "  el.textContent = String(spreadOverrideToStatic);",
    "  el.textContent = String(spreadStaticFirst);",
    "  return error;",
    "}",
  ].join("\n");
  expect(violationsForSource("src/components/Probe.tsx", round33SafeProbe)).toEqual([]);
  expect(
    violations.join("\n") || "no violations",
    [
      "Raw server error messages must never reach the UI: map every caught API error through",
      "apiErrorMessage(t, error) from @/api/errors so API_ERROR_KEYS picks the localized dictionary string.",
      "Legitimate non-API .message reads belong in ALLOWED_MESSAGE_READS with an explicit reason.",
      "Violations:",
      ...violations,
    ].join("\n"),
  ).toBe("no violations");
  expect(staleAllowed, "ALLOWED_MESSAGE_READS entries must match a live message read").toEqual([]);
});
