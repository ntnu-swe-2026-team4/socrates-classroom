import { createElement, type ReactNode } from "react";
import { useT } from "@/i18n";
import type { DiagramElement, SanitizedDiagram } from "@/lib/diagram";

export function Diagram({ diagram }: { diagram: SanitizedDiagram }) {
  const t = useT();
  return (
    <div className="my-stack w-full max-w-[26rem] overflow-hidden rounded-xl border border-comic-graphite/30 bg-comic-paper p-card text-comic-ink [color-scheme:light]">
      {createElement(
        "svg",
        {
          ...propsOf(diagram.root.attrs),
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
      : createElement(child.tag, { key: child.at, ...propsOf(child.attrs) }, ...childNodesOf(child)),
  );
}

function propsOf(attrs: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(attrs).map(([name, value]) => [reactAttrNameOf(name), value]));
}

function reactAttrNameOf(name: string): string {
  return name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
}
