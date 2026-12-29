import { createFileRoute, redirect } from "@tanstack/react-router";
import { meOf } from "@/api/me";
import { takeClassroomInvite } from "@/lib/classroomInvite";

export const Route = createFileRoute("/home")({
  beforeLoad: async ({ context, preload }) => {
    const me = await meOf(context.queryClient);
    if (!me) throw redirect({ to: "/login" });
    const invite = preload ? undefined : takeClassroomInvite();
    if (invite) throw redirect({ href: invite, replace: true });
    throw redirect({ to: "/classrooms", replace: true });
  },
});
