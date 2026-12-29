import { clsx } from "clsx";
import type { CSSProperties } from "react";
import { twMerge } from "tailwind-merge";

export const DOT_MATRIX_PATTERN_LIST = ["sparkle", "spiral"] as const;

export type DotMatrixPattern = (typeof DOT_MATRIX_PATTERN_LIST)[number];

export type DotMatrixSize = "xs" | "sm" | "md" | "lg";

interface PatternSpec {
  readonly durationMs: number;
  readonly delays: readonly [number, number, number, number, number, number, number, number, number];
}

export const DOT_MATRIX_PATTERNS: Record<DotMatrixPattern, PatternSpec> = {
  sparkle: {
    durationMs: 1300,
    delays: [0, 420, 180, 600, 90, 510, 300, 720, 240],
  },
  spiral: {
    durationMs: 1100,
    delays: [0, 100, 200, 700, 800, 300, 600, 500, 400],
  },
};

const SIZE_CLASSES: Record<DotMatrixSize, { grid: string; cell: string }> = {
  xs: { grid: "size-3.5 gap-0.5", cell: "rounded-[1px]" },
  sm: { grid: "size-4 gap-0.5", cell: "rounded-[1.5px]" },
  md: { grid: "size-5 gap-0.5", cell: "rounded-[2px]" },
  lg: { grid: "size-7 gap-0.75", cell: "rounded-[2.5px]" },
};

const CELL_KEYS = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const;

export function DotMatrixLoader({
  pattern = "sparkle",
  size = "sm",
  label,
  className,
  cellClassName,
}: {
  pattern?: DotMatrixPattern;
  size?: DotMatrixSize;
  label?: string;
  className?: string;
  cellClassName?: string;
}) {
  const spec = DOT_MATRIX_PATTERNS[pattern];
  const dims = SIZE_CLASSES[size];

  return (
    <span
      role={label ? "status" : undefined}
      aria-busy={label ? "true" : undefined}
      aria-hidden={label ? undefined : true}
      data-dot-matrix={pattern}
      className={twMerge(clsx("inline-grid shrink-0 grid-cols-3 grid-rows-3 align-middle", dims.grid, className))}
    >
      {CELL_KEYS.map((index) => {
        const style: CSSProperties = {
          animationDuration: `${spec.durationMs}ms`,
          animationDelay: `${spec.delays[index]}ms`,
        };
        return (
          <i
            key={index}
            aria-hidden
            style={style}
            className={twMerge(clsx("dot-matrix-cell block bg-current", dims.cell, cellClassName))}
          />
        );
      })}
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
}
