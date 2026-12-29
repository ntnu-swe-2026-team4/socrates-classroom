import { useId, useLayoutEffect, useRef, useState } from "react";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { meOf, meQueryOptions } from "@/api/me";
import { speak, stopSpeech } from "@/lib/speech";
import { Button, Card, PageHeader, PageShell, Segmented, Switch, cn } from "@/components/ui";
import { LoginMethods, providerLabel } from "@/components/LoginMethods";
import { DeleteAccountCard } from "@/components/DeleteAccountCard";
import { PasswordCard } from "@/components/PasswordCard";
import { ProfileCard } from "@/components/ProfileCard";
import { ProviderKeys } from "@/components/ProviderKeys";
import { RoutingGroups } from "@/components/RoutingGroups";
import { MonthlyUsageCard } from "@/components/usage/MonthlyUsageCard";
import { UsageObservation } from "@/components/usage/UsageObservation";
import { apiLangOf, LANGS, useI18n, useT, type MessageKey } from "@/i18n";
import { useChooseLocale } from "@/lib/profile";
import { companion, useCompanion } from "@/lib/companion";
import { usePreferenceFlag, usePreferenceNumber } from "@/lib/preferences";
import { playFeedback } from "@/lib/sound";
import { classroomsOptions } from "@/api/queries";
import {
  defaultViewpoint,
  readViewpoint,
  VIEWPOINT_ITEMS,
  writeViewpoint,
  type ClassroomsViewpoint,
} from "@/lib/viewpoint";
import { CURRENT_VERSION, openChangelog, releasesPageUrl } from "@/lib/changelog";
import { startTour } from "@/lib/tour";
import {
  ExternalLink,
  KeyRound,
  LoaderCircle,
  MessagesSquare,
  Play,
  ShieldCheck,
  SlidersHorizontal,
  Square,
  Volume1,
  Volume2,
  VolumeX,
  Waypoints,
} from "lucide-react";
import { useOnUnmount } from "@/hooks/useSubscription";
import type { ButtonColor } from "@socrates/contract";
import { BUTTON_COLOR_PRESETS, parseButtonColor } from "@/lib/buttonColor";
import { setButtonColor, useButtonColor } from "@/theme";

const SECTIONS = [
  { id: "account", label: "settings_nav_account", icon: ShieldCheck },
  { id: "general", label: "settings_nav_general", icon: SlidersHorizontal },
  { id: "dialogue", label: "settings_nav_dialogue", icon: MessagesSquare },
  { id: "keys", label: "settings_nav_keys", icon: KeyRound },
  { id: "routing", label: "settings_nav_routing", icon: Waypoints },
] as const satisfies ReadonlyArray<{ id: string; label: MessageKey; icon: typeof KeyRound }>;
type Section = (typeof SECTIONS)[number]["id"];

interface SettingsSearch {
  section?: Section;
  linked?: string;
  reauth?: string;
  error?: string;
}

const NOTICE_ERRORS: Record<string, MessageKey> = {
  identity_taken: "identity_err_identity_taken",
  provider_already_linked: "identity_err_provider_already_linked",
  reauth_identity_mismatch: "identity_err_reauth_identity_mismatch",
  reauth_required: "identity_err_reauth_required",
  oauth_failed: "login_err_oauth_failed",
  oauth_state_invalid: "login_err_oauth_state",
  oauth_email_unverified: "login_err_oauth_unverified",
  oauth_unavailable: "login_err_oauth_unavailable",
};

interface SettingsNoticeValue {
  linked?: string;
  reauth?: string;
  error?: string;
}

let pendingNotice: SettingsNoticeValue | null = null;

export const Route = createFileRoute("/settings")({
  validateSearch: (search: Record<string, unknown>): SettingsSearch => ({
    section: SECTIONS.find((item) => item.id === search.section && item.id !== "general")?.id,
    linked: typeof search.linked === "string" ? search.linked : undefined,
    reauth: typeof search.reauth === "string" ? search.reauth : undefined,
    error: typeof search.error === "string" ? search.error : undefined,
  }),
  beforeLoad: async ({ context, location, search }) => {
    const me = await meOf(context.queryClient);
    if (!me) throw redirect({ to: "/login", search: { next: location.href }, replace: true });
    if (search.linked !== undefined || search.reauth !== undefined || search.error !== undefined) {
      pendingNotice = { linked: search.linked, reauth: search.reauth, error: search.error };
      throw redirect({ to: "/settings", search: { section: "account" }, replace: true });
    }
    const notice = pendingNotice;
    pendingNotice = null;
    return { notice };
  },
  component: SettingsPage,
});

function SettingsNotice() {
  const t = useT();
  const { notice } = Route.useRouteContext();
  const text =
    notice?.reauth === "ok"
      ? t("identity_notice_reauth")
      : notice?.linked !== undefined && notice.linked !== ""
        ? t("identity_notice_linked", { name: providerLabel(t, notice.linked) })
        : notice?.error !== undefined && notice.error !== ""
          ? t(NOTICE_ERRORS[notice.error] ?? "identity_err_generic")
          : null;
  const failed = notice?.error !== undefined && notice.error !== "";
  const feedback = text === null ? null : failed ? "error" : ("success" as const);
  const lastFeedback = useRef<"success" | "error" | null>(null);
  useLayoutEffect(() => {
    if (feedback === lastFeedback.current) return;
    lastFeedback.current = feedback;
    if (feedback === null) return;
    playFeedback(feedback);
  }, [feedback]);
  if (text === null) return null;
  return (
    <p
      role={failed ? "alert" : "status"}
      className={cn(
        "rounded-lg border px-3.5 py-2.5 text-[13px]",
        failed ? "border-flag text-flag" : "border-line-strong bg-paper-deep/60 text-ink",
      )}
    >
      {text}
    </p>
  );
}

function SettingsPage() {
  const t = useT();
  const { locale } = useI18n();
  const chooseLocale = useChooseLocale();
  const navigate = useNavigate();
  const wanted = Route.useSearch().section ?? "general";
  const me = useQuery(meQueryOptions);
  const visibleSections =
    me.data?.isAnonymous === true ? SECTIONS.filter((item) => item.id !== "keys" && item.id !== "routing") : SECTIONS;
  const section = visibleSections.some((item) => item.id === wanted) ? wanted : "general";
  const current = visibleSections.find((item) => item.id === section) ?? SECTIONS[1];
  const hasOwnHeading = section === "keys" || section === "routing";

  return (
    <div className="min-h-full bg-paper-deep">
      <PageShell>
        <PageHeader title={t("settings_title")} />
        <div className="grid min-w-0 grid-cols-1 gap-section md:grid-cols-[12rem_minmax(0,1fr)]">
          <nav
            aria-label={t("settings_title")}
            className="flex min-w-0 flex-wrap gap-inline md:sticky md:top-section md:flex-col md:self-start"
          >
            {visibleSections.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-section={item.id}
                  aria-current={section === item.id ? "page" : undefined}
                  onClick={() =>
                    void navigate({ to: "/settings", search: item.id === "general" ? {} : { section: item.id } })
                  }
                  className={cn(
                    "touch-target flex max-w-full cursor-pointer items-center gap-inline rounded-lg px-3 py-2 text-left text-[13.5px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember",
                    section === item.id
                      ? "bg-paper font-semibold text-ink shadow-sm"
                      : "text-ink-soft hover:bg-paper/60 hover:text-ink",
                  )}
                >
                  <Icon className="size-4 shrink-0" />
                  {t(item.label)}
                </button>
              );
            })}
          </nav>

          <section
            aria-labelledby={hasOwnHeading ? undefined : "settings-section"}
            className="flex min-w-0 flex-col gap-section"
          >
            {!hasOwnHeading && (
              <h2 id="settings-section" className="text-[17px] font-semibold text-ink">
                {t(current.label)}
              </h2>
            )}
            {section === "account" && (
              <>
                <SettingsNotice />
                <ProfileCard />
                <PasswordCard />
                <LoginMethods />
                <DeleteAccountCard />
              </>
            )}
            {section === "general" && (
              <Card className="flex flex-col gap-stack">
                <p className="font-serif text-[15.5px] text-ink">{t("settings_lang")}</p>
                <div className="grid w-full grid-cols-2 gap-0.5 self-start rounded-lg border border-line-strong bg-paper-deep p-0.5 sm:w-fit sm:grid-cols-4">
                  {LANGS.map(({ code, label }) => (
                    <button
                      type="button"
                      key={code}
                      onClick={() => chooseLocale(code)}
                      className={cn(
                        "touch-target cursor-pointer rounded-lg px-2.5 py-1.5 text-[13px] transition-colors",
                        code === locale ? "bg-ink font-semibold text-paper" : "text-ink-soft hover:text-ink",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </Card>
            )}
            {section === "general" && <ButtonColorCard />}
            {section === "general" && <ViewpointCard />}
            {section === "general" && <SoundCard />}
            {section === "general" && (
              <>
                <Card className="flex flex-col items-start gap-stack">
                  <p className="font-serif text-[15.5px] text-ink">{t("settings_tour_title")}</p>
                  <p className="text-[13px] leading-relaxed text-ink-soft">{t("settings_tour_desc")}</p>
                  <Button variant="outline" onClick={startTour}>
                    {t("settings_tour_replay")}
                  </Button>
                </Card>
                <Card className="flex flex-col items-start gap-stack">
                  <div className="flex flex-wrap items-center gap-inline">
                    <p className="font-serif text-[15.5px] text-ink">{t("settings_changelog_title")}</p>
                    <span className="rounded-full border border-line-strong bg-paper-deep px-2.5 py-0.5 font-mono text-[11.5px] text-ink-soft">
                      v{CURRENT_VERSION}
                    </span>
                  </div>
                  <p className="text-[13px] leading-relaxed text-ink-soft">{t("settings_changelog_desc")}</p>
                  <div className="flex flex-wrap items-center gap-stack">
                    <Button variant="outline" onClick={openChangelog}>
                      {t("settings_changelog_open")}
                    </Button>
                    <a
                      href={releasesPageUrl()}
                      target="_blank"
                      rel="noreferrer"
                      className="touch-target inline-flex items-center gap-inline text-[13px] text-ember underline decoration-ember/40 underline-offset-2 hover:decoration-ember"
                    >
                      {t("changelog_all_releases")}
                      <ExternalLink className="size-3.5" aria-hidden />
                    </a>
                  </div>
                </Card>
              </>
            )}
            {section === "dialogue" && (
              <>
                <ModelCard />
                <VoiceCard />
              </>
            )}
            {section === "keys" && (
              <div className="space-y-stack">
                <ProviderKeys />
                <MonthlyUsageCard />
                <UsageObservation variant="teacher" />
              </div>
            )}
            {section === "routing" && <RoutingGroups />}
          </section>
        </div>
      </PageShell>
    </div>
  );
}

function ButtonColorCard() {
  const t = useT();
  const color = useButtonColor();
  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const groupName = useId();
  const codeId = useId();
  const errorId = useId();
  const choose = (next: ButtonColor) => {
    setButtonColor(next);
    setDraft(null);
    setInvalid(false);
  };
  return (
    <Card className="flex flex-col gap-stack">
      <fieldset className="flex flex-col gap-stack">
        <legend className="mb-stack font-serif text-[15.5px] text-ink">{t("settings_button_color")}</legend>
        <div className="flex flex-wrap gap-inline">
          {BUTTON_COLOR_PRESETS.map((preset) => (
            <label
              key={preset.value}
              className={cn(
                "touch-target flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[13px] text-ink-soft hover:text-ink has-focus-visible:ring-2 has-focus-visible:ring-ink",
                preset.value === color ? "border-ink font-semibold text-ink" : "border-line",
              )}
            >
              <input
                type="radio"
                name={groupName}
                value={preset.value}
                checked={preset.value === color}
                onChange={() => choose(preset.value)}
                className="sr-only"
              />
              <span
                aria-hidden
                className="size-5 border border-line-strong"
                style={{ backgroundColor: preset.value }}
              />
              {t(preset.label)}
            </label>
          ))}
        </div>
      </fieldset>
      <form
        className="flex flex-wrap items-center gap-inline"
        onSubmit={(event) => {
          event.preventDefault();
          const parsed = parseButtonColor(draft ?? color);
          if (parsed) choose(parsed);
          else setInvalid(true);
        }}
      >
        <input
          type="color"
          value={color}
          aria-label={t("settings_button_color_picker")}
          onChange={(event) => {
            const parsed = parseButtonColor(event.target.value);
            if (parsed) choose(parsed);
          }}
          className="touch-target h-9 w-12 cursor-pointer border border-line-strong bg-transparent p-0.5"
        />
        <label htmlFor={codeId} className="sr-only">
          {t("settings_button_color_code")}
        </label>
        <input
          id={codeId}
          value={draft ?? color}
          onChange={(event) => {
            setDraft(event.target.value);
            setInvalid(false);
          }}
          aria-invalid={invalid}
          aria-describedby={invalid ? errorId : undefined}
          placeholder="#c4ae7d · 196, 174, 125"
          spellCheck={false}
          className="h-9 w-48 border border-line-strong bg-paper px-2.5 font-mono text-[13px] text-ink"
        />
        <Button type="submit" variant="outline" size="sm">
          {t("settings_button_color_apply")}
        </Button>
      </form>
      {invalid && (
        <p id={errorId} role="alert" className="text-[12.5px] text-flag">
          {t("settings_button_color_invalid")}
        </p>
      )}
      <p className="text-[13px] leading-relaxed text-ink-soft">{t("settings_button_color_desc")}</p>
    </Card>
  );
}

function ViewpointCard() {
  const { t, locale } = useI18n();
  const me = useQuery(meQueryOptions);
  const userId = me.data?.id;
  const classrooms = useQuery(classroomsOptions(apiLangOf(locale)));
  return (
    <Card className="flex flex-col gap-stack">
      <p className="font-serif text-[15.5px] text-ink">{t("settings_viewpoint")}</p>
      {userId && <ViewpointToggle key={userId} userId={userId} fallback={defaultViewpoint(classrooms.data ?? [])} />}
      <p className="text-[13px] leading-relaxed text-ink-soft">{t("settings_viewpoint_desc")}</p>
    </Card>
  );
}

function ViewpointToggle({ userId, fallback }: { userId: string; fallback: ClassroomsViewpoint }) {
  const t = useT();
  const [chosen, setChosen] = useState<ClassroomsViewpoint | null>(null);
  return (
    <Segmented
      value={chosen ?? readViewpoint(userId) ?? fallback}
      onChange={(next) => {
        writeViewpoint(userId, next);
        setChosen(next);
      }}
      items={VIEWPOINT_ITEMS.map((item) => ({ value: item.value, label: t(item.label) }))}
      label={t("settings_viewpoint")}
    />
  );
}

function ModelCard() {
  const t = useT();
  const { visible } = useCompanion();
  return (
    <Card className="flex flex-col gap-stack">
      <p className="font-serif text-[15.5px] text-ink">{t("settings_model")}</p>
      <div className="flex flex-wrap items-center gap-stack">
        <Switch
          checked={visible}
          onCheckedChange={(next) => companion.setVisible(next)}
          label={t("settings_model_toggle")}
        />
        <span className="text-[13px] text-ink-soft">{visible ? t("settings_model_on") : t("settings_model_off")}</span>
      </div>
      <p className="text-[12px] text-ink-faint">{t("settings_model_hint")}</p>
    </Card>
  );
}

function SoundCard() {
  const t = useT();
  const [enabled, setEnabled] = usePreferenceFlag("uxSound", false);
  const [volume, setVolume] = usePreferenceNumber("uxSoundVolume", 1);
  const percent = Math.round(volume * 100);
  return (
    <Card className="flex flex-col gap-stack">
      <p className="font-serif text-[15.5px] text-ink">{t("settings_sound")}</p>
      <div className="flex flex-wrap items-center gap-stack">
        <Switch checked={enabled} onCheckedChange={setEnabled} label={t("settings_sound_toggle")} />
        <span className="text-[13px] text-ink-soft">{enabled ? t("settings_sound_on") : t("settings_sound_off")}</span>
        <label className={cn("flex min-w-48 flex-1 items-center gap-stack", !enabled && "opacity-40")}>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={percent}
            disabled={!enabled}
            aria-label={t("settings_sound_volume")}
            onChange={(event) => setVolume(Number(event.target.value) / 100)}
            className="touch-target h-1.5 flex-1 cursor-pointer accent-ember disabled:cursor-not-allowed"
          />
          <span className="w-10 shrink-0 text-right font-mono text-[12px] text-ink-faint">{percent}%</span>
        </label>
      </div>
      <p className="text-[12px] text-ink-faint">{t("settings_sound_hint")}</p>
    </Card>
  );
}

type PreviewPhase = "idle" | "loading" | "playing";

function VoiceCard() {
  const t = useT();
  const { muted, volume, voiceStyle } = useCompanion();
  const enabled = !muted;
  const percent = Math.round(volume * 100);
  const Icon = !enabled || percent === 0 ? VolumeX : percent < 50 ? Volume1 : Volume2;
  const [phase, setPhase] = useState<PreviewPhase>("idle");
  const [previewFailed, setPreviewFailed] = useState(false);
  const previewRun = useRef(0);
  useOnUnmount(() => {
    previewRun.current += 1;
    stopSpeech("preview");
  });
  const stopPreview = () => {
    previewRun.current += 1;
    stopSpeech("preview");
    setPhase("idle");
  };
  const togglePreview = () => {
    if (phase !== "idle") {
      stopPreview();
      return;
    }
    setPreviewFailed(false);
    setPhase("loading");
    previewRun.current += 1;
    const run = previewRun.current;
    speak("preview", t("settings_voice_preview_line"), {
      userInitiated: true,
      ignoreMuted: true,
      onStart: () => {
        if (previewRun.current === run) setPhase("playing");
      },
    })
      .then(() => {
        if (previewRun.current !== run) return;
        previewRun.current += 1;
        setPhase("idle");
        setPreviewFailed(false);
      })
      .catch(() => {
        if (previewRun.current !== run) return;
        previewRun.current += 1;
        setPhase("idle");
        setPreviewFailed(true);
      });
  };
  const previewLabel =
    phase === "loading"
      ? t("settings_voice_preview_loading")
      : phase === "playing"
        ? t("settings_voice_preview_stop")
        : t("settings_voice_preview");
  return (
    <Card className="flex flex-col gap-stack">
      <p className="font-serif text-[15.5px] text-ink">{t("settings_voice")}</p>
      <div className="flex flex-wrap items-center gap-stack">
        <Switch
          checked={enabled}
          onCheckedChange={(next) => companion.setMuted(!next)}
          label={t("settings_voice_toggle")}
        />
        <span className="text-[13px] text-ink-soft">{enabled ? t("settings_voice_on") : t("settings_voice_off")}</span>
        <label className={cn("flex min-w-48 flex-1 items-center gap-stack", !enabled && "opacity-40")}>
          <Icon className="size-4 shrink-0 text-ink-soft" aria-hidden />
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={percent}
            disabled={!enabled}
            aria-label={t("settings_voice_volume")}
            onChange={(event) => companion.setVolume(Number(event.target.value) / 100)}
            className="touch-target h-1.5 flex-1 cursor-pointer accent-ember disabled:cursor-not-allowed"
          />
          <span className="w-10 shrink-0 text-right font-mono text-[12px] text-ink-faint">{percent}%</span>
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-stack">
        <span className="text-[13px] text-ink-soft">{t("settings_voice_style")}</span>
        <div className={cn("flex flex-wrap items-center gap-stack", !enabled && "opacity-40")}>
          <Segmented
            label={t("settings_voice_style")}
            value={voiceStyle}
            onChange={(value) => {
              stopPreview();
              setPreviewFailed(false);
              companion.setVoiceStyle(value);
            }}
            items={[
              { value: "elder", label: t("settings_voice_elder") },
              { value: "natural", label: t("settings_voice_natural") },
            ]}
          />
        </div>
        <Button
          size="sm"
          variant="outline"
          aria-label={previewLabel}
          aria-pressed={phase !== "idle"}
          aria-busy={phase === "loading"}
          onClick={togglePreview}
          className="shrink-0"
        >
          {phase === "loading" ? (
            <LoaderCircle className="size-3.5 motion-safe:animate-spin" aria-hidden />
          ) : phase === "playing" ? (
            <Square className="size-3.5" aria-hidden />
          ) : (
            <Play className="size-3.5" aria-hidden />
          )}
          {previewLabel}
        </Button>
      </div>
      {previewFailed && (
        <p role="alert" className="text-[12px] text-flag">
          {t("settings_voice_preview_failed")}
        </p>
      )}
      <p className="text-[12px] text-ink-faint">{t("settings_voice_hint")}</p>
    </Card>
  );
}
