export type DiagramSegment = { kind: "text"; text: string } | { kind: "diagram"; svg: string };

const DIAGRAM_FENCE_OPEN = /^[ \t]{0,3}`{3,}[ \t]*svg[ \t]*$/i;
const DIAGRAM_FENCE_CLOSE = /^[ \t]{0,3}`{3,}[ \t]*$/;

export function diagramSegmentsOf(text: string): DiagramSegment[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const segments: DiagramSegment[] = [];
  let proseStart = 0;
  let at = 0;
  while (at < lines.length) {
    const line = lines[at] ?? "";
    if (!DIAGRAM_FENCE_OPEN.test(line)) {
      at += 1;
      continue;
    }
    let close = -1;
    for (let probe = at + 1; probe < lines.length; probe += 1) {
      if (DIAGRAM_FENCE_CLOSE.test(lines[probe] ?? "")) {
        close = probe;
        break;
      }
    }
    if (close < 0) {
      at += 1;
      continue;
    }
    const prose = lines.slice(proseStart, at).join("\n").trim();
    if (prose) segments.push({ kind: "text", text: prose });
    segments.push({ kind: "diagram", svg: lines.slice(at + 1, close).join("\n") });
    proseStart = close + 1;
    at = close + 1;
  }
  const tail = lines.slice(proseStart).join("\n").trim();
  if (tail) segments.push({ kind: "text", text: tail });
  return segments;
}

export function stripDiagramBlocks(text: string): string {
  return diagramSegmentsOf(text)
    .filter((segment): segment is Extract<DiagramSegment, { kind: "text" }> => segment.kind === "text")
    .map((segment) => segment.text)
    .join("\n\n");
}

export function hasOpenDiagramFence(text: string): boolean {
  return openDiagramFenceAtOf(text) >= 0;
}

export function stripDiagramBlocksForSpeech(text: string): string {
  const stripped = stripDiagramBlocks(text);
  const at = openDiagramFenceAtOf(stripped);
  return at < 0 ? stripped : stripped.slice(0, at).trim();
}

function openDiagramFenceAtOf(text: string): number {
  let open = false;
  let at = -1;
  let start = 0;
  for (const line of text.replace(/\r\n?/g, "\n").split("\n")) {
    if (open ? DIAGRAM_FENCE_CLOSE.test(line) : DIAGRAM_FENCE_OPEN.test(line)) {
      open = !open;
      if (open) at = start;
    }
    start += line.length + 1;
  }
  return open ? at : -1;
}
