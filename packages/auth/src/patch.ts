export function patched<T>(next: T | null | undefined, current: T | null): T | null {
  return next === undefined ? current : next;
}
