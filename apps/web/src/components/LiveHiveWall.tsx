import { useId } from "react";
import type { ActivityLive, SocraticMode, StudentLive } from "@socrates/contract";
import { Card } from "@/components/ui";
import { type MessageKey, useT } from "@/i18n";

const MODES = [
  { key: "probing", label: "live_mode_probing" },
  { key: "challenging", label: "live_mode_challenging" },
  { key: "confirming", label: "live_mode_confirming" },
  { key: "thinking", label: "live_mode_thinking" },
  { key: "summarizing", label: "live_mode_summarizing" },
  { key: "lookup", label: "live_mode_lookup" },
] as const satisfies ReadonlyArray<{ key: SocraticMode; label: MessageKey }>;

const DEG = Math.PI / 180;
const HEX = 80;
const WALL_DISTANCE = Math.sqrt(3) * HEX;
const WALL_ANGLE: Record<SocraticMode, number> = {
  probing: 270,
  challenging: 330,
  confirming: 30,
  thinking: 90,
  summarizing: 150,
  lookup: 210,
};
const WALL_POINTS = Array.from({ length: 6 }, (_, i) => {
  const angle = i * 60 * DEG;
  return `${(Math.cos(angle) * HEX).toFixed(2)},${(Math.sin(angle) * HEX).toFixed(2)}`;
}).join(" ");
const DOT_REGION = { x: 0, y: 34, radius: 28 };

const MODE_GLYPH: Record<SocraticMode, string> = {
  probing: "M-6 4 L0 -8 L6 4 M-4 4 Q0 8 4 4",
  challenging: "M-7 -6 L7 6 M7 -6 L-7 6 M0 -9 L0 9",
  confirming: "M-7 0 A7 7 0 1 0 7 0 A7 7 0 1 0 -7 0 M-2.5 0 L0 2.5 L3 -2",
  thinking: "M-6 5 Q0 -12 6 5 Q0 9 -6 5",
  summarizing: "M-7 6 L0 -7 L7 6 Z M-4 2 L4 2",
  lookup: "M-6 3 Q0 -10 6 3 Q0 7 -6 3 M0 -8 L0 -4",
};

const MODE_CELL: Record<SocraticMode, string> = {
  probing: "fill-[#123a35] stroke-[#2e6b5e]",
  challenging: "fill-[#3a1512] stroke-[#7a3128]",
  confirming: "fill-[#12283a] stroke-[#2e5a7a]",
  thinking: "fill-[#2a2210] stroke-[#7a6528]",
  summarizing: "fill-[#1c1233] stroke-[#4f3a7a]",
  lookup: "fill-[#101f14] stroke-[#2f5a3a]",
};

const TONE_GLOW: Record<string, string> = {
  engaged: "fill-[#59d6a2]",
  neutral: "fill-[#a8b8c2]",
  confused: "fill-[#e3c35b]",
  dismissive: "fill-[#e2685c]",
  none: "fill-[#7a8f9a]",
};

function wallLayout(count: number): { slots: readonly (readonly [number, number])[]; spacing: number } {
  if (count <= 0) return { slots: [], spacing: 0 };
  let rings = 0;
  while (1 + 3 * rings * (rings + 1) < count) rings++;
  const spacing = Math.min(20, DOT_REGION.radius / Math.max(1, rings));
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

function markerRadius(student: StudentLive, spacing: number) {
  const settled = student.status === "concluded";
  const fraction = student.flags?.length ? (settled ? 0.21 : 0.28) : settled ? 0.29 : 0.42;
  return Math.min(5.5, spacing * fraction);
}

export function LiveHiveWall({ snapshot }: { snapshot: ActivityLive }) {
  const t = useT();
  const titleId = useId();
  const glowId = useId();
  const students = snapshot.students.toSorted((a, b) => a.id.localeCompare(b.id));
  const declared = new Map<SocraticMode, StudentLive[]>(
    MODES.map((mode) => [mode.key, students.filter((student) => student.mode === mode.key)] as const),
  );
  const undeclared = students.filter((student) => student.mode === null);

  const slotOf = new Map<string, { x: number; y: number; dotR: number; mode: SocraticMode | null }>();
  for (const mode of MODES) {
    const members = declared.get(mode.key) ?? [];
    const { slots, spacing } = wallLayout(members.length);
    const angle = WALL_ANGLE[mode.key] * DEG;
    const cx = Math.cos(angle) * WALL_DISTANCE;
    const cy = Math.sin(angle) * WALL_DISTANCE;
    members.forEach((student, index) => {
      const [dx, dy] = slots[index] ?? [0, 0];
      slotOf.set(student.id, { x: cx + dx, y: cy + dy, dotR: markerRadius(student, spacing), mode: mode.key });
    });
  }
  {
    const { slots, spacing } = wallLayout(undeclared.length);
    undeclared.forEach((student, index) => {
      const [dx, dy] = slots[index] ?? [0, 0];
      slotOf.set(student.id, {
        x: 81 + dx,
        y: 252 + dy - DOT_REGION.y,
        dotR: markerRadius(student, spacing),
        mode: null,
      });
    });
  }

  return (
    <Card className="min-w-0 overflow-hidden border-[#2c3a2f] bg-[#0d1410]">
      <section aria-labelledby={titleId} className="p-4 sm:p-5">
        <h2 id={titleId} className="font-serif text-lg text-[#e6d7a8]">
          {t("live_wall_title")}
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-[#8fa08a]">{t("live_wall_hint")}</p>
        <svg
          data-wall-stage
          viewBox={undeclared.length ? "-215 -215 430 506" : "-215 -215 430 430"}
          aria-hidden="true"
          className="mx-auto mt-3 block w-full max-w-[28rem]"
        >
          <defs>
            <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#e8d27c" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#e8d27c" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="0" cy="0" r="200" fill={`url(#${glowId})`} />
          {MODES.map((mode) => {
            const count = declared.get(mode.key)?.length ?? 0;
            const angle = WALL_ANGLE[mode.key] * DEG;
            const transform = `translate(${(Math.cos(angle) * WALL_DISTANCE).toFixed(2)} ${(Math.sin(angle) * WALL_DISTANCE).toFixed(2)})`;
            return (
              <g key={mode.key} data-wall-cell={mode.key} transform={transform}>
                <polygon points={WALL_POINTS} className={`${MODE_CELL[mode.key]}`} strokeWidth={2.4} />
                <polygon points={WALL_POINTS} className="fill-none stroke-[#c9a55c]/40" strokeWidth={1} />
                <polygon key={`pulse-${count}`} points={WALL_POINTS} className="wall-cell-pulse" />
                <path
                  transform="translate(0 -55)"
                  d={MODE_GLYPH[mode.key]}
                  className="fill-none stroke-[#c9a55c]"
                  strokeWidth={1.8}
                />
                <text y={-31} className="wall-cell-label">
                  {t(mode.label)}
                </text>
                <text key={`count-${count}`} y={-4} className="wall-cell-count">
                  {count}
                </text>
              </g>
            );
          })}
          <g data-wall-cell="total">
            <polygon points={WALL_POINTS} className="fill-[#171e1a] stroke-[#c9a55c]" strokeWidth={2.6} />
            <polygon key={`pulse-${students.length}`} points={WALL_POINTS} className="wall-cell-pulse" />
            <text y={-18} className="wall-total-label">
              {t("live_stat_total")}
            </text>
            <text key={`total-${students.length}`} y={34} className="wall-total-count">
              {students.length}
            </text>
          </g>
          {undeclared.length > 0 && (
            <g data-wall-cell="undeclared" transform="translate(0 252)">
              <rect
                x={-147}
                y={-33}
                width={294}
                height={66}
                rx={12}
                className="fill-[#171e1a] stroke-[#8fa08a]"
                strokeDasharray="4 5"
              />
              <text x={-47} y={-6} className="wall-undeclared-label">
                {t("live_wall_undeclared")}
              </text>
              <text key={`undeclared-${undeclared.length}`} x={-47} y={18} className="wall-undeclared-count">
                {undeclared.length}
              </text>
            </g>
          )}
          {students.map((student, index) => {
            const slot = slotOf.get(student.id);
            if (!slot) return null;
            const flagged = Boolean(student.flags?.length);
            const settled = student.status === "concluded";
            const scale = slot.dotR / 5.5;
            return (
              <g
                key={student.id}
                data-wall-bee={student.id}
                data-mode={slot.mode ?? "undeclared"}
                data-status={student.status}
                data-tone={student.tone ?? "none"}
                data-flagged={flagged ? "true" : undefined}
                className="wall-bee"
                style={{
                  transform: `translate(${slot.x.toFixed(2)}px, ${slot.y.toFixed(2)}px)`,
                  transitionDelay: `${(index % 10) * 45}ms`,
                }}
              >
                <title>{`${student.name}・${slot.mode ? t(MODES.find((m) => m.key === slot.mode)?.label ?? "live_wall_undeclared") : t("live_wall_undeclared")}`}</title>
                {flagged && (
                  <circle
                    r={slot.dotR + (settled ? 5.5 : 3) * scale}
                    className="fill-none stroke-[#ff9a80]"
                    strokeWidth={1.5 * scale}
                    strokeDasharray={`${2 * scale} ${2.5 * scale}`}
                  />
                )}
                {settled && (
                  <circle
                    r={slot.dotR + 2.5 * scale}
                    className="fill-none stroke-[#f2e6c0]"
                    strokeWidth={1.4 * scale}
                  />
                )}
                <circle
                  r={slot.dotR}
                  strokeWidth={1.4 * scale}
                  className={`${TONE_GLOW[student.tone ?? "none"]} wall-bee-core`}
                />
              </g>
            );
          })}
        </svg>
        <ul className="sr-only">
          <li aria-label={`${t("live_stat_total")} ${students.length}`}>
            {t("live_stat_total")} {students.length}
          </li>
          <li aria-label={`${t("live_wall_undeclared")} ${undeclared.length}`}>
            {t("live_wall_undeclared")} {undeclared.length}
          </li>
          {MODES.map((mode) => {
            const count = declared.get(mode.key)?.length ?? 0;
            return (
              <li key={mode.key} aria-label={`${t(mode.label)} ${count}`}>
                {t(mode.label)} {count}
              </li>
            );
          })}
        </ul>
      </section>
    </Card>
  );
}
