import { useT } from "@/i18n";

export const USER_GUIDE_URL = "https://ntnu-swe-2026-team4.github.io/enji-info-site/";
export const USER_GUIDE_REL = "noopener noreferrer";

export function UserGuideLink({ className }: { className?: string }) {
  const t = useT();
  return (
    <a href={USER_GUIDE_URL} target="_blank" rel={USER_GUIDE_REL} className={className}>
      {t("nav_user_guide")}
    </a>
  );
}
