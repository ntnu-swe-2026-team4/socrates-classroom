import { createElement, type ReactNode } from "react";
import { useT } from "@/i18n";
import type { DiagramElement, SanitizedDiagram } from "@/lib/diagram";

export function Diagram({ diagram }: { diagram: SanitizedDiagram }) {
  const t = useT();
  return (
    <div className="my-3 w-full max-w-[26rem] overflow-hidden rounded-xl border border-line bg-card p-3">
      {createElement(
        "svg",
        {
          ...diagram.root.attrs,
          className: "h-auto w-full",
          role: "img",
          "aria-label": diagram.label ?? t("dlg_diagram_alt"),
        },
        ...childNodesOf(diagram.root),
      )}
    </div>
  );
}

function childNodesOf(element: DiagramElement): ReactNode[] {
  return element.children.map((child) =>
    child.kind === "text"
      ? child.text
      : createElement(child.tag, { key: child.at, ...child.attrs }, ...childNodesOf(child)),
  );
}
