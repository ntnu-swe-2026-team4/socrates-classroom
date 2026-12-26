import type { QueryClient } from "@tanstack/react-query";
import type { ClassroomEvent, ClassroomEventResource } from "@socrates/contract";
import {
  classroomActivitiesScopeOptions,
  classroomAnnouncementsOptions,
  classroomCalendarScopeOptions,
  classroomMembersOptions,
  classroomPostsOptions,
  classroomsScopeOptions,
} from "./queries";

const optionsFor = {
  activities: classroomActivitiesScopeOptions,
  announcements: classroomAnnouncementsOptions,
  calendar: classroomCalendarScopeOptions,
  members: classroomMembersOptions,
  posts: classroomPostsOptions,
} satisfies Record<ClassroomEventResource, (id: string) => { queryKey: readonly unknown[] }>;

function isClassroomEvent(value: unknown): value is Partial<ClassroomEvent> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  return typeof Reflect.get(value, "type") === "string";
}

function classroomEventOf(data: string): Partial<ClassroomEvent> | null {
  try {
    const parsed: unknown = JSON.parse(data);
    return isClassroomEvent(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function subscribeToClassroom(client: QueryClient, id: string) {
  const url = new URL(`/api/classrooms/${encodeURIComponent(id)}/events`, window.location.origin);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  let socket: WebSocket;
  let reconnect: ReturnType<typeof setTimeout> | undefined;
  let attempts = 0;
  let closed = false;

  const refreshSummary = () => client.invalidateQueries({ queryKey: classroomsScopeOptions.queryKey });

  function connect() {
    socket = new WebSocket(url.toString());
    socket.addEventListener("message", (message) => {
      if (typeof message.data !== "string") return;
      const event = classroomEventOf(message.data);
      if (event === null) return;
      if (event?.type === "ready") {
        attempts = 0;
        void refreshSummary();
        for (const options of Object.values(optionsFor))
          void client.invalidateQueries({ queryKey: options(id).queryKey });
      } else if (event?.type === "classroom.changed" && event.resource && Object.hasOwn(optionsFor, event.resource)) {
        void client.invalidateQueries({ queryKey: optionsFor[event.resource](id).queryKey });
        if (event.resource === "activities")
          void client.invalidateQueries({ queryKey: classroomCalendarScopeOptions(id).queryKey });
        if (event.resource === "members" || event.resource === "activities" || event.resource === "announcements")
          void refreshSummary();
      }
    });
    socket.addEventListener("close", (event) => {
      if (closed) return;
      if (event.code === 1008) {
        void refreshSummary();
      } else {
        reconnect = setTimeout(connect, Math.min(30_000, 1000 * 2 ** attempts));
        attempts += 1;
      }
    });
  }

  connect();
  return () => {
    closed = true;
    clearTimeout(reconnect);
    socket.close();
  };
}
