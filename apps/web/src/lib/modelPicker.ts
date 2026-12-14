export interface ModelOption {
  id: string;
  name: string;
}

export function modelCandidates(
  catalog: readonly ModelOption[],
  owned: ReadonlySet<string>,
  query: string,
): ModelOption[] {
  const needle = query.trim().toLowerCase();
  return catalog.filter((model) => {
    if (owned.has(model.id)) return false;
    if (needle === "") return true;
    return model.id.toLowerCase().includes(needle) || model.name.toLowerCase().includes(needle);
  });
}
