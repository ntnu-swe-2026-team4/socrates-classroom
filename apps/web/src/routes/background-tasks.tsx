import { meOf } from "@/api/me";
import { BackgroundTasksPage } from "@/components/BackgroundTasks";
import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/background-tasks")({
  beforeLoad: async ({ context, location }) => {
    const me = await meOf(context.queryClient);
    if (!me) throw redirect({ to: "/login", search: { next: location.href }, replace: true });
    return { userId: me.id };
  },
  component: BackgroundTasksRoute,
});

function BackgroundTasksRoute() {
  const { userId } = Route.useRouteContext();
  return <BackgroundTasksPage userId={userId} />;
}
