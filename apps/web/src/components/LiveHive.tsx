import { useId } from "react";
import type { ActivityLive, StudentLive } from "@socrates/contract";
import { Card } from "@/components/ui";
import { type MessageKey, useT } from "@/i18n";

const CELLS = [
  { key: "silent", label: "live_status_silent" },
  { key: "active", label: "live_status_active" },
  { key: "idle", label: "live_status_idle" },
  { key: "proposed", label: "live_status_proposed" },
  { key: "concluded", label: "live_status_concluded" },
  { key: "unknown", label: "live_status_unknown" },
] as const satisfies ReadonlyArray<{ key: string; label: MessageKey }>;

type CellKey = (typeof CELLS)[number]["key"];

const STATUS_CELL: Record<StudentLive["status"], CellKey> = {
  not_started: "silent",
  active: "active",
  idle: "idle",
  concluded: "concluded",
  unknown: "unknown",
};

const DEG = Math.PI / 180;
const HEX = 80;
const CELL_DISTANCE = Math.sqrt(3) * HEX;
const CELL_ANGLE: Record<CellKey, number> = {
  silent: 270,
  active: 330,
  idle: 30,
  proposed: 90,
  concluded: 150,
  unknown: 210,
};
const CELL_POINTS = Array.from({ length: 6 }, (_, i) => {
  const angle = i * 60 * DEG;
  return `${(Math.cos(angle) * HEX).toFixed(2)},${(Math.sin(angle) * HEX).toFixed(2)}`;
}).join(" ");
const DOT_REGION = { x: 0, y: 32, radius: 30 };

const CELL_SKIN: Record<CellKey, string> = {
  silent: "fill-paper-deep stroke-line-strong",
  active: "fill-moss-wash stroke-moss",
  idle: "fill-comic-ochre/10 stroke-comic-ochre",
  proposed: "fill-flag-wash stroke-ember",
  concluded: "fill-paper-shade stroke-ink-faint",
  unknown: "fill-none stroke-line-strong [stroke-dasharray:3_5]",
};

const TONE_DOT: Record<string, string> = {
  engaged: "fill-moss",
  neutral: "fill-ink-soft",
  confused: "fill-stance-2",
  dismissive: "fill-flag",
  none: "fill-ink",
};

const LABEL_OF = new Map(CELLS.map((cell) => [cell.key, cell.label] as const));

function cellKeyOf(student: StudentLive): CellKey {
  if (student.conclusionProposed && student.status !== "concluded") return "proposed";
  return STATUS_CELL[student.status];
}

function cellLayout(count: number): { slots: readonly (readonly [number, number])[]; spacing: number } {
  if (count <= 0) return { slots: [], spacing: 0 };
  let rings = 0;
  while (1 + 3 * rings * (rings + 1) < count) rings++;
  const spacing = Math.min(21, DOT_REGION.radius / Math.max(1, rings));
  const slots: [number, number][] = [[DOT_REGION.x, DOT_REGION.y]];
  for (let ring = 1; ring <= rings; ring++) {
    const inRing = 6 * ring;
    for (let j = 0; j < inRing; j++) {
      const angle = (j / inRing) * Math.PI * 2 + (ring % 2) * (Math.PI / inRing);
      slots.push([DOT_REGION.x + Math.cos(angle) * spacing * ring, DOT_REGION.y + Math.sin(angle) * spacing * ring]);
    }
  }
  return { slots: slots.slice(0, count), spacing };
}

export function LiveHive({ snapshot }: { snapshot: ActivityLive }) {
  const t = useT();
  const titleId = useId();
  const students = snapshot.students.toSorted((a, b) => a.id.localeCompare(b.id));
  const byCell = new Map<CellKey, StudentLive[]>(
    CELLS.map((cell) => [cell.key, students.filter((student) => cellKeyOf(student) === cell.key)] as const),
  );
  const slotOf = new Map<string, { x: number; y: number; dotR: number; cell: CellKey }>();
  for (const [key, members] of byCell) {
    const { slots, spacing } = cellLayout(members.length);
    const angle = CELL_ANGLE[key] * DEG;
    const cx = Math.cos(angle) * CELL_DISTANCE;
    const cy = Math.sin(angle) * CELL_DISTANCE;
    members.forEach((student, index) => {
      const [dx, dy] = slots[index] ?? [0, 0];
      const dotR = Math.min(6, spacing * (student.flags?.length ? 0.29 : 0.42));
      slotOf.set(student.id, { x: cx + dx, y: cy + dy, dotR, cell: key });
    });
  }

  return (
    <Card className="min-w-0 overflow-hidden">
      <section aria-labelledby={titleId} className="p-4 sm:p-5">
        <h2 id={titleId} className="font-serif text-lg text-ink">
          {t("live_hive_title")}
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-ink-soft">{t("live_hive_hint")}</p>
        <svg
          data-hive-stage
          viewBox="-210 -210 420 420"
          aria-hidden="true"
          className="mx-auto mt-3 block w-full max-w-[26rem]"
        >
          {CELLS.map((cell) => {
            const count = byCell.get(cell.key)?.length ?? 0;
            const angle = CELL_ANGLE[cell.key] * DEG;
            const transform = `translate(${(Math.cos(angle) * CELL_DISTANCE).toFixed(2)} ${(Math.sin(angle) * CELL_DISTANCE).toFixed(2)})`;
            return (
              <g key={cell.key} data-hive-cell={cell.key} transform={transform}>
                <polygon points={CELL_POINTS} className={CELL_SKIN[cell.key]} strokeWidth={1.6} />
                <polygon key={`pulse-${count}`} points={CELL_POINTS} className="hive-cell-pulse" />
                <text y={-37} className="hive-cell-label">
                  {t(cell.label)}
                </text>
                <text key={`count-${count}`} y={-6} className="hive-cell-count">
                  {count}
                </text>
              </g>
            );
          })}
          <g data-hive-cell="total">
            <polygon points={CELL_POINTS} className="fill-ember stroke-ember-deep" strokeWidth={1.6} />
            <polygon key={`pulse-${students.length}`} points={CELL_POINTS} className="hive-cell-pulse" />
            <text y={-22} className="hive-total-label">
              {t("live_stat_total")}
            </text>
            <text key={`total-${students.length}`} y={30} className="hive-total-count">
              {students.length}
            </text>
          </g>
          {students.map((student, index) => {
            const slot = slotOf.get(student.id);
            if (!slot) return null;
            const label = LABEL_OF.get(slot.cell);
            const flagged = Boolean(student.flags?.length);
            const scale = slot.dotR / 6;
            return (
              <g
                key={student.id}
                data-hive-bee={student.id}
                data-cell={slot.cell}
                data-tone={student.tone ?? "none"}
                data-flagged={flagged ? "true" : undefined}
                className="hive-bee"
                style={{
                  transform: `translate(${slot.x.toFixed(2)}px, ${slot.y.toFixed(2)}px)`,
                  transitionDelay: `${(index % 10) * 45}ms`,
                }}
              >
                <title>{`${student.name}・${label ? t(label) : ""}`}</title>
                {flagged && (
                  <circle
                    r={slot.dotR + 3 * scale}
                    className="fill-none stroke-flag"
                    strokeWidth={1.5 * scale}
                    strokeDasharray={`${2 * scale} ${2.5 * scale}`}
                  />
                )}
                <circle
                  r={slot.dotR}
                  className={`${TONE_DOT[student.tone ?? "none"]} stroke-card`}
                  strokeWidth={scale}
                />
              </g>
            );
          })}
        </svg>
        <ul className="sr-only">
          <li aria-label={`${t("live_stat_total")} ${students.length}`}>
            {t("live_stat_total")} {students.length}
          </li>
          {CELLS.map((cell) => {
            const count = byCell.get(cell.key)?.length ?? 0;
            return (
              <li key={cell.key} aria-label={`${t(cell.label)} ${count}`}>
                {t(cell.label)} {count}
              </li>
            );
          })}
        </ul>
      </section>
    </Card>
  );
}
