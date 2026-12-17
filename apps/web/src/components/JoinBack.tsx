import { useQuery } from "@tanstack/react-query";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { meQueryOptions } from "@/api/me";
import { Button } from "@/components/ui";
import { useI18n } from "@/i18n";

export function JoinBackButton() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const router = useRouter();
  const me = useQuery(meQueryOptions);
  const signedIn = me.isSuccess && me.data !== null;
  return (
    <Button
      variant="outline"
      disabled={me.isPending}
      onClick={() => {
        if (signedIn) {
          void navigate({ to: "/classrooms" });
          return;
        }
        if (router.history.canGoBack()) router.history.back();
        else void navigate({ to: "/" });
      }}
    >
      {t("common_back")}
    </Button>
  );
}
