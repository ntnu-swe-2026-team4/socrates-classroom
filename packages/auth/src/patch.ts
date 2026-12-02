/** Tri-state field patch: `undefined` keeps the current value, `null` clears
 * it, any other value replaces it. Going through this helper keeps "clear"
 * from silently degrading to "keep" (`x ?? current`) or vice versa. */
export type FieldPatch<T> = { kind: "keep" } | { kind: "clear" } | { kind: "set"; value: T };

export function fieldPatchOf<T>(next: T | null | undefined): FieldPatch<T> {
  if (next === undefined) return { kind: "keep" };
  if (next === null) return { kind: "clear" };
  return { kind: "set", value: next };
}

export function patched<T>(next: T | null | undefined, current: T | null): T | null {
  const patch = fieldPatchOf(next);
  return patch.kind === "set" ? patch.value : patch.kind === "clear" ? null : current;
}
