/** Tri-state field patch: `undefined` keeps the current value, `null` clears
 * it, any other value replaces it. Going through this helper keeps "clear"
 * from silently degrading to "keep" (`x ?? current`) or vice versa. */
export function patched<T>(next: T | null | undefined, current: T | null): T | null {
  return next === undefined ? current : next;
}
