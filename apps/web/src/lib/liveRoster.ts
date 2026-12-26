import { useSyncExternalStore } from "react";
import {
  ActivitySlotsSchema,
  type LiveFlag,
  LiveFlagSchema,
  type StudentLive,
  StudentLiveSchema,
} from "@socrates/contract";

export type StudentStatus = StudentLive["status"];
export type StatusFilter = StudentStatus | "all";

export interface RosterFilter {
  readonly search: string;
  readonly status: StatusFilter;
  readonly flaggedOnly: boolean;
}

export function statusFilterOf(value: string): StatusFilter {
  const parsed = StudentLiveSchema.shape.status.safeParse(value);
  return parsed.success ? parsed.data : "all";
}

export function flagKey(studentId: string, type: LiveFlag["type"]): string {
  return JSON.stringify([studentId, type]);
}

export type RosterFlag = LiveFlag & { readonly studentId: StudentLive["id"] };
export type AcknowledgedFlags = ReadonlyMap<string, RosterFlag>;

export function rosterFlagsOf(students: readonly StudentLive[]): RosterFlag[] {
  return students.flatMap((student) => (student.flags ?? []).map((flag) => ({ ...flag, studentId: student.id })));
}

export function unseenFlags(students: readonly StudentLive[], acknowledged: AcknowledgedFlags): ReadonlySet<string> {
  return new Set(
    rosterFlagsOf(students)
      .filter((flag) => acknowledged.get(flagKey(flag.studentId, flag.type))?.id !== flag.id)
      .map((flag) => flagKey(flag.studentId, flag.type)),
  );
}

const statusAttention = {
  not_started: 2,
  idle: 3,
  unknown: 4,
  active: 5,
  concluded: 6,
} as const satisfies Record<StudentStatus, number>;

export function hasUnseenFlag(student: StudentLive, unseen: ReadonlySet<string>): boolean {
  return (student.flags ?? []).some((flag) => unseen.has(flagKey(student.id, flag.type)));
}

export function attentionOf(student: StudentLive, unseen: ReadonlySet<string>): number {
  if (hasUnseenFlag(student, unseen)) return 0;
  if (student.flags?.length) return 1;
  return statusAttention[student.status];
}

export function sortRoster(
  students: readonly StudentLive[],
  unseen: ReadonlySet<string>,
  locale: string,
): StudentLive[] {
  const collator = new Intl.Collator(locale, { numeric: true });
  return students.toSorted(
    (a, b) =>
      attentionOf(a, unseen) - attentionOf(b, unseen) ||
      (b.concludedAt ?? "").localeCompare(a.concludedAt ?? "") ||
      collator.compare(a.name, b.name) ||
      a.id.localeCompare(b.id),
  );
}

export function filterRoster(students: readonly StudentLive[], filter: RosterFilter, locale: string): StudentLive[] {
  const term = filter.search.trim().toLocaleLowerCase(locale);
  return students.filter(
    (student) =>
      (!filter.flaggedOnly || Boolean(student.flags?.length)) &&
      (filter.status === "all" || student.status === filter.status) &&
      student.name.toLocaleLowerCase(locale).includes(term),
  );
}

const ACKS_KEY = "socrates_live_flag_acks";

const LiveFlagAcknowledgementSchema = ActivitySlotsSchema.pick({ activityId: true }).extend({
  at: StudentLiveSchema.shape.lastActiveAt.unwrap(),
  flags: LiveFlagSchema.extend({ studentId: StudentLiveSchema.shape.id }).array(),
});
export const ACKNOWLEDGED_ACTIVITIES_KEPT = 20;

interface Acknowledgement {
  readonly at: string;
  readonly flags: AcknowledgedFlags;
}

type Acknowledgements = ReadonlyMap<string, Acknowledgement>;

const noFlags: AcknowledgedFlags = new Map();
const listeners = new Set<() => void>();
let cached: { readonly raw: string | null; readonly acks: Acknowledgements } = { raw: null, acks: new Map() };
let unsaved: Acknowledgements | null = null;

function acknowledgementOf(entry: unknown): [string, Acknowledgement][] {
  const parsed = LiveFlagAcknowledgementSchema.safeParse(entry);
  if (!parsed.success) return [];
  const { activityId, at, flags } = parsed.data;
  return [[activityId, { at, flags: new Map(flags.map((flag) => [flagKey(flag.studentId, flag.type), flag])) }]];
}

function parseAcknowledgements(raw: string | null): Acknowledgements {
  if (raw === null) return new Map();
  try {
    const parsed: unknown = JSON.parse(raw);
    return new Map(Array.isArray(parsed) ? parsed.flatMap(acknowledgementOf) : []);
  } catch {
    return new Map();
  }
}

function storedRaw(): string | null {
  try {
    return localStorage.getItem(ACKS_KEY);
  } catch {
    return null;
  }
}

function storedAcknowledgements(): Acknowledgements {
  if (unsaved !== null) return unsaved;
  const raw = storedRaw();
  if (raw !== cached.raw) cached = { raw, acks: parseAcknowledgements(raw) };
  return cached.acks;
}

function emit(): void {
  for (const listener of listeners) listener();
}

export function acknowledgedFlags(activityId: string): AcknowledgedFlags {
  return storedAcknowledgements().get(activityId)?.flags ?? noFlags;
}

export function acknowledgeFlags(activityId: string, students: readonly StudentLive[], now = Date.now()): void {
  const flags = new Map(acknowledgedFlags(activityId));
  for (const flag of rosterFlagsOf(students)) flags.set(flagKey(flag.studentId, flag.type), flag);
  const current: Acknowledgement = { at: new Date(now).toISOString(), flags };
  const others = [...storedAcknowledgements()]
    .filter(([id]) => id !== activityId)
    .toSorted(([, a], [, b]) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, ACKNOWLEDGED_ACTIVITIES_KEPT - 1);
  const kept: Acknowledgements = new Map([[activityId, current], ...others]);
  const raw = JSON.stringify(
    [...kept].map(([id, { at, flags: acknowledged }]) => ({ activityId: id, at, flags: [...acknowledged.values()] })),
  );
  try {
    localStorage.setItem(ACKS_KEY, raw);
    cached = { raw, acks: kept };
    unsaved = null;
  } catch {
    unsaved = kept;
  }
  emit();
}

export function forgetFlagAcknowledgements(): void {
  unsaved = null;
  try {
    localStorage.removeItem(ACKS_KEY);
  } catch {}
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === ACKS_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useAcknowledgedFlags(activityId: string): AcknowledgedFlags {
  return useSyncExternalStore(
    subscribe,
    () => acknowledgedFlags(activityId),
    () => noFlags,
  );
}
