import { useState } from "react";
import { useT } from "@/i18n";
import { modelCandidates, type ModelOption } from "@/lib/modelPicker";

export function ModelPicker({
  catalog,
  owned,
  onPick,
}: {
  catalog: readonly ModelOption[];
  owned: ReadonlySet<string>;
  onPick: (model: string) => void;
}) {
  const t = useT();
  const [query, setQuery] = useState("");
  const candidates = modelCandidates(catalog, owned, query);
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[12px] font-medium text-ink-soft">{t("settings_keys_add_model")}</span>
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={t("settings_keys_search_model")}
        aria-label={t("settings_keys_search_model")}
        className="rounded-lg border border-line-strong bg-paper px-3 py-1.5 text-[13px] text-ink"
      />
      {query.trim() !== "" && candidates.length === 0 ? (
        <p className="text-[12.5px] text-ink-faint">{t("settings_keys_no_model")}</p>
      ) : null}
      {candidates.length > 0 ? (
        <ul className="max-h-56 overflow-y-auto rounded-lg border border-line bg-paper">
          {candidates.map((model) => (
            <li key={model.id}>
              <button
                type="button"
                onClick={() => {
                  onPick(model.id);
                  setQuery("");
                }}
                aria-label={`${model.id} ${model.name}`}
                className="flex w-full cursor-pointer flex-col items-start gap-0.5 border-b border-line px-3 py-1.5 text-left last:border-b-0 hover:bg-paper-deep"
              >
                <span className="font-mono text-[13px] text-ink">{model.id}</span>
                <span className="text-[11.5px] text-ink-faint">{model.name}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
