import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { AlertTriangle } from "lucide-react";
import { ApiError, client } from "@/api";
import { identitiesOptions } from "@/api/queries";
import { meQueryOptions } from "@/api/me";
import { apiErrorMessage } from "@/api/errors";
import { Button, Card, ConfirmDialog } from "@/components/ui";
import { useT } from "@/i18n";

export function DeleteAccountCard() {
  const t = useT();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await client.me.delete();
      setConfirmOpen(false);
      queryClient.clear();
      queryClient.setQueryData(meQueryOptions.queryKey, null);
      await navigate({ to: "/data-deletion" });
    } catch (caught) {
      setConfirmOpen(false);
      if (caught instanceof ApiError && caught.code === "reauth_required") {
        setError(t("delete_err_reauth"));
        await queryClient.invalidateQueries({ queryKey: identitiesOptions.queryKey });
      } else if (caught instanceof ApiError && caught.code === "activity_running") {
        setError(t("delete_err_activity_running"));
      } else {
        setError(apiErrorMessage(t, caught, "delete_err_generic"));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="flex flex-col gap-stack border-flag/40">
      <div className="flex items-center gap-inline">
        <AlertTriangle className="size-4 shrink-0 text-flag" aria-hidden />
        <h3 className="font-serif text-[17px] font-semibold text-ink">{t("delete_title")}</h3>
      </div>
      <p className="text-[13px] leading-relaxed text-ink-soft">
        {t("delete_desc")}{" "}
        <a
          href="/data-deletion"
          className="text-ember underline decoration-ember/40 underline-offset-2 hover:decoration-ember"
        >
          {t("delete_link")}
        </a>
        .
      </p>
      <div className="flex items-center gap-stack">
        <Button variant="outline" className="border-flag/60 text-flag" onClick={() => setConfirmOpen(true)}>
          {t("delete_submit")}
        </Button>
        {error && (
          <p role="alert" className="text-[13px] text-flag">
            {error}
          </p>
        )}
      </div>
      <ConfirmDialog
        open={confirmOpen}
        title={t("delete_confirm_title")}
        body={t("delete_confirm_body")}
        confirmLabel={t("delete_confirm_submit")}
        cancelLabel={t("identity_cancel")}
        danger
        busy={busy}
        onConfirm={() => void submit()}
        onCancel={() => setConfirmOpen(false)}
      />
    </Card>
  );
}
