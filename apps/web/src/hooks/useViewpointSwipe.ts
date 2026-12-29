import { useRef, type PointerEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { VIEWPOINT_ITEMS, isClassroomsViewpoint, writeViewpoint } from "@/lib/viewpoint";

const SLOP = 10;
const EDGE = 24;
const COMMIT = 72;
const FLICK_DISTANCE = 30;
const FLICK_SPEED = 0.5;
const EASE = "cubic-bezier(0.2, 0, 0, 1)";
const IGNORED = "input, textarea, select, [contenteditable='true'], [role='dialog'], dialog";

type Swipe = { id: number; x: number; y: number; at: number; dx: number; horizontal: boolean };

function pageOf(root: HTMLElement): HTMLElement | null {
  return root.querySelector<HTMLElement>("[data-page-shell]");
}

function slide(page: HTMLElement, from: string, to: string, duration: number): Promise<unknown> {
  return page.animate([{ transform: from }, { transform: to }], { duration, easing: EASE, fill: "forwards" }).finished;
}

export function useViewpointSwipe(userId: string | undefined, view: string | undefined) {
  const navigate = useNavigate();
  const swipe = useRef<Swipe | null>(null);
  const settling = useRef(false);
  const index = VIEWPOINT_ITEMS.findIndex((item) => item.value === view);

  if (!userId || !isClassroomsViewpoint(view)) return {};
  const owner = userId;

  function neighbour(dx: number) {
    return VIEWPOINT_ITEMS[index + (dx < 0 ? 1 : -1)];
  }

  async function settle(root: HTMLElement, dx: number, commit: boolean) {
    const page = pageOf(root);
    const target = commit ? neighbour(dx) : undefined;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const go = async () => {
      if (!target) return;
      writeViewpoint(owner, target.value);
      await navigate({ to: "/classrooms", search: { view: target.value } });
    };
    if (!page || still) return go();
    settling.current = true;
    const at = page.style.transform || "translateX(0)";
    try {
      if (target) {
        const side = dx < 0 ? -1 : 1;
        await slide(page, at, `translateX(${side * 100}%)`, 140);
        await go();
        await slide(page, `translateX(${side * -100}%)`, "translateX(0)", 200);
      } else {
        await slide(page, at, "translateX(0)", 160);
      }
    } finally {
      page.style.transform = "";
      for (const animation of page.getAnimations()) animation.cancel();
      settling.current = false;
    }
  }

  function finish(event: PointerEvent<HTMLElement>, cancelled: boolean) {
    const current = swipe.current;
    if (!current || current.id !== event.pointerId) return;
    swipe.current = null;
    if (!current.horizontal) return;
    const distance = Math.abs(current.dx);
    const speed = distance / Math.max(1, event.timeStamp - current.at);
    const far = distance >= COMMIT || (distance >= FLICK_DISTANCE && speed >= FLICK_SPEED);
    void settle(event.currentTarget, current.dx, !cancelled && far && Boolean(neighbour(current.dx)));
  }

  return {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (event.pointerType !== "touch") return;
      const { target, clientX: x, clientY: y } = event;
      if (!event.isPrimary) {
        if (swipe.current?.horizontal) void settle(event.currentTarget, swipe.current.dx, false);
        swipe.current = null;
        return;
      }
      if (settling.current || x < EDGE || x > window.innerWidth - EDGE) return;
      if (!(target instanceof Element) || target.closest(IGNORED)) return;
      if (!event.currentTarget.contains(target) || document.querySelector("[aria-modal='true']")) return;
      swipe.current = { id: event.pointerId, x, y, at: event.timeStamp, dx: 0, horizontal: false };
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      const current = swipe.current;
      if (!current || current.id !== event.pointerId) return;
      const dx = event.clientX - current.x;
      const dy = event.clientY - current.y;
      if (!current.horizontal) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < SLOP) return;
        if (Math.abs(dx) < Math.abs(dy) * 1.5) {
          swipe.current = null;
          return;
        }
        current.horizontal = true;
      }
      current.dx = dx;
      const page = pageOf(event.currentTarget);
      if (page && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
        page.style.transform = `translateX(${neighbour(dx) ? dx : dx * 0.2}px)`;
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => finish(event, false),
    onPointerCancel: (event: PointerEvent<HTMLElement>) => finish(event, true),
  };
}
