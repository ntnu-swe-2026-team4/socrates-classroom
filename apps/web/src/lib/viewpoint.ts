import type { MessageKey } from "@/i18n";

export type ClassroomsViewpoint = "enrolled" | "teaching";

const KEY_PREFIX = "socrates.classrooms.viewpoint.";

export const VIEWPOINT_ITEMS = [
  { value: "enrolled", label: "nav_classrooms_enrolled" },
  { value: "teaching", label: "nav_classrooms_manage" },
] as const satisfies ReadonlyArray<{ value: ClassroomsViewpoint; label: MessageKey }>;

export function isClassroomsViewpoint(value: unknown): value is ClassroomsViewpoint {
  return VIEWPOINT_ITEMS.some((item) => item.value === value);
}

export function defaultViewpoint(rooms: ReadonlyArray<{ role: string }>): ClassroomsViewpoint {
  return rooms.length > 0 && rooms.every((room) => room.role === "teacher") ? "teaching" : "enrolled";
}

export function viewpointKey(userId: string): string {
  return `${KEY_PREFIX}${userId}`;
}

export function readViewpoint(userId: string): ClassroomsViewpoint | null {
  try {
    const value = localStorage.getItem(viewpointKey(userId));
    return isClassroomsViewpoint(value) ? value : null;
  } catch {
    return null;
  }
}

export function writeViewpoint(userId: string, viewpoint: ClassroomsViewpoint): void {
  try {
    localStorage.setItem(viewpointKey(userId), viewpoint);
  } catch {
    // Per-device preference: private-mode quota errors are fine to drop.
  }
}
