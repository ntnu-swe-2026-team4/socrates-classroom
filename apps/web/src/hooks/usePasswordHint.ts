import { PASSWORD_MAX, PASSWORD_MIN } from "@socrates/contract";
import { useT } from "@/i18n";

export interface PasswordHint {
  hint: string;
  shortMessage: string | undefined;
  invalid: boolean;
}

export function usePasswordHint(value: string): PasswordHint {
  const t = useT();
  const invalid = value.length > 0 && value.length < PASSWORD_MIN;
  return {
    hint: t("password_length_hint", { min: PASSWORD_MIN, max: PASSWORD_MAX }),
    shortMessage: invalid ? t("api_err_password_too_short", { min: PASSWORD_MIN }) : undefined,
    invalid,
  };
}
