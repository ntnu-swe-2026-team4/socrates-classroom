import { useId } from "react";
import type React from "react";
import type { ActivityLive, StudentLive } from "@socrates/contract";
import { Card } from "@/components/ui";
import { type MessageKey, useT } from "@/i18n";

type ToneKey = "engaged" | "neutral" | "confused" | "dismissive" | "none";

interface CellDef {
  readonly key: string;
  readonly label: MessageKey;
  readonly sigil: string;
  readonly angle: number;
}

const SIGIL = {
  probing: "M-8.8 -7 L-1.8 0 L-8.8 7 M0 -7 L7 0 L0 7",
  challenging: "M-8 -7.4 L8 7.4 M8 -7.4 L-8 7.4",
  confirming: "M0 -9 A9 9 0 1 0 0 9 A9 9 0 1 0 0 -9 M-4 0.4 L-1.2 3.4 L4.8 -3.4",
  thinking: "M0 -6.8 A5.4 5.4 0 1 0 0 4 A5.4 5.4 0 1 0 0 -6.8 M-2.8 5.4 L2.8 5.4 M-1.5 8 L1.5 8 M0 -2.8 L0 0.6",
  summarizing: "M-9 -6.2 L9 -6.2 M-9 0 L9 0 M-9 6.2 L2.4 6.2",
  lookup: "M-2.8 -9 A6.2 6.2 0 1 0 -2.8 3.4 A6.2 6.2 0 1 0 -2.8 -9 M1.6 1.6 L8.6 8.6",
  silent: "M-9 -2.4 Q0 6.4 9 -2.4 M-5.4 1.4 L-6.8 4.2 M0 3.2 L0 6.2 M5.4 1.4 L6.8 4.2",
  active:
    "M0 -9.6 C3.4 -5.4 6.4 -2 6.4 2.2 A6.4 6.4 0 0 1 -6.4 2.2 C-6.4 -2 -3.4 -5.4 0 -9.6 Z M0 -1.6 C1.8 0.4 2.2 1.8 1.4 3.6 C3.2 2.6 3.2 0.4 1.4 -1.4",
  idle: "M-6.6 -8.4 L6.6 -8.4 L0.6 0 L6.6 8.4 L-6.6 8.4 L-0.6 0 Z M-4.2 5.6 L4.2 5.6",
  proposed: "M-6 -9 L-6 9 M-6 -8 L7.4 -4.6 L-6 -1.2",
  concluded: "M0 -9 A9 9 0 1 0 0 9 A9 9 0 1 0 0 -9 M-4.6 0.2 L-1.4 3.6 L5 -3.2",
  unknown: "M-4.8 -4.8 C-4.8 -9 5 -9.4 5 -4.4 C5 -1.4 0 -1.2 0 2.6 M0 6 L0 6.6",
  total: "M0 -9.4 L8.1 -4.7 L8.1 4.7 L0 9.4 L-8.1 4.7 L-8.1 -4.7 Z M0 -3.4 L3 -1.7 L3 1.7 L0 3.4 L-3 1.7 L-3 -1.7 Z",
} as const;

const STATUS_CELLS: readonly CellDef[] = [
  { key: "silent", label: "live_status_silent", sigil: SIGIL.silent, angle: 270 },
  { key: "active", label: "live_status_active", sigil: SIGIL.active, angle: 330 },
  { key: "idle", label: "live_status_idle", sigil: SIGIL.idle, angle: 30 },
  { key: "proposed", label: "live_status_proposed", sigil: SIGIL.proposed, angle: 90 },
  { key: "concluded", label: "live_status_concluded", sigil: SIGIL.concluded, angle: 150 },
  { key: "unknown", label: "live_status_unknown", sigil: SIGIL.unknown, angle: 210 },
];

const MODE_CELLS: readonly CellDef[] = [
  { key: "probing", label: "live_mode_probing", sigil: SIGIL.probing, angle: 270 },
  { key: "challenging", label: "live_mode_challenging", sigil: SIGIL.challenging, angle: 330 },
  { key: "confirming", label: "live_mode_confirming", sigil: SIGIL.confirming, angle: 30 },
  { key: "thinking", label: "live_mode_thinking", sigil: SIGIL.thinking, angle: 90 },
  { key: "summarizing", label: "live_mode_summarizing", sigil: SIGIL.summarizing, angle: 150 },
  { key: "lookup", label: "live_mode_lookup", sigil: SIGIL.lookup, angle: 210 },
];

const CELL_LABEL: Record<string, MessageKey> = {
  silent: "live_status_silent",
  active: "live_status_active",
  idle: "live_status_idle",
  proposed: "live_status_proposed",
  concluded: "live_status_concluded",
  unknown: "live_status_unknown",
  probing: "live_mode_probing",
  challenging: "live_mode_challenging",
  confirming: "live_mode_confirming",
  thinking: "live_mode_thinking",
  summarizing: "live_mode_summarizing",
  lookup: "live_mode_lookup",
  undeclared: "live_wall_undeclared",
};

const STATUS_BUCKET: Record<StudentLive["status"], string> = {
  not_started: "silent",
  active: "active",
  idle: "idle",
  concluded: "concluded",
  unknown: "unknown",
};

const TONES: readonly ToneKey[] = ["engaged", "neutral", "confused", "dismissive", "none"];

const PLATE_KEYS = [...STATUS_CELLS, ...MODE_CELLS].map((cell) => cell.key).concat("total");

const DEG = Math.PI / 180;
const HEX = 72;
const RING = Math.sqrt(3) * HEX;
const COL_STEP = HEX * 1.5;
const HEX_POINTS = Array.from({ length: 6 }, (_, index) => {
  const angle = index * 60 * DEG;
  return `${(Math.cos(angle) * HEX).toFixed(2)},${(Math.sin(angle) * HEX).toFixed(2)}`;
}).join(" ");
const RIVETS = Array.from({ length: 6 }, (_, index) => {
  const angle = index * 60 * DEG;
  const radius = HEX * 0.93;
  return [Math.cos(angle) * radius, Math.sin(angle) * radius] as const;
});

const SIGIL_Y = -48.5;
const LABEL_SINGLE_Y = -23.6;
const LABEL_FIRST_Y = -28.6;
const LABEL_SECOND_Y = -18.6;
const COUNT_Y = 9;
const TOTAL_LABEL_Y = -43;
const TOTAL_CAPTION_Y = -32;
const TOTAL_COUNT_Y = -3;
const ORNAMENT_Y = 32;
const RING_RADIUS: Record<number, number> = { 2: 12, 3: 15, 4: 17, 5: 17, 6: 18 };

const HERO_SPOTS = new Set(["0:0", "0:1", "0:-1", "1:0", "1:-1", "-1:0", "-1:-1"]);

const TILES = (() => {
  const tiles: { x: number; y: number; lit: boolean }[] = [];
  for (let k = -3; k <= 3; k++) {
    const odd = Math.abs(k) % 2 === 1;
    for (let m = -3; m <= 3; m++) {
      const x = k * COL_STEP;
      const y = RING * (odd ? m + 0.5 : m);
      if (Math.abs(x) > 380 || Math.abs(y) > 302) continue;
      if (HERO_SPOTS.has(`${k}:${m}`)) continue;
      tiles.push({ x, y, lit: Math.abs(k * 7 + m * 5 + k * m * 3) % 4 === 0 });
    }
  }
  return tiles;
})();

const MOTES = Array.from({ length: 16 }, (_, index) => ({
  x: -300 + ((index * 149) % 600),
  y: -200 + ((index * 97) % 400),
  r: 0.9 + (index % 4) * 0.45,
  delay: (index * 7) % 13,
  duration: 11 + (index % 5) * 2.4,
}));

function bucketOf(student: StudentLive, pass: "status" | "mode"): string {
  if (pass === "mode") return student.mode ?? "undeclared";
  if (student.conclusionProposed && student.status !== "concluded") return "proposed";
  return STATUS_BUCKET[student.status];
}

function labelLines(text: string): readonly string[] {
  const words = text.split(" ");
  if (words.length < 2) return [text];
  let cut = 1;
  let best = Number.POSITIVE_INFINITY;
  for (let index = 1; index < words.length; index++) {
    const balance = Math.abs(words.slice(0, index).join(" ").length - words.slice(index).join(" ").length);
    if (balance < best) {
      best = balance;
      cut = index;
    }
  }
  return [words.slice(0, cut).join(" "), words.slice(cut).join(" ")];
}

function charWidth(char: string, fontSize: number): number {
  return (char.codePointAt(0) ?? 0) > 0x2e80 ? fontSize : fontSize * 0.64;
}

function fitText(text: string, fontSize: number, cap: number) {
  let width = text.length * fontSize * 0.1;
  for (const char of text) width += charWidth(char, fontSize);
  return width > cap ? { textLength: cap, lengthAdjust: "spacingAndGlyphs" as const } : {};
}

function orbLayout(
  count: number,
  radius: number,
  centreY: number,
): { slots: readonly (readonly [number, number])[]; dotR: number } {
  if (count <= 0) return { slots: [], dotR: 0 };
  if (count === 1) return { slots: [[0, centreY]], dotR: Math.min(12.5, radius * 0.68) };
  if (count <= 6) {
    const ring = Math.min(radius, RING_RADIUS[count] ?? 18);
    const chord = count === 2 ? ring * 2 : 2 * ring * Math.sin(Math.PI / count);
    const dotR = Math.min(10.5, chord * 0.42);
    const start = count % 2 === 0 ? 90 - 180 / count : 90;
    const slots = Array.from({ length: count }, (_, index) => {
      const angle = (start + (index * 360) / count) * DEG;
      return [Math.cos(angle) * ring, centreY + Math.sin(angle) * ring] as const;
    });
    return { slots, dotR };
  }
  let rings = 1;
  while (1 + 3 * rings * (rings + 1) < count) rings++;
  const spacing = Math.min(19, radius / rings);
  const slots: [number, number][] = [[0, centreY]];
  for (let ring = 1; ring <= rings; ring++) {
    const inRing = 6 * ring;
    for (let index = 0; index < inRing; index++) {
      const angle = (index / inRing) * Math.PI * 2 + (ring % 2) * (Math.PI / inRing);
      slots.push([Math.cos(angle) * spacing * ring, centreY + Math.sin(angle) * spacing * ring]);
    }
  }
  return { slots: slots.slice(0, count), dotR: Math.max(2.1, Math.min(9.5, spacing * 0.42)) };
}

function cellCentre(angle: number): { x: number; y: number } {
  const radians = angle * DEG;
  return { x: Math.cos(radians) * RING, y: Math.sin(radians) * RING };
}

function Plate({
  cellKey,
  svgId,
  total = false,
}: {
  cellKey: string;
  svgId: (name: string) => string;
  total?: boolean;
}) {
  return (
    <>
      <polygon points={HEX_POINTS} fill={`url(#${svgId(`plate-${cellKey}`)})`} />
      <polygon points={HEX_POINTS} fill={`url(#${svgId("shade")})`} />
      <polygon points={HEX_POINTS} fill={`url(#${svgId("sheen")})`} />
      {total && <circle r={58} fill={`url(#${svgId("core")})`} className="wall-core-glow" />}
      <polygon
        points={HEX_POINTS}
        className="wall-rim"
        stroke={`url(#${svgId("brass")})`}
        strokeWidth={total ? 6 : 5.4}
      />
      <polygon points={HEX_POINTS} transform="scale(0.86)" className="wall-rim-inner" />
      {RIVETS.map(([rx, ry]) => (
        <g key={`${rx.toFixed(1)}:${ry.toFixed(1)}`}>
          <circle cx={rx} cy={ry} r={total ? 2.9 : 2.6} className="wall-rivet" />
          <circle cx={rx - 0.8} cy={ry - 0.9} r={0.9} className="wall-rivet-glint" />
        </g>
      ))}
    </>
  );
}

function CellDial({
  heading,
  cells,
  byCell,
  svgId,
  t,
  dial,
}: {
  heading: MessageKey;
  cells: readonly CellDef[];
  byCell: Map<string, number>;
  svgId: (name: string) => string;
  t: (key: MessageKey) => string;
  dial: "status" | "mode";
}) {
  return (
    <g data-wall-dial={dial}>
      <g transform="translate(0 40)">
        <polygon points="332,0 166,-164 -166,-164 -332,0 -166,164 166,164" className="wall-bezel" />
        <polygon points="332,0 166,-164 -166,-164 -332,0 -166,164 166,164" className="wall-bezel-inner" />
      </g>
      <text y={-236} className="wall-dial-title">
        {`— ${t(heading)} —`}
      </text>
      {cells.map((cell) => {
        const count = byCell.get(cell.key) ?? 0;
        const centre = cellCentre(cell.angle);
        const lines = labelLines(t(cell.label));
        return (
          <g
            key={cell.key}
            data-wall-cell={cell.key}
            transform={`translate(${centre.x.toFixed(2)} ${centre.y.toFixed(2)})`}
          >
            <Plate cellKey={cell.key} svgId={svgId} />
            <path d={cell.sigil} className="wall-ghost" transform="translate(0 -4) scale(2.1)" />
            <path d={cell.sigil} className="wall-sigil-halo" transform={`translate(0 ${SIGIL_Y})`} />
            <path d={cell.sigil} className="wall-sigil" transform={`translate(0 ${SIGIL_Y})`} />
            {lines.map((line, lineIndex) => (
              <text
                key={line}
                y={lines.length === 1 ? LABEL_SINGLE_Y : lineIndex === 0 ? LABEL_FIRST_Y : LABEL_SECOND_Y}
                className="wall-label"
                {...fitText(line, 12, lines.length === 1 ? 92 : 84)}
              >
                {line}
              </text>
            ))}
            <text key={`count-${count}`} y={COUNT_Y} className="wall-count">
              {count}
            </text>
            <polygon key={`flash-${count}`} points={HEX_POINTS} className="wall-cell-flash" />
          </g>
        );
      })}
    </g>
  );
}

const cssVars = (style: React.CSSProperties & Record<string, string | number>): React.CSSProperties => style;

export function LiveHiveWall({ snapshot }: { snapshot: ActivityLive }) {
  const t = useT();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const titleId = `${uid}-wall-title`;
  const svgId = (name: string) => `${name}-${uid}`;

  const students = snapshot.students.toSorted((a, b) => a.id.localeCompare(b.id));
  const countBy = (pass: "status" | "mode") => {
    const map = new Map<string, number>();
    for (const cell of pass === "mode" ? MODE_CELLS : STATUS_CELLS) map.set(cell.key, 0);
    map.set("undeclared", 0);
    for (const student of students) {
      const key = bucketOf(student, pass);
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  };
  const statusCounts = countBy("status");
  const modeCounts = countBy("mode");
  const undeclared = modeCounts.get("undeclared") ?? 0;
  const total = students.length;
  const caption = `${t("live_wall_undeclared")} ${undeclared}`;

  const slotOf = new Map<string, { x: number; y: number; dotR: number }>();
  for (const pass of ["status", "mode"] as const) {
    const cells = pass === "mode" ? MODE_CELLS : STATUS_CELLS;
    for (const cell of cells) {
      const members = students.filter((student) => bucketOf(student, pass) === cell.key);
      const { x: cx, y: cy } = cellCentre(cell.angle);
      const { slots, dotR } = orbLayout(members.length, 19, 35);
      members.forEach((student, slot) => {
        const [dx, dy] = slots[slot] ?? [0, 0];
        slotOf.set(`${pass}:${student.id}`, { x: cx + dx, y: cy + dy, dotR });
      });
    }
    const huddled = students.filter((student) => bucketOf(student, pass) === "undeclared");
    const queen = orbLayout(huddled.length, 14.5, 36);
    huddled.forEach((student, slot) => {
      const [dx, dy] = queen.slots[slot] ?? [0, 0];
      slotOf.set(`${pass}:${student.id}`, { x: dx, y: dy, dotR: queen.dotR });
    });
  }

  return (
    <Card className="wall-card min-w-0 overflow-hidden border-wall-brass-dim bg-wall-void shadow-lg">
      <section aria-labelledby={titleId} className="min-w-0">
        <header className="wall-head flex flex-wrap items-center justify-between gap-x-5 gap-y-3 px-5 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="wall-title font-serif text-[17px]">
              {t("live_wall_title")}
            </h2>
            <p className="mt-1 max-w-xl text-xs leading-relaxed text-wall-mute">{t("live_wall_hint")}</p>
          </div>
        </header>
        <div className="relative aspect-[16/10] w-full">
          <svg
            data-wall-stage
            data-wall-view="dual"
            viewBox="-364 -250 728 500"
            aria-hidden="true"
            className="block h-full w-full"
          >
            <defs>
              <linearGradient id={svgId("tile")} x1="0" y1="0" x2="0.8" y2="1">
                <stop offset="0%" style={{ stopColor: "var(--color-wall-tile)" }} />
                <stop offset="100%" style={{ stopColor: "var(--color-wall-tile-deep)" }} />
              </linearGradient>
              <linearGradient id={svgId("tile-lit")} x1="0" y1="0" x2="0.8" y2="1">
                <stop offset="0%" style={{ stopColor: "var(--color-wall-tile-lit)" }} />
                <stop offset="55%" style={{ stopColor: "var(--color-wall-tile)" }} />
                <stop offset="100%" style={{ stopColor: "var(--color-wall-tile-deep)" }} />
              </linearGradient>
              <linearGradient id={svgId("brass")} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" style={{ stopColor: "var(--color-wall-brass-glint)" }} />
                <stop offset="22%" style={{ stopColor: "var(--color-wall-brass-hi)" }} />
                <stop offset="46%" style={{ stopColor: "var(--color-wall-brass)" }} />
                <stop offset="62%" style={{ stopColor: "var(--color-wall-brass-dim)" }} />
                <stop offset="82%" style={{ stopColor: "var(--color-wall-brass)" }} />
                <stop offset="100%" style={{ stopColor: "var(--color-wall-brass-hi)" }} />
              </linearGradient>
              <linearGradient id={svgId("sheen")} x1="0" y1="0" x2="0.55" y2="1">
                <stop offset="0%" stopColor="#fff" stopOpacity="0.16" />
                <stop offset="38%" stopColor="#fff" stopOpacity="0.04" />
                <stop offset="100%" stopColor="#fff" stopOpacity="0" />
              </linearGradient>
              <radialGradient id={svgId("shade")} cx="50%" cy="32%" r="78%">
                <stop offset="0%" stopColor="#000" stopOpacity="0" />
                <stop offset="50%" stopColor="#000" stopOpacity="0.1" />
                <stop offset="100%" stopColor="#000" stopOpacity="0.52" />
              </radialGradient>
              {PLATE_KEYS.map((key) => {
                const tint = `var(--color-wall-tint-${key})`;
                return (
                  <linearGradient key={key} id={svgId(`plate-${key}`)} x1="0.12" y1="0" x2="0.4" y2="1">
                    <stop
                      offset="0%"
                      style={{ stopColor: `color-mix(in srgb, ${tint} 58%, var(--color-wall-glint))` }}
                    />
                    <stop offset="46%" style={{ stopColor: tint }} />
                    <stop
                      offset="100%"
                      style={{ stopColor: `color-mix(in srgb, ${tint} 52%, var(--color-wall-void))` }}
                    />
                  </linearGradient>
                );
              })}
              <radialGradient id={svgId("core")} cx="50%" cy="50%" r="50%">
                <stop offset="0%" style={{ stopColor: "var(--color-wall-glow)" }} stopOpacity="0.36" />
                <stop offset="58%" style={{ stopColor: "var(--color-wall-glow)" }} stopOpacity="0.1" />
                <stop offset="100%" style={{ stopColor: "var(--color-wall-glow)" }} stopOpacity="0" />
              </radialGradient>
              <radialGradient id={svgId("ambient")} gradientUnits="userSpaceOnUse" cx="0" cy="0" r="320">
                <stop offset="0%" style={{ stopColor: "var(--color-wall-glow)" }} stopOpacity="0.2" />
                <stop offset="55%" style={{ stopColor: "var(--color-wall-glow)" }} stopOpacity="0.06" />
                <stop offset="100%" style={{ stopColor: "var(--color-wall-glow)" }} stopOpacity="0" />
              </radialGradient>
              <radialGradient id={svgId("vignette")} gradientUnits="userSpaceOnUse" cx="0" cy="0" r="460">
                <stop offset="0%" stopColor="#000" stopOpacity="0" />
                <stop offset="46%" stopColor="#000" stopOpacity="0.04" />
                <stop offset="100%" stopColor="#000" stopOpacity="0.72" />
              </radialGradient>
              <linearGradient id={svgId("beam")} x1="0" y1="0" x2="0.3" y2="1">
                <stop offset="0%" style={{ stopColor: "var(--color-wall-glow)" }} stopOpacity="0.14" />
                <stop offset="100%" style={{ stopColor: "var(--color-wall-glow)" }} stopOpacity="0" />
              </linearGradient>
              {TONES.map((tone) => (
                <radialGradient key={tone} id={svgId(`orb-${tone}`)} cx="36%" cy="30%" r="74%">
                  <stop offset="0%" style={{ stopColor: `var(--color-wall-orb-${tone}-hi)` }} />
                  <stop offset="42%" style={{ stopColor: `var(--color-wall-orb-${tone})` }} />
                  <stop offset="100%" style={{ stopColor: `var(--color-wall-orb-${tone}-low)` }} />
                </radialGradient>
              ))}
              {TONES.map((tone) => (
                <radialGradient key={tone} id={svgId(`halo-${tone}`)} cx="50%" cy="50%" r="50%">
                  <stop offset="0%" style={{ stopColor: `var(--color-wall-orb-${tone})` }} stopOpacity="0.55" />
                  <stop offset="45%" style={{ stopColor: `var(--color-wall-orb-${tone})` }} stopOpacity="0.2" />
                  <stop offset="100%" style={{ stopColor: `var(--color-wall-orb-${tone})` }} stopOpacity="0" />
                </radialGradient>
              ))}
            </defs>
            <g>
              {TILES.map((tile) => (
                <g key={`${tile.x}:${tile.y}`} transform={`translate(${tile.x.toFixed(2)} ${tile.y.toFixed(2)})`}>
                  <polygon points={HEX_POINTS} className="wall-tile-groove" />
                  <polygon
                    points={HEX_POINTS}
                    transform="scale(0.955)"
                    className="wall-tile-face"
                    fill={`url(#${svgId(tile.lit ? "tile-lit" : "tile")})`}
                  />
                  <polygon points={HEX_POINTS} transform="scale(0.82)" className="wall-tile-ridge" />
                </g>
              ))}
            </g>
            <rect x="-360" y="-240" width="720" height="480" fill={`url(#${svgId("ambient")})`} />
            <rect x="-360" y="-240" width="720" height="480" fill={`url(#${svgId("vignette")})`} />
            <polygon points="-352,-244 -168,-244 -104,244 -352,244" fill={`url(#${svgId("beam")})`} />
            <g>
              {MOTES.map((mote) => (
                <circle
                  key={`${mote.x}:${mote.y}`}
                  cx={mote.x}
                  cy={mote.y}
                  r={mote.r}
                  className="wall-mote"
                  style={{
                    animationDelay: `-${mote.delay}s`,
                    animationDuration: `${mote.duration}s`,
                  }}
                />
              ))}
            </g>
            <CellDial
              heading="live_wall_status_heading"
              cells={STATUS_CELLS}
              byCell={statusCounts}
              svgId={svgId}
              t={t}
              dial="status"
            />
            <CellDial
              heading="live_wall_mode_heading"
              cells={MODE_CELLS}
              byCell={modeCounts}
              svgId={svgId}
              t={t}
              dial="mode"
            />
            <g data-wall-cell="total">
              <Plate cellKey="total" svgId={svgId} total />
              <path d={SIGIL.total} className="wall-ghost" transform="translate(0 -4) scale(2)" />
              <text
                y={TOTAL_LABEL_Y}
                className="wall-label wall-total-label"
                {...fitText(t("live_stat_total"), 11, 70)}
              >
                {t("live_stat_total")}
              </text>
              <text
                key={`undeclared-${undeclared}`}
                y={TOTAL_CAPTION_Y}
                className="wall-caption"
                {...fitText(caption, 9.6, 80)}
              >
                {caption}
              </text>
              <text key={`total-${total}`} y={TOTAL_COUNT_Y} className="wall-total-count">
                {total}
              </text>
              {undeclared === 0 && (
                <g className="wall-ornament" transform={`translate(0 ${ORNAMENT_Y})`}>
                  <path d="M0 -10 L14 0 L0 10 L-14 0 Z" />
                  <path d="M-27 0 L-19 0 M19 0 L27 0" />
                  <circle cx="0" cy="0" r="2.1" />
                </g>
              )}
              <polygon key={`flash-${total}`} points={HEX_POINTS} className="wall-cell-flash" />
            </g>
            <g>
              {students.map((student, index) => {
                const statusSlot = slotOf.get(`status:${student.id}`);
                const modeSlot = slotOf.get(`mode:${student.id}`);
                if (!statusSlot || !modeSlot) return null;
                const tone = student.tone ?? "none";
                const flagged = Boolean(student.flags?.length);
                const statusBucket = bucketOf(student, "status");
                return (
                  <g
                    key={student.id}
                    data-wall-bee={student.id}
                    data-cell={statusBucket}
                    data-mode={student.mode ?? "undeclared"}
                    data-status={student.status}
                    data-tone={tone}
                    data-flagged={flagged ? "true" : undefined}
                    className="wall-orb"
                    style={cssVars({
                      "--slot-status": `translate(${statusSlot.x.toFixed(2)}px, ${statusSlot.y.toFixed(2)}px)`,
                      "--slot-mode": `translate(${modeSlot.x.toFixed(2)}px, ${modeSlot.y.toFixed(2)}px)`,
                      transform: "var(--slot-status)",
                      transitionDelay: `${(index % 12) * 40}ms`,
                    })}
                  >
                    <title>{`${student.name}・${t(CELL_LABEL[statusBucket] ?? "live_wall_undeclared")}`}</title>
                    <circle cy={statusSlot.dotR * 0.22} r={statusSlot.dotR * 1.02} className="wall-orb-shadow" />
                    <circle
                      r={statusSlot.dotR * 2.3}
                      fill={`url(#${svgId(`halo-${tone}`)})`}
                      className="wall-orb-halo"
                    />
                    {flagged && <circle r={statusSlot.dotR + 3.2} className="wall-orb-flag" />}
                    <circle r={statusSlot.dotR} fill={`url(#${svgId(`orb-${tone}`)})`} className="wall-orb-body" />
                    <circle
                      cx={-statusSlot.dotR * 0.32}
                      cy={-statusSlot.dotR * 0.36}
                      r={statusSlot.dotR * 0.32}
                      className="wall-orb-glint"
                    />
                    <circle
                      cx={statusSlot.dotR * 0.36}
                      cy={statusSlot.dotR * 0.4}
                      r={statusSlot.dotR * 0.15}
                      className="wall-orb-glint wall-orb-glint-dim"
                    />
                  </g>
                );
              })}
            </g>
          </svg>
        </div>
        <ul className="sr-only">
          <li aria-label={`${t("live_stat_total")} ${total}`}>
            {t("live_stat_total")} {total}
          </li>
          <li aria-label={`${t("live_wall_status_heading")}`}>
            {STATUS_CELLS.map((cell) => `${t(cell.label)} ${statusCounts.get(cell.key) ?? 0}`).join("、")}
          </li>
          <li aria-label={`${t("live_wall_mode_heading")}`}>
            {MODE_CELLS.map((cell) => `${t(cell.label)} ${modeCounts.get(cell.key) ?? 0}`).join("、")}
          </li>
          <li aria-label={`${t("live_wall_undeclared")} ${undeclared}`}>
            {t("live_wall_undeclared")} {undeclared}
          </li>
        </ul>
      </section>
    </Card>
  );
}
