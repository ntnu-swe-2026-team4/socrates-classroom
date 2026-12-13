import { useId, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { createPortal } from "react-dom";
import { MessageSquareHeart } from "lucide-react";
import { api, ApiError } from "@/api";
import type { FeedbackRating } from "@socrates/contract";
import { Button, Backdrop, Field, Input, POPUP_SURFACE, Spinner, Textarea, cn, trapDialogFocus } from "@/components/ui";
import { useT } from "@/i18n";

const RATINGS: readonly FeedbackRating[] = ["bad", "poor", "ok", "good", "great"];

const DIALOG_SURFACE = cn(
  POPUP_SURFACE,
  "relative flex w-full max-w-md flex-col gap-4 border border-line bg-paper p-5",
);

export function FeedbackButton({ className, iconOnly = false }: { className?: string; iconOnly?: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState<FeedbackRating | null>(null);
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const submit = useMutation({
    mutationFn: () => {
      if (rating === null) return Promise.reject(new Error("rating required"));
      const input = {
        rating,
        message: message.trim(),
        ...(email.trim() ? { email: email.trim() } : {}),
        route: window.location.pathname,
      };
      return api.submitFeedback(input);
    },
    onSuccess: () => setSubmitted(true),
  });

  const close = () => {
    setOpen(false);
    setRating(null);
    setMessage("");
    setEmail("");
    setSubmitted(false);
    submit.reset();
  };

  const errorText =
    submit.error instanceof ApiError && submit.error.code === "rate_limited"
      ? t("feedback_error_rate_limited")
      : t("feedback_error");

  const titleId = useId();
  const canSubmit = rating !== null && message.trim().length > 0;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={iconOnly ? t("feedback_button") : undefined}
        title={iconOnly ? t("feedback_button") : undefined}
        className={cn(
          "flex cursor-pointer items-center gap-1.5 rounded-full border border-line-strong bg-card px-3 py-1.5 text-[13px] text-ink-soft shadow-sm outline-none transition-colors hover:border-ember-deep hover:text-ink focus-visible:ring-2 focus-visible:ring-ember/60",
          className,
        )}
      >
        <MessageSquareHeart className="size-4 shrink-0" aria-hidden />
        {!iconOnly && t("feedback_button")}
      </button>
      {open &&
        createPortal(
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
            <Backdrop className="anim-fade absolute inset-0 bg-black/40" onClick={close} />
            <div
              ref={trapDialogFocus}
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
              tabIndex={-1}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.stopPropagation();
                  if (submitted) close();
                }
              }}
              className={DIALOG_SURFACE}
            >
              {submitted ? (
                <div className="flex flex-col items-center gap-2 py-4 text-center">
                  <MessageSquareHeart className="size-8 text-ember" aria-hidden />
                  <h2 id={titleId} className="font-serif text-[17px] text-ink">
                    {t("feedback_submitted_title")}
                  </h2>
                  <p className="text-[13px] leading-relaxed text-ink-soft">{t("feedback_submitted_body")}</p>
                  <Button type="button" className="mt-2" onClick={close}>
                    {t("feedback_close")}
                  </Button>
                </div>
              ) : (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (canSubmit && !submit.isPending) submit.mutate();
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      event.stopPropagation();
                      close();
                    }
                  }}
                  className="flex flex-col gap-4"
                >
                  <div>
                    <h2 id={titleId} className="font-serif text-[17px] text-ink">
                      {t("feedback_title")}
                    </h2>
                    <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">{t("feedback_intro")}</p>
                  </div>
                  <fieldset>
                    <legend className="mb-1.5 text-[13px] font-medium text-ink">{t("feedback_rating_label")}</legend>
                    <div className="flex gap-1.5">
                      {RATINGS.map((value) => (
                        <button
                          key={value}
                          type="button"
                          aria-pressed={rating === value}
                          onClick={() => setRating(value)}
                          className={cn(
                            "cursor-pointer rounded-lg border px-2.5 py-1.5 text-[13px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ember/60",
                            rating === value
                              ? "border-ember-deep bg-ember-wash font-semibold text-ink"
                              : "border-line-strong bg-card text-ink-soft hover:border-ember-deep hover:text-ink",
                          )}
                        >
                          {t(`feedback_rating_${value}`)}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                  <Field label={t("feedback_message_label")}>
                    <Textarea
                      rows={4}
                      required
                      maxLength={2000}
                      value={message}
                      placeholder={t("feedback_message_placeholder")}
                      onChange={(event) => setMessage(event.target.value)}
                    />
                  </Field>
                  <Field label={t("feedback_email_label")}>
                    <Input
                      type="email"
                      value={email}
                      placeholder={t("feedback_email_placeholder")}
                      maxLength={254}
                      onChange={(event) => setEmail(event.target.value)}
                    />
                  </Field>
                  {submit.isError && (
                    <p role="alert" className="text-[13px] leading-relaxed text-flag">
                      {errorText}
                    </p>
                  )}
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="ghost" onClick={close}>
                      {t("feedback_close")}
                    </Button>
                    <Button
                      type="submit"
                      disabled={!canSubmit || submit.isPending}
                      aria-label={submit.isPending ? t("feedback_submit") : undefined}
                    >
                      {submit.isPending ? <Spinner /> : t("feedback_submit")}
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
