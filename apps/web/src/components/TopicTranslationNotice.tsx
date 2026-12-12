import type { Topic } from "@socrates/contract";
import { useT } from "@/i18n";

export function TopicTranslationNotice({ status }: { status: Topic["translationStatus"] }) {
  const t = useT();
  if (status === "ready") return null;
  return (
    <span className="mt-1 block text-xs leading-relaxed text-ink-soft" role="status">
      {t(
        status === "pending"
          ? "topic_translation_pending"
          : status === "failed"
            ? "topic_translation_failed"
            : "topic_translation_unqueued",
      )}
    </span>
  );
}
