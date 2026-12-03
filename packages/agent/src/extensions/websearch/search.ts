export interface SearchHit {
  title: string;
  url: string;
  snippet: string;
}

export type SearchOutcome =
  | { kind: "found"; hits: SearchHit[] }
  | { kind: "empty" }
  | { kind: "failed"; error: string };

export function searchOutcomeOf(hits: SearchHit[], error: string | null): SearchOutcome {
  if (error !== null) return { kind: "failed", error };
  if (hits.length === 0) return { kind: "empty" };
  return { kind: "found", hits };
}

export interface SearchRun {
  websearch(options: { gatewayId: string; query: string; provider: string; limit: number }): Promise<{
    ok: boolean;
    status: number;
    json(): Promise<unknown>;
  }>;
}

export function createWebSearch(ai: SearchRun) {
  return async (query: string, numResults = 5): Promise<SearchOutcome> => {
    try {
      const response = await ai.websearch({
        gatewayId: "default",
        query,
        provider: "ceramic",
        limit: numResults,
      });
      if (!response.ok) {
        return searchOutcomeOf([], `websearch_${response.status}`);
      }
      const raw: unknown = await response.json();
      const hits: SearchHit[] = [];
      const items: unknown = typeof raw === "object" && raw !== null ? Reflect.get(raw, "items") : undefined;
      if (Array.isArray(items)) {
        for (const entry of items) {
          if (typeof entry !== "object" || entry === null) continue;
          const url = Reflect.get(entry, "url");
          if (typeof url !== "string") continue;
          try {
            new URL(url);
            hits.push({
              title: String(Reflect.get(entry, "title") ?? url),
              url,
              snippet: String(Reflect.get(entry, "description") ?? "")
                .replace(/\s+/g, " ")
                .trim()
                .slice(0, 500),
            });
          } catch {}
        }
      }
      return searchOutcomeOf(hits, null);
    } catch (cause) {
      return searchOutcomeOf([], cause instanceof Error ? cause.name : String(cause));
    }
  };
}

export function formatAnswer(hits: SearchHit[]): string {
  if (hits.length === 0) return "No results found.";
  return hits
    .map((hit) =>
      hit.snippet ? `${hit.snippet}\nSource: ${hit.title} (${hit.url})` : `Source: ${hit.title} (${hit.url})`,
    )
    .join("\n\n");
}
