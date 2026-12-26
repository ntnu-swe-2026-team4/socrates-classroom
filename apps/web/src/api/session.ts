import type { SignupResult, User } from "@socrates/contract";
import { clearLocalUserState } from "./local";
import { client } from "./client";
import { disconnectPreferences } from "@/lib/preferences";

export const SESSION_SIGNAL_KEY = "socrates_session_changed";

function announceSession(): void {
  try {
    localStorage.setItem(SESSION_SIGNAL_KEY, String(Date.now()));
  } catch {
    return;
  }
}

export async function login(email: string, password: string): Promise<User> {
  const user = await client.auth.login({ email, password });
  announceSession();
  return user;
}

export async function signup(input: {
  name: string;
  email: string;
  password: string;
  tosAccepted: boolean;
}): Promise<SignupResult> {
  const result = await client.auth.signup(input);
  announceSession();
  return result;
}

export async function devLogin(email: string): Promise<User> {
  const user = await client.dev.login({ email });
  announceSession();
  return user;
}

export async function logout(): Promise<void> {
  await disconnectPreferences();
  await client.auth.logout();
  clearLocalUserState();
  announceSession();
}
