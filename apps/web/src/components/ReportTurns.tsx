import type { ReportExcerpt } from "@socrates/contract";
import { ChevronDown } from "lucide-react";
import { createContext, useContext, useId, useState } from "react";
import { useT, type MessageKey } from "@/i18n";

export const ReportExcerpts = createContext<ReadonlyMap<number, ReportExcerpt>>(new Map());

export const ReportSpeakerLabel = createContext<MessageKey>("report_turn_student");

const PREVIEW_LIMIT = 3;
const toggleClass =
  "touch-target inline-flex min-h-7 cursor-pointer items-center gap-1.5 text-ink-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-ink aria-expanded:text-ink";

export function ReportTurns({ turns }: { turns: readonly number[] }) {
  const t = useT();
  const id = useId();
  const excerpts = useContext(ReportExcerpts);
  const speakerLabel = useContext(ReportSpeakerLabel);
  const [view, setView] = useState<"closed" | "preview" | "all">("closed");
  if (!turns.length) return null;
  const unique = [...new Set(turns)].sort((a, b) => a - b);
  const label = (turn: number) => t("report_turn_ref", { turns: turn });
  if (!unique.some((turn) => excerpts.has(turn))) {
    return (
      <p className="mt-1 text-[13px] text-ink-faint">
        <span>{unique.map(label).join(" · ")}</span> · {t("report_turn_unavailable")}
      </p>
    );
  }
  const open = view !== "closed";
  const remaining = unique.length - PREVIEW_LIMIT;
  const renderTurn = (turn: number) => {
    const excerpt = excerpts.get(turn);
    return (
      <div key={turn} className="mt-4.5 first:mt-3 leading-relaxed text-ink [overflow-wrap:anywhere]">
        <p className="mb-1.5 flex items-center gap-2.5 font-semibold leading-normal tabular-nums after:flex-1 after:border-t after:border-dashed after:border-ink/28">
          {label(turn)}
        </p>
        {excerpt ? (
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5">
            {excerpt.assistant && (
              <>
                <dt className="text-ink-soft">{t("dlg_socrates")}</dt>
                <dd className="whitespace-pre-wrap text-ink-soft">{excerpt.assistant}</dd>
              </>
            )}
            <dt className="font-medium">{t(speakerLabel)}</dt>
            <dd className="whitespace-pre-wrap">{excerpt.student}</dd>
          </dl>
        ) : (
          <p className="text-ink-faint">{t("report_turn_unavailable")}</p>
        )}
      </div>
    );
  };
  return (
    <div className="mt-1 text-[13px]">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        className={toggleClass}
        onClick={() => setView(open ? "closed" : "preview")}
      >
        <ChevronDown aria-hidden size={15} className={open ? "rotate-180" : undefined} />
        {t(open ? "report_turn_hide" : "report_turn_citations", { count: unique.length })}
      </button>
      <div id={id} className="flow-root pb-1" hidden={!open}>
        {open && unique.slice(0, PREVIEW_LIMIT).map(renderTurn)}
        {open && remaining > 0 && (
          <div className="mt-2">
            <button
              type="button"
              className={toggleClass}
              aria-controls={`${id}-rest`}
              aria-expanded={view === "all"}
              onClick={() => setView(view === "all" ? "preview" : "all")}
            >
              <ChevronDown aria-hidden size={15} className={view === "all" ? "rotate-180" : undefined} />
              {t(view === "all" ? "report_turn_less" : "report_turn_more", { count: remaining })}
            </button>
            <div id={`${id}-rest`} className="flow-root pb-1" hidden={view !== "all"}>
              {view === "all" && unique.slice(PREVIEW_LIMIT).map(renderTurn)}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
