import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { api } from "@/api";
import { bootstrapPreferences } from "@/lib/bootstrapPreferences";
import type { User } from "@socrates/contract";

export const meQueryOptions = queryOptions({
  queryKey: ["me"],
  queryFn: () => api.me(),
  staleTime: Infinity,
});

export function preferencesQueryOptions(userId: string) {
  return queryOptions({
    queryKey: ["me", "preferences", userId],
    queryFn: () => {
      const bootstrapped = bootstrapPreferences(userId);
      return bootstrapped ? Promise.resolve(bootstrapped) : api.preferences();
    },
    staleTime: Infinity,
    retry: false,
  });
}

export const profileQueryOptions = queryOptions({
  queryKey: ["me", "profile"],
  queryFn: () => api.meProfile(),
  staleTime: Infinity,
});

export async function meOf(queryClient: QueryClient): Promise<User | null> {
  return queryClient.fetchQuery(meQueryOptions).catch(() => null);
}
