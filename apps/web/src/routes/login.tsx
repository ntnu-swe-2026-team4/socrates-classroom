import { SoundToggleButton } from "@/components/SoundToggleButton";
import { rememberClassroomInvite } from "@/lib/classroomInvite";
import { parseJoinTarget } from "@/lib/joinCode";
import { meOf, meQueryOptions } from "@/api/me";
import { authProvidersOptions, notificationsOptions } from "@/api/queries";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link, createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Megaphone, X } from "lucide-react";
import { ApiError, login, signup, type SignupResult, type User } from "@/api";
import { readNoticeSeenAt, writeNoticeSeenAt } from "@/api/local";
import { StoaField } from "@/components/StoaField";
import { LegalLinks } from "@/components/Legal";
import { BrandMark, cn, Spinner, Truncate } from "@/components/ui";
import { LANGS, LANG_SHORT, useI18n, useT, type MessageKey } from "@/i18n";
import { useChooseLocale } from "@/lib/profile";
import { OAUTH_PROVIDERS, PASSWORD_MAX, PASSWORD_MIN, type ErrorCode, type OAuthProvider } from "@socrates/contract";

type Mode = "login" | "register";

interface LoginSearch {
  mode?: Mode;
  next?: string;
  error?: string;
}

function safeNext(next: string | undefined): string {
  if (!next?.startsWith("/") || next.startsWith("//") || next.includes("\\")) return "/classrooms";
  return next;
}

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): LoginSearch => ({
    mode: search.mode === "register" ? "register" : search.mode === "login" ? "login" : undefined,
    next: typeof search.next === "string" ? search.next : undefined,
    error: typeof search.error === "string" ? search.error : undefined,
  }),
  beforeLoad: async ({ context, search }) => {
    const me = await meOf(context.queryClient);
    if (me) throw redirect({ href: me.isAdmin && !search.next ? "/admin" : safeNext(search.next) });
  },
  component: LoginPage,
});

const ERROR_KEYS: Record<string, MessageKey> = {
  oauth_unavailable: "login_err_oauth_unavailable",
  oauth_failed: "login_err_oauth_failed",
  oauth_state_invalid: "login_err_oauth_state",
  oauth_email_unverified: "login_err_oauth_unverified",
  account_disabled: "login_err_account_disabled",
};

const SUBMIT_ERROR_KEYS: Partial<Record<ErrorCode, MessageKey>> = {
  unauthorized: "login_err_credentials",
  conflict: "login_err_email_taken",
  email_taken: "login_err_email_taken",
  validation: "login_err_validation",
  weak_password: "login_err_weak_password",
  common_password: "login_err_common_password",
  account_disabled: "login_err_account_disabled",
  rate_limited: "login_err_rate_limited",
};

function submitErrorKey(mode: Mode, caught: unknown): MessageKey {
  if (!(caught instanceof ApiError)) return "common_error";
  if (mode === "register" && caught.code === "validation") return "register_err_validation";
  return SUBMIT_ERROR_KEYS[caught.code] ?? "common_error";
}

const PROVIDER_LABELS: Record<OAuthProvider, MessageKey> = {
  google: "login_google",
  facebook: "login_facebook",
};

const RIGHT_COLUMN_PX = 680;
const FLIP_HALF_MS = 260;
const BOX = "border-[1.5px] border-comic-ink";
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember";
const INPUT_HEIGHT = "h-11 lg:short:h-9";
const FORM_GAP = "flex flex-col gap-stack";
const TOS = "flex cursor-pointer items-start gap-2.5 text-[12.5px] leading-relaxed";
const INPUT = cn(
  BOX,
  INPUT_HEIGHT,
  "w-full min-w-0 rounded-none bg-comic-paper px-3 text-[14px] text-comic-ink placeholder:text-comic-graphite/60",
  FOCUS,
);
const LABEL = "flex flex-col gap-1.5 text-[12.5px] font-medium";

interface NoticeToggle {
  open: boolean;
  onToggle: () => void;
}

function NoticeCenter({ open, onToggle }: NoticeToggle) {
  const t = useT();
  const feed = useQuery(notificationsOptions);
  const [seenAt, setSeenAt] = useState(readNoticeSeenAt);
  if (!feed.isSuccess) return null;
  const items = feed.data.items;
  const label = t("login_notice_megaphone");
  const unread = feed.data.unread ?? items.filter((item) => seenAt === null || item.createdAt > seenAt).length;
  const toggle = () => {
    const newest = items.reduce<string | null>(
      (latest, item) => (latest === null || item.createdAt > latest ? item.createdAt : latest),
      null,
    );
    if (!open && newest && newest !== seenAt) {
      writeNoticeSeenAt(newest);
      setSeenAt(newest);
    }
    onToggle();
  };
  return (
    <>
      <button
        type="button"
        aria-hidden
        tabIndex={-1}
        onClick={() => open && onToggle()}
        data-notice-backdrop={open ? "shown" : "hidden"}
        className={cn(
          "fixed inset-0 z-20 cursor-default bg-comic-ground/80 transition-[opacity,visibility] duration-300 ease-[cubic-bezier(0.45,0,0.55,1)] motion-reduce:transition-none lg:hidden",
          open ? "visible opacity-100" : "pointer-events-none invisible opacity-0",
        )}
      />
      <div
        data-notice-center={open ? "open" : "closed"}
        className={cn(
          BOX,
          "absolute top-0 right-0 z-30 overflow-hidden bg-comic-paper transition-[width,height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none lg:hidden",
          open ? "h-[calc(50dvh-1.5rem)] w-full" : "size-12",
        )}
      >
        <button
          type="button"
          aria-label={open ? t("login_notice_close") : items.length > 1 ? `${label} · ${items.length}` : label}
          title={open ? t("login_notice_close") : label}
          aria-expanded={open}
          aria-controls="login-notice-center"
          data-unread={unread}
          onClick={toggle}
          onKeyDown={(event) => {
            if (open && event.key === "Escape") onToggle();
          }}
          className={cn(
            "absolute top-0 right-0 z-10 flex size-11 cursor-pointer items-center justify-center hover:bg-comic-ink hover:text-comic-paper",
            FOCUS,
          )}
        >
          {open ? <X aria-hidden className="size-[18px]" /> : <Megaphone aria-hidden className="size-[18px]" />}
          {!open && unread > 0 && (
            <span
              aria-hidden
              data-notice-dot
              className="anim-notice-blink absolute top-1 right-1 size-2 rounded-full bg-vermilion"
            />
          )}
        </button>
        {open && (
          <section
            id="login-notice-center"
            aria-label={label}
            className="flex h-full flex-col transition-opacity delay-200 duration-200 ease-[cubic-bezier(0.45,0,0.55,1)] starting:opacity-0 motion-reduce:transition-none"
          >
            <h2 className="flex h-11 shrink-0 items-center border-b-2 border-dotted border-comic-ink px-3.5 pr-12 font-dot text-[13px]">
              <Truncate text={label} kind="title" className="min-w-0" />
            </h2>
            {items.length ? (
              <ul className="min-h-0 flex-1 overflow-y-auto px-3.5 py-2 text-[13px]">
                {items.map((item) => (
                  <li key={item.id} className="border-comic-ink/20 py-2 not-last:border-b">
                    <p className="font-medium">{item.title}</p>
                    {item.body && <p className="mt-0.5 whitespace-pre-line text-comic-soft">{item.body}</p>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-3.5 py-3 text-[13px] text-comic-soft">{t("notify_empty")}</p>
            )}
          </section>
        )}
      </div>
    </>
  );
}

function NoticeBar({ open, onToggle }: NoticeToggle) {
  const t = useT();
  const feed = useQuery(notificationsOptions);
  const items = feed.data?.items ?? [];
  const latest = items[0];
  if (!feed.isSuccess) return null;
  return (
    <div className={cn(BOX, "flex min-h-0 flex-col bg-comic-paper text-[12.5px]", !latest && "max-lg:hidden")}>
      <div className="flex shrink-0 items-center gap-2.5 px-3.5 py-2.5 max-lg:justify-center">
        <span className={cn("flex shrink-0 font-dot", latest && "max-w-1/3")}>
          <Truncate text={t("notify_board")} kind="title" className="min-w-0" />
          <span className="shrink-0 whitespace-pre"> ·</span>
        </span>
        {latest ? (
          <>
            <span className="min-w-0 truncate lg:flex-1">
              <Truncate text={latest.title} kind="title" />
            </span>
            {items.length > 1 && (
              <button
                type="button"
                aria-expanded={open}
                aria-controls="login-notice-list"
                onClick={onToggle}
                className={cn("shrink-0 cursor-pointer text-comic-soft underline max-lg:hidden", FOCUS)}
              >
                {open ? t("login_notice_less") : `${t("login_notice_all")} →`}
              </button>
            )}
          </>
        ) : (
          <span className="text-comic-soft lg:flex-1">{t("notify_empty")}</span>
        )}
      </div>
      {items.length > 1 && (
        <div
          data-notice-list={open ? "open" : "closed"}
          className={cn(
            "grid min-h-0 overflow-hidden transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none max-lg:hidden",
            open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
          )}
        >
          <div className="flex min-h-0 flex-col overflow-hidden">
            <ul
              id="login-notice-list"
              className={cn(
                "max-h-56 min-h-0 overflow-y-auto border-t-2 border-dotted border-comic-ink px-3.5 py-2 transition-[opacity,visibility] ease-[cubic-bezier(0.45,0,0.55,1)] motion-reduce:transition-none",
                open ? "visible opacity-100 delay-200 duration-200" : "invisible opacity-0 duration-0",
              )}
            >
              {items.slice(1).map((item) => (
                <li key={item.id} className="py-1.5">
                  <p className="font-medium">{item.title}</p>
                  {item.body && <p className="line-clamp-2 text-comic-soft">{item.body}</p>}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

function LoginPage() {
  const t = useT();
  const { locale } = useI18n();
  const chooseLocale = useChooseLocale();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const search = Route.useSearch();
  const next = safeNext(search.next);
  const [mode, setMode] = useState<Mode>(search.mode ?? "login");
  const [busy, setBusy] = useState(false);
  const [joinCode, setJoinCode] = useState("");
  const [errorKey, setErrorKey] = useState<MessageKey | null>(
    search.error && ERROR_KEYS[search.error] ? (ERROR_KEYS[search.error] ?? null) : null,
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [tos, setTos] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [flipping, setFlipping] = useState(false);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const toggleNotice = () => setNoticeOpen((value) => !value);
  const [centerOpen, setCenterOpen] = useState(false);
  const providers = useQuery(authProvidersOptions);
  const me = useQuery({ ...meQueryOptions, enabled: false });

  async function run(action: () => Promise<User | SignupResult>) {
    if (busy) return;
    setErrorKey(null);
    setBusy(true);
    try {
      const resolved = await action();
      const classroomId = "classroomId" in resolved ? resolved.classroomId : null;
      queryClient.setQueryData(meQueryOptions.queryKey, resolved);
      const fallback = resolved.isAdmin && !search.next ? "/admin" : next;
      await navigate({ href: classroomId && !search.next ? `/classrooms/${classroomId}` : fallback });
    } catch (caught) {
      setErrorKey(submitErrorKey(mode, caught));
    } finally {
      setBusy(false);
    }
  }

  function flipMode() {
    if (flipping) return;
    const target: Mode = mode === "login" ? "register" : "login";
    const swap = () => {
      setMode(target);
      setErrorKey(null);
    };
    const card = cardRef.current;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    if (!card || still || typeof card.animate !== "function") {
      swap();
      return;
    }
    setFlipping(true);
    const half = { duration: FLIP_HALF_MS, fill: "forwards" } as const;
    card
      .animate([{ transform: "rotateY(0deg)" }, { transform: "rotateY(90deg)" }], { ...half, easing: "ease-in" })
      .finished.then(() => {
        flushSync(swap);
        return card.animate([{ transform: "rotateY(-90deg)" }, { transform: "rotateY(0deg)" }], {
          ...half,
          easing: "ease-out",
        }).finished;
      })
      .then((animation) => animation.cancel())
      .finally(() => setFlipping(false));
  }

  function goBack() {
    if (window.history.length > 1) window.history.back();
    else void navigate({ to: "/classrooms" });
  }

  const formReady =
    email.trim() &&
    password.length >= (mode === "login" ? 8 : PASSWORD_MIN) &&
    (mode === "login" || (name.trim() && tos)) &&
    !busy;

  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-hidden bg-comic-ground font-sans text-comic-ink [color-scheme:light] lg:grid lg:min-h-[max(100dvh,640px)] lg:grid-cols-[minmax(0,1fr)_minmax(600px,58%)] lg:overflow-clip">
      <StoaField reserve={RIGHT_COLUMN_PX} className="opacity-35 max-lg:hidden" />

      <section className="relative flex min-w-0 flex-col gap-section px-gutter pt-section lg:gap-10 lg:sticky lg:top-0 lg:h-dvh lg:min-h-[640px] lg:self-start lg:px-16 lg:pt-14">
        <div className="relative flex flex-wrap items-center gap-inline max-lg:has-[[data-notice-center]]:pr-14">
          <Link
            to="/"
            aria-label={`${t("brand_name")} · ${t("login_back_to_story")}`}
            title={t("login_back_to_story")}
            className={cn(BOX, "inline-flex h-11 items-center bg-comic-paper", FOCUS)}
          >
            <BrandMark className="h-full w-10 border-r-[1.5px] border-comic-ink" />
            <span className="pr-3.5 pl-3 text-[13px] font-bold tracking-[0.3em] uppercase max-sm:hidden">
              {t("brand_name")}
            </span>
          </Link>
          <fieldset className={cn(BOX, "m-0 flex min-w-0 flex-wrap p-0")}>
            <legend className="sr-only">{t("settings_lang")}</legend>
            {LANGS.map(({ code, short }) => (
              <button
                key={code}
                type="button"
                lang={code}
                aria-label={`${LANGS.find((lang) => lang.code === code)?.label} · ${LANG_SHORT[code]}`}
                aria-pressed={locale === code}
                onClick={() => chooseLocale(code)}
                className={cn(
                  "touch-target h-10 cursor-pointer px-2 text-[12.5px] [button+&]:border-l-[1.5px] [button+&]:border-comic-ink",
                  locale === code ? "bg-comic-ink font-bold text-comic-paper" : "bg-comic-paper hover:bg-comic-ground",
                  FOCUS,
                )}
              >
                {short}
              </button>
            ))}
          </fieldset>
          <SoundToggleButton />
          <NoticeCenter open={centerOpen} onToggle={() => setCenterOpen((value) => !value)} />
          {me.data && (
            <button
              type="button"
              onClick={goBack}
              className={cn(
                BOX,
                "flex h-10 cursor-pointer items-center gap-1.5 bg-comic-paper px-3 text-[12.5px] hover:bg-comic-ink hover:text-comic-paper",
                FOCUS,
              )}
            >
              <ArrowLeft className="size-3.5" />
              {t("common_back")}
            </button>
          )}
        </div>

        <div className="flex w-full max-w-[calc(35rem-2*var(--spacing-gutter))] flex-col gap-stack max-lg:mx-auto lg:mt-auto lg:mb-16 lg:min-h-0 lg:max-w-[520px]">
          <NoticeBar open={noticeOpen} onToggle={toggleNotice} />
          <div className="shrink-0 py-2 lg:border-[1.5px] lg:border-comic-ink lg:bg-comic-paper/85 lg:px-7 lg:py-6">
            <h1 className="font-serif text-[32px] leading-[1.2] font-black tracking-[-0.01em] whitespace-pre-line lg:text-[44px]">
              {t("login_hero_title")}
            </h1>
            <p className="mt-4 text-end font-dot text-[14px] tracking-[0.12em] text-comic-soft lg:text-[15px]">
              <span aria-hidden>· · · </span>
              {t("login_hero_tagline")}
            </p>
          </div>
        </div>
      </section>

      <section className="relative mx-auto flex w-full max-w-[560px] flex-col justify-center gap-section px-gutter py-section lg:mx-0 lg:max-w-none lg:px-12 lg:py-12 lg:short:py-stack lg:*:mx-auto lg:*:w-full lg:*:max-w-[460px]">
        <div className="[perspective:1600px]">
          <div ref={cardRef} className={cn(BOX, "bg-comic-paper p-card")}>
            <div className="flex flex-wrap items-center justify-between gap-stack">
              <h2 className="grid min-w-0 font-serif text-[28px] leading-tight font-black lg:short:text-[24px]">
                {(["login", "register"] as const).map((value) => (
                  <span
                    key={value}
                    aria-hidden={mode !== value}
                    className={cn("col-start-1 row-start-1", mode !== value && "invisible")}
                  >
                    {value === "login" ? t("login_title") : t("register_title")}
                  </span>
                ))}
              </h2>
              <button
                type="button"
                data-mode-switch={mode}
                aria-busy={flipping}
                onClick={flipMode}
                className={cn(
                  BOX,
                  "touch-target max-w-full cursor-pointer bg-comic-paper px-3.5 py-1.5 text-center text-[13px] wrap-anywhere hover:bg-ht-accent",
                  FOCUS,
                )}
              >
                {mode === "login" ? t("login_switch_to_register") : t("login_switch_to_login")}
              </button>
            </div>
            <p className="mt-1.5 mb-stack text-[13px] text-comic-soft">{t("login_hint")}</p>

            <div className="grid grid-cols-1 gap-inline lg:short:grid-cols-2">
              {OAUTH_PROVIDERS.map((id) => {
                const enabled = providers.data?.providers.includes(id) ?? false;
                const label = t(PROVIDER_LABELS[id]);
                const body = (
                  <>
                    <i aria-hidden className="size-2 shrink-0 rounded-full bg-current" />
                    <span data-provider-label className="min-w-0 truncate">
                      <Truncate text={label} kind="body" />
                    </span>
                  </>
                );
                const base = cn(
                  BOX,
                  "touch-target flex h-10 min-w-0 items-center gap-inline bg-comic-paper px-3.5 text-[13.5px] lg:short:px-2.5 lg:short:text-[12.5px]",
                );
                return enabled ? (
                  <a
                    key={id}
                    href={`/api/auth/oauth/${id}/start`}
                    onClick={() => rememberClassroomInvite(next)}
                    aria-label={label}
                    className={cn(base, "hover:bg-comic-ink hover:text-comic-paper", FOCUS)}
                  >
                    {body}
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled
                    key={id}
                    aria-label={`${label} · ${t("login_provider_off")}`}
                    title={t("login_provider_off")}
                    className={cn(base, "cursor-not-allowed border-dashed text-comic-graphite/70")}
                  >
                    {body}
                  </button>
                );
              })}
            </div>

            <div className="my-stack flex items-center gap-inline text-[12px] text-comic-soft">
              <span className="flex-1 border-t-2 border-dotted border-comic-ink" />
              {t("login_or")}
              <span className="flex-1 border-t-2 border-dotted border-comic-ink" />
            </div>

            <form
              className={FORM_GAP}
              onSubmit={(event) => {
                event.preventDefault();
                if (!formReady) return;
                void run(() =>
                  mode === "login"
                    ? login(email.trim(), password)
                    : signup({ name: name.trim(), email: email.trim(), password, tosAccepted: tos }),
                );
              }}
            >
              {mode === "register" && (
                <label className={LABEL}>
                  {t("register_name")}
                  <input
                    type="text"
                    autoComplete="name"
                    maxLength={80}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    required
                    className={INPUT}
                  />
                </label>
              )}
              <label className={LABEL}>
                {t("login_email")}
                <input
                  type="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  className={INPUT}
                />
              </label>
              <label className={LABEL} htmlFor="login-password">
                {t("login_password")}
              </label>
              <span className="relative block">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  minLength={mode === "login" ? 8 : PASSWORD_MIN}
                  aria-describedby={mode === "register" ? "login-password-hint" : undefined}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  className={cn(INPUT, "pr-16")}
                />
                <button
                  type="button"
                  aria-pressed={showPassword}
                  aria-controls="login-password"
                  onClick={() => setShowPassword((value) => !value)}
                  className={cn("absolute inset-y-0 right-0 min-w-11 cursor-pointer px-2 text-[12px] underline", FOCUS)}
                >
                  {showPassword ? t("password_hide") : t("password_show")}
                </button>
              </span>
              {mode === "register" && (
                <p id="login-password-hint" className="text-[12px] text-comic-soft">
                  {t("password_length_hint", { min: PASSWORD_MIN, max: PASSWORD_MAX })}
                </p>
              )}
              {mode === "register" ? (
                <label className={TOS}>
                  <input
                    type="checkbox"
                    checked={tos}
                    onChange={(event) => setTos(event.target.checked)}
                    className={cn("mt-1 size-4 shrink-0 cursor-pointer accent-comic-ink", FOCUS)}
                  />
                  {t("join_tos")}
                </label>
              ) : (
                <div className="relative">
                  <div aria-hidden className={cn(FORM_GAP, "invisible")}>
                    <span className={LABEL}>
                      {t("register_name")}
                      <span className={INPUT_HEIGHT} />
                    </span>
                    <span className={TOS}>
                      <span className="size-4 shrink-0" />
                      {t("join_tos")}
                    </span>
                  </div>
                  <Link
                    to="/forgot-password"
                    className={cn(
                      "touch-target absolute top-0 right-0 inline-flex items-center text-[12.5px] underline underline-offset-4",
                      FOCUS,
                    )}
                  >
                    {t("login_forgot")}
                  </Link>
                </div>
              )}
              {errorKey && (
                <p role="alert" className="text-[12.5px] text-ember">
                  {t(errorKey)}
                </p>
              )}
              <button
                type="submit"
                disabled={!formReady}
                aria-busy={busy}
                className={cn(
                  BOX,
                  "comic-sink flex h-[46px] cursor-pointer items-center justify-between bg-ht-accent px-4.5 text-[15px] font-bold disabled:cursor-not-allowed disabled:opacity-55",
                  FOCUS,
                )}
              >
                {mode === "login" ? t("login_title") : t("register_submit")}
                {busy ? (
                  <Spinner />
                ) : (
                  <span aria-hidden className="font-dot tracking-[0.2em]">
                    ● ● ●
                  </span>
                )}
              </button>
              <LegalLinks
                className="text-[12px] leading-relaxed text-comic-soft"
                linkClassName="text-comic-ink underline underline-offset-4 hover:text-comic-graphite"
              />
            </form>
            <div className="mt-stack border-t-2 border-dotted border-comic-ink pt-stack">
              <p className="text-[13px] font-bold text-comic-ink">{t("guest_login_alt")}</p>
              <p className="mt-1 text-[12px] leading-relaxed text-comic-soft">{t("guest_try_sub")}</p>
              <Link
                to="/try"
                className={cn(
                  BOX,
                  "touch-target mt-inline flex h-10 w-full items-center justify-between bg-comic-paper px-3.5 text-[13.5px] font-bold text-comic-ink hover:bg-comic-ink hover:text-comic-paper",
                  FOCUS,
                )}
              >
                <span className="min-w-0 truncate">
                  <Truncate text={t("guest_try_cta")} kind="title" />
                </span>
                <span aria-hidden className="shrink-0 pl-inline">
                  →
                </span>
              </Link>
            </div>
          </div>
        </div>

        <form
          className="border-[1.5px] border-dashed border-comic-ink bg-comic-paper/75 p-card"
          onSubmit={(event) => {
            event.preventDefault();
            const target = parseJoinTarget(joinCode);
            if (target) void navigate(target);
          }}
        >
          <label htmlFor="join-code" className="block text-[13px] font-bold">
            {t("login_have_code")}
          </label>
          <div className="mt-inline flex gap-inline">
            <input
              id="join-code"
              value={joinCode}
              autoCapitalize="none"
              autoComplete="off"
              placeholder={t("login_code_placeholder")}
              onChange={(event) => setJoinCode(event.target.value)}
              className={cn(INPUT, "font-dot tracking-[0.3em]")}
            />
            <button
              type="submit"
              disabled={!joinCode.trim()}
              className={cn(
                BOX,
                "comic-sink shrink-0 cursor-pointer bg-comic-ink px-4.5 text-[14px] font-bold text-comic-paper disabled:cursor-not-allowed disabled:opacity-55",
                FOCUS,
              )}
            >
              {t("login_code_go")}
            </button>
          </div>
          <p className="mt-2 text-[12px] leading-[1.7] text-comic-soft">{t("login_guest_hint")}</p>
        </form>
      </section>
    </div>
  );
}
