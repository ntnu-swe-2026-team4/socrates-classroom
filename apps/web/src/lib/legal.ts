import type { MessageKey } from "@/i18n";

export const OPERATOR_EMAIL = "privacy@g36maid.dev";
export const EFFECTIVE_DATE = "2026-12-14";

export type LegalBlock = { kind: "p"; key: MessageKey } | { kind: "ul"; keys: readonly MessageKey[] };

export interface LegalSection {
  anchor?: string;
  title: MessageKey;
  blocks: readonly LegalBlock[];
}

export interface LegalDoc {
  title: MessageKey;
  intro: readonly MessageKey[];
  sections: readonly LegalSection[];
}

const p = (key: MessageKey): LegalBlock => ({ kind: "p", key });
const ul = (...keys: MessageKey[]): LegalBlock => ({ kind: "ul", keys });

export const PRIVACY_DOC: LegalDoc = {
  title: "legal_privacy_link",
  intro: ["privacy_intro"],
  sections: [
    { title: "privacy_operator_title", blocks: [p("privacy_operator_body"), p("privacy_operator_contact")] },
    {
      title: "privacy_collect_title",
      blocks: [
        p("privacy_collect_intro"),
        ul(
          "privacy_collect_account",
          "privacy_collect_sso",
          "privacy_collect_dialogue",
          "privacy_collect_voice",
          "privacy_collect_usage",
          "privacy_collect_cookies",
          "privacy_collect_ip",
        ),
      ],
    },
    {
      title: "privacy_purpose_title",
      blocks: [
        ul("privacy_purpose_service", "privacy_purpose_security", "privacy_purpose_ops", "privacy_purpose_training"),
      ],
    },
    {
      title: "privacy_period_title",
      blocks: [
        p("privacy_period_body"),
        p("privacy_region_body"),
        p("privacy_access_intro"),
        ul("privacy_access_teacher", "privacy_access_admin", "privacy_access_students"),
        p("privacy_thirdparty_intro"),
        ul(
          "privacy_tp_cloudflare",
          "privacy_tp_ai",
          "privacy_tp_voice",
          "privacy_tp_teacher_keys",
          "privacy_tp_sso",
          "privacy_tp_email",
        ),
      ],
    },
    { title: "privacy_rights_title", blocks: [p("privacy_rights_body"), p("privacy_rights_how")] },
    { title: "privacy_refusal_title", blocks: [p("privacy_refusal_body")] },
    {
      anchor: "delete-data",
      title: "privacy_delete_title",
      blocks: [p("privacy_delete_body"), p("privacy_delete_classroom"), p("privacy_delete_sso")],
    },
    { title: "privacy_minors_title", blocks: [p("privacy_minors_body")] },
    { title: "privacy_changes_title", blocks: [p("privacy_changes_body")] },
  ],
};

export const TERMS_DOC: LegalDoc = {
  title: "legal_terms_link",
  intro: ["terms_intro"],
  sections: [
    { title: "terms_use_title", blocks: [p("terms_use_body")] },
    {
      title: "terms_prohibited_title",
      blocks: [
        ul(
          "terms_prohibited_1",
          "terms_prohibited_2",
          "terms_prohibited_3",
          "terms_prohibited_4",
          "terms_prohibited_5",
          "terms_prohibited_6",
        ),
        p("terms_care_body"),
      ],
    },
    { title: "terms_ai_title", blocks: [p("terms_ai_body"), p("terms_ai_verify")] },
    { title: "terms_suspension_title", blocks: [p("terms_suspension_body")] },
    { title: "terms_changes_title", blocks: [p("terms_changes_body")] },
    { title: "terms_contact_title", blocks: [p("terms_contact_body")] },
  ],
};
