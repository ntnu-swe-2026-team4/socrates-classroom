import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { ProfileSchema, sanitizePreferences, type User } from "@socrates/contract";
import { client } from "@/api";
import { bootstrapPreferences } from "@/lib/bootstrapPreferences";

export const ME_VERIFY_POLL_MS = 5_000;

export function mePollInterval({ state }: { state: { data?: User | null } }) {
  return state.data && !state.data.emailVerified ? ME_VERIFY_POLL_MS : false;
}

export const meQueryOptions = queryOptions({
  queryKey: ["me"],
  queryFn: () => client.me.get(),
  staleTime: Infinity,
  refetchInterval: mePollInterval,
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

export function emailVerifyInfoOptions(token: string) {
  return queryOptions({
    queryKey: ["email-verify-info", token],
    queryFn: () => client.auth.emailVerifyInfo({ token }),
    staleTime: Infinity,
    retry: false,
  });
}

export const emailVerifyTargetOptions = queryOptions({
  queryKey: ["me", "email-verify-target"],
  queryFn: () => client.auth.emailVerifyTarget(),
  staleTime: Infinity,
  retry: false,
});

export async function meOf(queryClient: QueryClient): Promise<User | null> {
  return queryClient.fetchQuery(meQueryOptions).catch(() => null);
}
