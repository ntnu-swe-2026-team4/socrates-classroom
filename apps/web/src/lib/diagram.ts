import { diagramSegmentsOf, type DiagramSegment } from "@socrates/contract";

export type DiagramElement = {
  kind: "element";
  at: number;
  tag: string;
  attrs: Record<string, string>;
  children: DiagramNode[];
};
export type DiagramNode = DiagramElement | { kind: "text"; at: number; text: string };
export type SanitizedDiagram = { root: DiagramElement; label: string | null };
export type DialogueSegment =
  | { kind: "text"; at: number; text: string }
  | { kind: "diagram"; at: number; diagram: SanitizedDiagram };

const SVG_NS = "http://www.w3.org/2000/svg";
const ELEMENT_NODE = 1;
const TEXT_NODE = 3;
const MAX_SVG_SOURCE_LENGTH = 100_000;
const MAX_DIAGRAMS_PER_REPLY = 4;
const MAX_TOTAL_SVG_SOURCE_LENGTH = 200_000;

const ALLOWED_TAGS: ReadonlySet<string> = new Set([
  "svg",
  "g",
  "defs",
  "symbol",
  "use",
  "marker",
  "title",
  "desc",
  "path",
  "rect",
  "circle",
  "ellipse",
  "line",
  "polyline",
  "polygon",
  "text",
  "tspan",
  "textPath",
  "linearGradient",
  "radialGradient",
  "stop",
  "pattern",
  "clipPath",
  "mask",
]);

const GLOBAL_ATTRS: ReadonlySet<string> = new Set([
  "transform",
  "opacity",
  "fill",
  "fill-opacity",
  "fill-rule",
  "stroke",
  "stroke-opacity",
  "stroke-width",
  "stroke-dasharray",
  "stroke-dashoffset",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-miterlimit",
  "paint-order",
  "color",
  "font-family",
  "font-size",
  "font-size-adjust",
  "font-weight",
  "font-style",
  "letter-spacing",
  "text-anchor",
  "dominant-baseline",
  "alignment-baseline",
  "baseline-shift",
  "direction",
  "writing-mode",
  "clip-rule",
  "display",
  "visibility",
  "overflow",
  "vector-effect",
  "shape-rendering",
  "text-rendering",
]);

const TAG_ATTRS: Record<string, ReadonlySet<string>> = {
  svg: new Set(["viewBox", "preserveAspectRatio", "width", "height", "x", "y", "xmlns"]),
  symbol: new Set(["viewBox", "preserveAspectRatio"]),
  marker: new Set([
    "viewBox",
    "preserveAspectRatio",
    "refX",
    "refY",
    "markerWidth",
    "markerHeight",
    "markerUnits",
    "orient",
  ]),
  path: new Set(["d", "pathLength"]),
  rect: new Set(["x", "y", "width", "height", "rx", "ry"]),
  circle: new Set(["cx", "cy", "r"]),
  ellipse: new Set(["cx", "cy", "rx", "ry"]),
  line: new Set(["x1", "y1", "x2", "y2"]),
  polyline: new Set(["points"]),
  polygon: new Set(["points"]),
  text: new Set(["x", "y", "dx", "dy", "rotate", "textLength", "lengthAdjust", "text-decoration"]),
  tspan: new Set(["x", "y", "dx", "dy", "rotate", "textLength", "lengthAdjust"]),
  textPath: new Set(["startOffset", "method", "spacing", "side"]),
  use: new Set(["x", "y", "width", "height"]),
  linearGradient: new Set(["x1", "y1", "x2", "y2", "gradientUnits", "gradientTransform", "spreadMethod"]),
  radialGradient: new Set(["cx", "cy", "r", "fx", "fy", "fr", "gradientUnits", "gradientTransform", "spreadMethod"]),
  stop: new Set(["offset", "stop-color", "stop-opacity"]),
  pattern: new Set([
    "x",
    "y",
    "width",
    "height",
    "viewBox",
    "preserveAspectRatio",
    "patternUnits",
    "patternContentUnits",
    "patternTransform",
  ]),
  clipPath: new Set(["clipPathUnits"]),
  mask: new Set(["x", "y", "width", "height", "maskUnits", "maskContentUnits"]),
};

const PAINT_ATTRS: ReadonlySet<string> = new Set(["fill", "stroke"]);
const URL_REF_ATTRS: ReadonlySet<string> = new Set(["clip-path", "mask", "marker-start", "marker-mid", "marker-end"]);
const URL_REF_PATTERN = /^url\(["']?#([^"'()\s]+)["']?\)$/i;
const ANY_URL_PATTERN = /url\s*\(/i;
const FRAGMENT_PATTERN = /^#(.+)$/;

interface SanitizeContext {
  ids: Map<string, string>;
  elementIds: Map<Element, string>;
}

export function dialogueSegmentsOf(text: string, idPrefix: string): DialogueSegment[] {
  let diagramCount = 0;
  let totalLength = 0;
  return diagramSegmentsOf(text).map((segment: DiagramSegment, at) => {
    if (segment.kind === "text") return { kind: "text", at, text: segment.text };
    if (diagramCount >= MAX_DIAGRAMS_PER_REPLY || totalLength + segment.svg.length > MAX_TOTAL_SVG_SOURCE_LENGTH) {
      return { kind: "text", at, text: segment.svg };
    }
    diagramCount += 1;
    totalLength += segment.svg.length;
    const diagram = sanitizedDiagramOf(segment.svg, `${idPrefix}d${at}-`);
    return diagram ? { kind: "diagram", at, diagram } : { kind: "text", at, text: segment.svg };
  });
}

export function plainSegmentOf(text: string): DialogueSegment[] {
  return text.trim() ? [{ kind: "text", at: 0, text }] : [];
}

export function sanitizedDiagramOf(svg: string, idPrefix: string): SanitizedDiagram | null {
  if (svg.length === 0 || svg.length > MAX_SVG_SOURCE_LENGTH) return null;
  let document: Document;
  try {
    document = new DOMParser().parseFromString(declareXlink(svg), "image/svg+xml");
  } catch {
    return null;
  }
  if (document.getElementsByTagName("parsererror").length > 0) return null;
  const root = document.documentElement;
  if (!root || root.namespaceURI !== SVG_NS || root.tagName !== "svg") return null;
  const context = collectIds(root, idPrefix);
  const tree = elementOf(root, context, 0);
  if (!tree) return null;
  return { root: tree, label: titleOf(root) };
}

const XLINK_NS = "http://www.w3.org/1999/xlink";
const ROOT_TAG_PATTERN = /<svg(?=[\s/>])/i;
const XLINK_DECLARATION = `<svg xmlns:xlink="${XLINK_NS}"`;

function declareXlink(svg: string): string {
  if (!/xlink:/i.test(svg) || /xmlns(?::[\w-]+)?\s*=\s*["'][^"']*xlink/i.test(svg)) return svg;
  return svg.replace(ROOT_TAG_PATTERN, XLINK_DECLARATION);
}

function collectIds(root: Element, idPrefix: string): SanitizeContext {
  const ids = new Map<string, string>();
  const elementIds = new Map<Element, string>();
  let next = 0;
  const visit = (element: Element): void => {
    const id = element.getAttribute("id");
    if (id) {
      const mapped = `${idPrefix}${next}`;
      next += 1;
      elementIds.set(element, mapped);
      if (!ids.has(id)) ids.set(id, mapped);
    }
    for (const child of [...element.children]) visit(child);
  };
  visit(root);
  return { ids, elementIds };
}

function elementOf(element: Element, context: SanitizeContext, at: number): DiagramElement | null {
  const tag = element.tagName;
  if (element.namespaceURI !== SVG_NS || !ALLOWED_TAGS.has(tag)) return null;
  const attrs: Record<string, string> = {};
  for (const attr of [...element.attributes]) {
    const mapped = attributeOf(attr.name, attr.value, tag, element, context);
    if (mapped) attrs[mapped[0]] = mapped[1];
  }
  const children: DiagramNode[] = [];
  let childAt = 0;
  for (const child of [...element.childNodes]) {
    if (child.nodeType === TEXT_NODE) {
      children.push({ kind: "text", at: childAt, text: child.nodeValue ?? "" });
      childAt += 1;
    } else if (child.nodeType === ELEMENT_NODE && child instanceof Element) {
      const inner = elementOf(child, context, childAt);
      if (inner) {
        children.push(inner);
        childAt += 1;
      }
    }
  }
  return { kind: "element", at, tag, attrs, children };
}

function attributeOf(
  name: string,
  value: string,
  tag: string,
  element: Element,
  context: SanitizeContext,
): [string, string] | null {
  if (name === "id") {
    const mapped = context.elementIds.get(element);
    return mapped ? ["id", mapped] : null;
  }
  if (name === "href" || name === "xlink:href") return fragmentRef(value, context);
  if (PAINT_ATTRS.has(name)) return paintValue(name, value, context);
  if (URL_REF_ATTRS.has(name)) return urlRefValue(name, value, context);
  if (!GLOBAL_ATTRS.has(name) && !(TAG_ATTRS[tag]?.has(name) ?? false)) return null;
  if (ANY_URL_PATTERN.test(value)) return null;
  return [name, value];
}

function fragmentRef(value: string, context: SanitizeContext): [string, string] | null {
  const fragment = FRAGMENT_PATTERN.exec(value.trim());
  if (!fragment) return null;
  const mapped = context.ids.get(fragment[1] ?? "");
  return mapped ? ["href", `#${mapped}`] : null;
}

function paintValue(name: string, value: string, context: SanitizeContext): [string, string] | null {
  const ref = URL_REF_PATTERN.exec(value.trim());
  if (ref) {
    const mapped = context.ids.get(ref[1] ?? "");
    return mapped ? [name, `url(#${mapped})`] : null;
  }
  return ANY_URL_PATTERN.test(value) ? null : [name, value];
}

function urlRefValue(name: string, value: string, context: SanitizeContext): [string, string] | null {
  const ref = URL_REF_PATTERN.exec(value.trim());
  if (!ref) return null;
  const mapped = context.ids.get(ref[1] ?? "");
  return mapped ? [name, `url(#${mapped})`] : null;
}

function titleOf(root: Element): string | null {
  for (const child of [...root.children]) {
    if (child.tagName !== "title") continue;
    const label = (child.textContent ?? "").trim();
    return label || null;
  }
  return null;
}
