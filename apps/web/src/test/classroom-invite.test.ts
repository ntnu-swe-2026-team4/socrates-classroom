import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { rememberClassroomInvite, takeClassroomInvite } from "@/lib/classroomInvite";

beforeEach(() => {
  sessionStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
});

test("remembers scoped invite links and six-code invites with an encoded draft", () => {
  const token = "0123456789abcdef0123456789abcdef";
  expect(rememberClassroomInvite(`/join/i/${token}`)).toBeUndefined();
  expect(takeClassroomInvite()).toBe(`/join/i/${token}`);
  const draft = "Why & how? 今天";
  rememberClassroomInvite(`/join/abc123?draft=${encodeURIComponent(draft)}`);
  expect(takeClassroomInvite()).toBe(`/join/abc123?draft=${encodeURIComponent(draft)}`);
});

test("expires a remembered invite after fifteen minutes", () => {
  const now = vi.spyOn(Date, "now").mockReturnValue(0);
  rememberClassroomInvite("/join/abcdef");
  now.mockReturnValue(900_000);
  expect(takeClassroomInvite()).toBeUndefined();
});

test.each([
  "/join/abcde",
  "/join/abcdefg",
  "/join/abc123?draft=%FF",
  "/join/abc123?draft=one&draft=two",
  "/join/abc123?next=/home",
  "/join/abc123#other",
  "//example.org/join/abc123",
])("clears a pending invite for a different destination (%s)", (next) => {
  rememberClassroomInvite("/join/abcdef");
  rememberClassroomInvite(next);
  expect(takeClassroomInvite()).toBeUndefined();
});
