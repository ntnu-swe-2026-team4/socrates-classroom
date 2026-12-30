import { useT, type MessageKey } from "@/i18n";
import { cn } from "@/components/ui";

export const RAIL_FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember";
export const NAV_ACTIVE =
  "border-ht-accent-line bg-ht-accent font-bold text-ht-on-accent hover:bg-ht-accent hover:text-ht-on-accent";
export const POPUP_ITEM =
  "touch-target flex w-full cursor-pointer items-center gap-2.5 px-2.5 py-2 text-left text-[13.5px] text-ink transition-colors hover:bg-paper-deep focus-visible:outline-2 focus-visible:outline-ember";

const ROLE_LAYOUT = {
  rail: { group: "w-full min-w-0", button: "" },
  tablet: { group: "role-switch-row mr-2", button: "min-h-11 min-w-14 px-2" },
  phone: { group: "role-switch-row mx-gutter mt-inline", button: "min-h-11 flex-1" },
} as const;

export function RoleSwitch<Role extends string>({
  layout,
  roles,
  role,
  onRole,
}: {
  layout: keyof typeof ROLE_LAYOUT;
  roles: ReadonlyArray<{ role: Role; label: MessageKey }>;
  role: Role;
  onRole: (role: Role) => void;
}) {
  const t = useT();
  const shape = ROLE_LAYOUT[layout];
  return (
    <fieldset
      aria-label={t("rail_role_label")}
      className={cn("role-switch-group shrink-0 font-comic-sans", shape.group)}
    >
      {roles.map((option) => (
        <button
          key={option.role}
          type="button"
          data-rail-role={option.role}
          aria-pressed={role === option.role}
          onClick={() => onRole(option.role)}
          className={cn("role-switch-key touch-target", shape.button, RAIL_FOCUS)}
        >
          <span aria-hidden className="role-switch-pip" />
          <span className="max-w-full text-center wrap-anywhere">{t(option.label)}</span>
        </button>
      ))}
    </fieldset>
  );
}
