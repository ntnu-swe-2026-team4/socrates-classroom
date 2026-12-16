import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { ProfileSchema, sanitizePreferences, type User } from "@socrates/contract";
import { client } from "@/api";
import { bootstrapPreferences } from "@/lib/bootstrapPreferences";

export const meQueryOptions = queryOptions({
  queryKey: ["me"],
  queryFn: () => client.me.get(),
  staleTime: Infinity,
});

export function preferencesQueryOptions(userId: string) {
  return queryOptions({
    queryKey: ["me", "preferences", userId],
    queryFn: () => {
      const bootstrapped = bootstrapPreferences(userId);
      if (bootstrapped) return Promise.resolve(bootstrapped);
      return client.me.preferences.get().then((stored) => sanitizePreferences(stored).preferences);
    },
    staleTime: Infinity,
    retry: false,
  });
}

export const profileQueryOptions = queryOptions({
  queryKey: ["me", "profile"],
  queryFn: () => client.me.profile().then((data) => ProfileSchema.parse(data)),
  staleTime: Infinity,
});

export async function meOf(queryClient: QueryClient): Promise<User | null> {
  return queryClient.fetchQuery(meQueryOptions).catch(() => null);
}
