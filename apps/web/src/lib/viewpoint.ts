export type ClassroomsViewpoint = "enrolled" | "teaching";

const KEY_PREFIX = "socrates.classrooms.viewpoint.";

export function viewpointKey(userId: string): string {
  return `${KEY_PREFIX}${userId}`;
}

export function readViewpoint(userId: string): ClassroomsViewpoint | null {
  try {
    const value = localStorage.getItem(viewpointKey(userId));
    return value === "enrolled" || value === "teaching" ? value : null;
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
