import { useId } from "react";
import type React from "react";
import type { ActivityLive, StudentLive } from "@socrates/contract";
import { cn, HalftoneFade } from "@/components/ui";
import { type MessageKey, useT } from "@/i18n";

type Pass = "status" | "mode";
type FillKey = "paper" | "wash" | "wash-strong" | "wash-soft" | "alert" | "shade" | "hatch" | "dots";

interface CellDef {
  readonly key: string;
  readonly label: MessageKey;
  readonly sigil: string;
  readonly angle: number;
  readonly fill: FillKey;
  readonly centre?: boolean;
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
  { key: "silent", label: "live_status_silent", sigil: SIGIL.silent, angle: 270, fill: "paper" },
  { key: "active", label: "live_status_active", sigil: SIGIL.active, angle: 330, fill: "wash" },
  { key: "idle", label: "live_status_idle", sigil: SIGIL.idle, angle: 30, fill: "hatch" },
  { key: "proposed", label: "live_status_proposed", sigil: SIGIL.proposed, angle: 90, fill: "alert" },
  { key: "concluded", label: "live_status_concluded", sigil: SIGIL.concluded, angle: 150, fill: "shade" },
  { key: "unknown", label: "live_status_unknown", sigil: SIGIL.unknown, angle: 210, fill: "dots" },
];

const MODE_CELLS: readonly CellDef[] = [
  { key: "probing", label: "live_mode_probing", sigil: SIGIL.probing, angle: 270, fill: "wash-soft" },
  { key: "challenging", label: "live_mode_challenging", sigil: SIGIL.challenging, angle: 330, fill: "wash-soft" },
  { key: "confirming", label: "live_mode_confirming", sigil: SIGIL.confirming, angle: 30, fill: "wash-soft" },
  { key: "thinking", label: "live_mode_thinking", sigil: SIGIL.thinking, angle: 90, fill: "wash-soft" },
  { key: "summarizing", label: "live_mode_summarizing", sigil: SIGIL.summarizing, angle: 150, fill: "wash-soft" },
  { key: "lookup", label: "live_mode_lookup", sigil: SIGIL.lookup, angle: 210, fill: "wash-soft" },
];

const STATUS_HUB: CellDef = {
  key: "total",
  label: "live_stat_total",
  sigil: SIGIL.total,
  angle: 0,
  fill: "wash-strong",
  centre: true,
};
const MODE_HUB: CellDef = {
  key: "undeclared",
  label: "live_wall_undeclared",
  sigil: SIGIL.unknown,
  angle: 0,
  fill: "hatch",
  centre: true,
};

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
  total: "live_stat_total",
};

const STATUS_BUCKET: Record<StudentLive["status"], string> = {
  not_started: "silent",
  active: "active",
  idle: "idle",
  concluded: "concluded",
  unknown: "unknown",
};

const DEG = Math.PI / 180;
const HEX = 76;
const RING = Math.sqrt(3) * HEX;
const HEX_POINTS = Array.from({ length: 6 }, (_, index) => {
  const angle = index * 60 * DEG;
  return `${(Math.cos(angle) * HEX).toFixed(2)},${(Math.sin(angle) * HEX).toFixed(2)}`;
}).join(" ");

const SIGIL_Y = -47;
const SIGIL_SCALE = 1.1;
const LABEL_SINGLE_Y = -23;
const LABEL_FIRST_Y = -28;
const LABEL_SECOND_Y = -18;
const COUNT_Y = 10;
const ORB_Y = 38;
const ORB_SPREAD = 20;
const RING_RADIUS: Record<number, number> = { 2: 10, 3: 11, 4: 12, 5: 13, 6: 14 };
const VIEW = "-196 -202 392 404";

function bucketOf(student: StudentLive, pass: Pass): string {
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
  if (count === 1) return { slots: [[0, centreY]], dotR: Math.min(8.6, radius * 0.68) };
  if (count <= 6) {
    const ring = Math.min(radius, RING_RADIUS[count] ?? 14);
    const chord = count === 2 ? ring * 2 : 2 * ring * Math.sin(Math.PI / count);
    const dotR = Math.min(radius - ring, chord * 0.46);
    const start = count % 2 === 0 ? 90 - 180 / count : 90;
    const slots = Array.from({ length: count }, (_, index) => {
      const angle = (start + (index * 360) / count) * DEG;
      return [Math.cos(angle) * ring, centreY + Math.sin(angle) * ring] as const;
    });
    return { slots, dotR };
  }
  let rings = 1;
  while (1 + 3 * rings * (rings + 1) < count) rings++;
  const spacing = radius / (rings + 0.46);
  const slots: [number, number][] = [[0, centreY]];
  for (let ring = 1; ring <= rings; ring++) {
    const inRing = 6 * ring;
    for (let index = 0; index < inRing; index++) {
      const angle = (index / inRing) * Math.PI * 2 + (ring % 2) * (Math.PI / inRing);
      slots.push([Math.cos(angle) * spacing * ring, centreY + Math.sin(angle) * spacing * ring]);
    }
  }
  return { slots: slots.slice(0, count), dotR: spacing * 0.46 };
}

function cellCentre(angle: number): { x: number; y: number } {
  const radians = angle * DEG;
  return { x: Math.cos(radians) * RING, y: Math.sin(radians) * RING };
}

const PATTERN_FILLS: Partial<Record<FillKey, string>> = { hatch: "hatch", dots: "dots" };

function Cell({
  cell,
  count,
  svgId,
  t,
}: {
  cell: CellDef;
  count: number;
  svgId: (name: string) => string;
  t: (key: MessageKey) => string;
}) {
  const centre = cell.centre ? { x: 0, y: 0 } : cellCentre(cell.angle);
  const lines = labelLines(t(cell.label));
  const pattern = PATTERN_FILLS[cell.fill];
  return (
    <g
      data-wall-cell={cell.key}
      data-wall-fill={cell.fill}
      transform={`translate(${centre.x.toFixed(2)} ${centre.y.toFixed(2)})`}
    >
      <polygon
        points={HEX_POINTS}
        className="wall-hex"
        style={pattern ? cssVars({ "--wall-cell-fill": `url(#${svgId(pattern)})` }) : undefined}
      />
      <polygon points={HEX_POINTS} transform="scale(0.9)" className="wall-hex-inner" />
      <path d={cell.sigil} className="wall-sigil" transform={`translate(0 ${SIGIL_Y}) scale(${SIGIL_SCALE})`} />
      {lines.map((line, lineIndex) => (
        <text
          key={line}
          y={lines.length === 1 ? LABEL_SINGLE_Y : lineIndex === 0 ? LABEL_FIRST_Y : LABEL_SECOND_Y}
          className="wall-label"
          {...fitText(line, 12, lines.length === 1 ? 96 : 88)}
        >
          {line}
        </text>
      ))}
      <text key={`count-${count}`} y={COUNT_Y} className="wall-count">
        {count}
      </text>
    </g>
  );
}

function OrbLayer({
  pass,
  students,
  slotOf,
  t,
}: {
  pass: Pass;
  students: readonly StudentLive[];
  slotOf: Map<string, { x: number; y: number; dotR: number }>;
  t: (key: MessageKey) => string;
}) {
  return (
    <g>
      {students.map((student, index) => {
        const slot = slotOf.get(`${pass}:${student.id}`);
        if (!slot) return null;
        const cellKey = bucketOf(student, pass);
        const tone = student.tone ?? "none";
        const flagged = Boolean(student.flags?.length);
        const concluded = student.status === "concluded";
        const ringWidth = slot.dotR * 0.12;
        const bodyRadius = slot.dotR * (flagged && concluded ? 0.47 : flagged || concluded ? 0.68 : 0.92);
        return (
          <g
            key={student.id}
            data-wall-bee={student.id}
            data-wall-pass={pass}
            data-cell={cellKey}
            data-mode={student.mode ?? "undeclared"}
            data-status={student.status}
            data-tone={tone}
            data-flagged={flagged ? "true" : undefined}
            className="wall-orb"
            style={cssVars({
              "--slot": `translate(${slot.x.toFixed(2)}px, ${slot.y.toFixed(2)}px)`,
              transform: "var(--slot)",
              transitionDelay: `${(index % 12) * 45}ms`,
            })}
          >
            <title>{`${student.name}・${t(CELL_LABEL[cellKey] ?? "live_wall_undeclared")}`}</title>
            {flagged && (
              <circle
                r={slot.dotR * 0.94}
                strokeWidth={ringWidth}
                strokeDasharray={slot.dotR * 0.32}
                className="wall-orb-flag"
              />
            )}
            {concluded && (
              <circle r={slot.dotR * (flagged ? 0.72 : 0.94)} strokeWidth={ringWidth} className="wall-orb-concluded" />
            )}
            <circle r={bodyRadius} strokeWidth={ringWidth} className="wall-orb-body" />
          </g>
        );
      })}
    </g>
  );
}

const cssVars = (style: React.CSSProperties & Record<string, string | number>): React.CSSProperties => style;

function Dial({
  dial,
  heading,
  hub,
  cells,
  counts,
  students,
  slotOf,
  svgId,
  t,
  plateClassName,
  className,
}: {
  dial: Pass;
  heading: MessageKey;
  hub: CellDef;
  cells: readonly CellDef[];
  counts: Map<string, number>;
  students: readonly StudentLive[];
  slotOf: Map<string, { x: number; y: number; dotR: number }>;
  svgId: (name: string) => string;
  t: (key: MessageKey) => string;
  plateClassName: string;
  className: string;
}) {
  const dialSvgId = (name: string) => svgId(`${dial}-${name}`);
  return (
    <div
      data-wall-dial={dial}
      className={cn("relative flex min-w-0 flex-col items-center px-4 pb-6 pt-5 sm:px-6", className)}
    >
      <div className="mb-3 flex w-full items-center justify-center gap-3">
        <span aria-hidden className="h-0 w-10 shrink-0 border-t-2 border-dotted border-comic-ink/30" />
        <h3 className={plateClassName}>{t(heading)}</h3>
        <span aria-hidden className="h-0 w-10 shrink-0 border-t-2 border-dotted border-comic-ink/30" />
      </div>
      <svg data-wall-stage viewBox={VIEW} aria-hidden="true" className="block h-auto w-full max-w-[460px]">
        <defs>
          <pattern id={dialSvgId("hatch")} width={7} height={7} patternUnits="userSpaceOnUse">
            <path d="M-1 1 L1 -1 M0 7 L7 0 M6 8 L8 6" stroke="var(--color-comic-ink)" strokeWidth={1} opacity={0.14} />
          </pattern>
          <pattern id={dialSvgId("dots")} width={9} height={9} patternUnits="userSpaceOnUse">
            <circle cx={4.5} cy={4.5} r={1.15} fill="var(--color-comic-ink)" opacity={0.16} />
          </pattern>
        </defs>
        {[...cells, hub].map((cell) => (
          <Cell key={cell.key} cell={cell} count={counts.get(cell.key) ?? 0} svgId={dialSvgId} t={t} />
        ))}
        <OrbLayer pass={dial} students={students} slotOf={slotOf} t={t} />
      </svg>
    </div>
  );
}

export function LiveHiveWall({ snapshot }: { snapshot: ActivityLive }) {
  const t = useT();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const titleId = `${uid}-wall-title`;
  const svgId = (name: string) => `${name}-${uid}`;

  const students = snapshot.students.toSorted((a, b) => a.id.localeCompare(b.id));
  const countBy = (pass: Pass) => {
    const map = new Map<string, number>();
    for (const cell of [...(pass === "mode" ? MODE_CELLS : STATUS_CELLS), pass === "mode" ? MODE_HUB : STATUS_HUB]) {
      map.set(cell.key, 0);
    }
    for (const student of students) {
      const key = bucketOf(student, pass);
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  };
  const statusCounts = countBy("status");
  const modeCounts = countBy("mode");
  const total = students.length;
  statusCounts.set("total", total);

  const slotOf = new Map<string, { x: number; y: number; dotR: number }>();
  for (const pass of ["status", "mode"] as const) {
    const cells = pass === "mode" ? [...MODE_CELLS, MODE_HUB] : [...STATUS_CELLS, STATUS_HUB];
    for (const cell of cells) {
      const members = students.filter((student) => bucketOf(student, pass) === cell.key);
      const centre = cell.centre ? { x: 0, y: 0 } : cellCentre(cell.angle);
      const { slots, dotR } = orbLayout(members.length, ORB_SPREAD, ORB_Y);
      members.forEach((student, slot) => {
        const [dx, dy] = slots[slot] ?? [0, 0];
        slotOf.set(`${pass}:${student.id}`, { x: centre.x + dx, y: centre.y + dy, dotR });
      });
    }
  }

  return (
    <section
      aria-labelledby={titleId}
      className="relative min-w-0 overflow-hidden border-[3px] border-comic-ink bg-comic-paper text-comic-ink shadow-[7px_7px_0_var(--color-comic-ochre)]"
    >
      <header className="relative flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-b-[3px] border-comic-ink px-5 py-4 md:px-7">
        <div aria-hidden className="pointer-events-none absolute inset-0 opacity-20">
          <HalftoneFade />
        </div>
        <div className="relative min-w-0">
          <h2 id={titleId} className="font-serif text-[19px] font-bold tracking-[0.04em] text-comic-ink">
            {t("live_wall_title")}
          </h2>
          <p className="mt-1.5 max-w-xl text-[12.5px] leading-relaxed text-comic-graphite">{t("live_wall_hint")}</p>
        </div>
        <div className="relative flex shrink-0 items-center gap-2.5 border-2 border-comic-ink bg-comic-paper px-3 py-1.5">
          <span aria-hidden className="size-2 shrink-0 border border-comic-ink bg-comic-ochre" />
          <span className="text-[11px] font-bold tracking-[0.22em] text-comic-graphite">{t("live_stat_total")}</span>
          <span className="font-serif text-[20px] font-bold leading-none text-comic-ink">{total}</span>
        </div>
      </header>
      <div className="grid md:grid-cols-2">
        <Dial
          dial="status"
          heading="live_wall_status_heading"
          hub={STATUS_HUB}
          cells={STATUS_CELLS}
          counts={statusCounts}
          students={students}
          slotOf={slotOf}
          svgId={svgId}
          t={t}
          plateClassName="border-2 border-comic-ink bg-comic-paper px-3 py-1 text-[12px] font-bold tracking-[0.18em] text-comic-ink -rotate-[0.8deg]"
          className="md:border-r-2 md:border-dashed md:border-comic-ink/25"
        />
        <Dial
          dial="mode"
          heading="live_wall_mode_heading"
          hub={MODE_HUB}
          cells={MODE_CELLS}
          counts={modeCounts}
          students={students}
          slotOf={slotOf}
          svgId={svgId}
          t={t}
          plateClassName="border-2 border-comic-ink bg-comic-ochre px-3 py-1 text-[12px] font-bold tracking-[0.18em] text-comic-ink rotate-[0.8deg]"
          className="max-md:border-t-2 max-md:border-dashed max-md:border-comic-ink/25"
        />
      </div>
      <ul className="sr-only">
        <li aria-label={`${t("live_stat_total")} ${total}`}>
          {t("live_stat_total")} {total}
        </li>
        <li aria-label={t("live_wall_status_heading")}>
          {STATUS_CELLS.map((cell) => `${t(cell.label)} ${statusCounts.get(cell.key) ?? 0}`).join("、")}
        </li>
        <li aria-label={t("live_wall_mode_heading")}>
          {MODE_CELLS.map((cell) => `${t(cell.label)} ${modeCounts.get(cell.key) ?? 0}`).join("、")}
        </li>
        <li aria-label={`${t("live_wall_undeclared")} ${modeCounts.get("undeclared") ?? 0}`}>
          {t("live_wall_undeclared")} {modeCounts.get("undeclared") ?? 0}
        </li>
      </ul>
    </section>
  );
}
