import { Component, Suspense, lazy, useRef, useState, type ReactNode } from "react";
import { backgroundTasksOptions, classroomsScopeOptions, termHistoryOptions } from "@/api/queries";
import { useAccountSheetRequest } from "@/lib/accountSheet";
import { ProfileAvatar } from "@/components/ProfileCard";
import { AVATAR_CLASS, adoptAccountLocale, useProfile } from "@/lib/profile";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  BookMarked,
  BookOpen,
  ChartNoAxesColumn,
  Clock,
  GraduationCap,
  LogIn,
  LogOut,
  Menu,
  MessageCircle,
  Moon,
  MoreHorizontal,
  Presentation,
  Settings,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
} from "lucide-react";
import { client, logout as sessionLogout, type User } from "@/api";
import { emailVerifyTargetOptions, meQueryOptions, preferencesQueryOptions, profileQueryOptions } from "@/api/me";
import { SESSION_SIGNAL_KEY } from "@/api/session";
import { AUTH_BOX, AUTH_FOCUS, AuthPage } from "@/components/AuthPage";
import { NotificationDialog, useNotificationFeed } from "@/components/Notifications";
import { USER_GUIDE_REL, USER_GUIDE_URL } from "@/components/UserGuideLink";
import { OnboardingTour, TOUR_RAIL_ATTR } from "@/components/OnboardingTour";
import { HoverPopoverPanel, Initial, POPUP_SURFACE, TrapDialog, cn, useHoverPopover, Truncate } from "@/components/ui";
import { useDomEvent } from "@/hooks/useSubscription";
import { useSound } from "@/hooks/useSound";
import { SoundToggleButton } from "@/components/SoundToggleButton";
import { ADMIN_SECTIONS } from "@/lib/adminSections";
import { backgroundTaskBadge, type BackgroundTaskBadgeState, useSeenTaskKeys } from "@/lib/backgroundTasksSeen";
import { isSoundName, playSound, resumeDesiredBgm, stopAllSounds } from "@/lib/sound";
import { useI18n, type MessageKey } from "@/i18n";
import {
  CURRENT_VERSION,
  dismissChangelog,
  openChangelog,
  seedChangelogBaseline,
  useChangelogModal,
} from "@/lib/changelog";
import { adoptAccountPreferences } from "@/lib/accountPreferences";
import { tourRequested, useTourActive } from "@/lib/tour";
import { writeViewpoint } from "@/lib/viewpoint";
import { toggleTheme, useTheme } from "@/theme";

const SocratesCompanion = lazy(() =>
  import("@/components/SocratesCompanion").then((module) => ({ default: module.SocratesCompanion })),
);
const ChangelogDialog = lazy(() =>
  import("@/components/ChangelogDialog").then((module) => ({ default: module.ChangelogDialog })),
);

export class LazyBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state: { failed: boolean } = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}

export function ChangelogHost({ userId, tourActive }: { userId: string; tourActive: boolean }) {
  const state = useChangelogModal(userId, tourActive);
  return (
    <>
      <span
        aria-hidden
        className="hidden"
        ref={(node) => {
          if (node) seedChangelogBaseline(userId);
        }}
      />
      {state.open && (
        <LazyBoundary>
          <Suspense fallback={null}>
            <ChangelogDialog
              key={`${state.mode}-${state.releases.map((release) => release.version).join(",")}`}
              mode={state.mode}
              releases={state.releases}
              hasMoreHistory={state.hasMoreHistory}
              onClose={() => dismissChangelog(userId)}
            />
          </Suspense>
        </LazyBoundary>
      )}
    </>
  );
}

const BARE_ROUTES = [
  /^\/$/,
  /^\/login\/?$/,
  /^\/privacy\/?$/,
  /^\/terms\/?$/,
  /^\/(verify-email|forgot-password|reset-password)\/?$/,
];

const RAIL_FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember";
const NAV_BTN = cn(
  "comic-sink flex w-[76px] cursor-pointer flex-col items-center gap-1 border-[1.5px] border-transparent py-2.25 text-[11.5px] text-ht-soft hover:border-ht-line hover:bg-ht-hover hover:text-ht-ink",
  RAIL_FOCUS,
);
const NAV_ACTIVE =
  "border-ht-accent-line bg-ht-accent font-bold text-ht-on-accent hover:bg-ht-accent hover:text-ht-on-accent";
const RAIL_SQUARE_BTN = cn(
  "comic-sink touch-target flex size-10 cursor-pointer items-center justify-center rounded-none border-[1.5px] border-ht-line bg-ht-surface text-ht-ink hover:border-ht-line hover:bg-ht-hover hover:text-ht-ink",
  RAIL_FOCUS,
);
const POPUP_ITEM =
  "touch-target flex w-full cursor-pointer items-center gap-2.5 px-2.5 py-2 text-left text-[13.5px] text-ink transition-colors hover:bg-paper-deep focus-visible:outline-2 focus-visible:outline-ember";

type RailRole = "student" | "teacher" | "admin";

const ROLE_OPTIONS: ReadonlyArray<{ role: RailRole; label: MessageKey; adminOnly?: boolean }> = [
  { role: "student", label: "rail_role_student" },
  { role: "teacher", label: "rail_role_teacher" },
  { role: "admin", label: "rail_role_admin", adminOnly: true },
];

function roleForLocation(pathname: string, classroomsView: string | undefined, isAdmin: boolean): RailRole {
  if (isAdmin && pathname.startsWith("/admin")) return "admin";
  if (pathname.startsWith("/topics")) return "teacher";
  if ((pathname === "/classrooms" && classroomsView === "teaching") || pathname.startsWith("/t/")) return "teacher";
  return "student";
}

function TaskBadgeDot({ state, className }: { state: BackgroundTaskBadgeState; className?: string }) {
  if (!state) return null;
  return (
    <span
      aria-hidden
      className={cn(
        "absolute size-2.5 rounded-full border-2 border-ht-surface",
        state === "unseen" ? "bg-moss" : "bg-flag",
        className,
      )}
    />
  );
}

const BASE_THEME_ROUTES = [/^\/data-deletion\/?$/];

function useSessionSync() {
  const queryClient = useQueryClient();
  const checking = useRef(false);
  const check = async (force = false) => {
    if (checking.current || (!force && document.visibilityState !== "visible")) return;
    const before = queryClient.getQueryData<User | null>(meQueryOptions.queryKey);
    if (before === undefined) return;
    checking.current = true;
    try {
      const now = await client.me.get();
      if ((now?.id ?? null) !== (before?.id ?? null)) {
        window.location.reload();
        return;
      }
      if (now && before && userDiverged(before, now)) {
        queryClient.setQueryData(meQueryOptions.queryKey, now);
        if (now.isAdmin !== before.isAdmin) {
          await queryClient.invalidateQueries({ queryKey: classroomsScopeOptions.queryKey });
        }
      }
    } catch {
      return;
    } finally {
      checking.current = false;
    }
  };
  useDomEvent(window, "focus", () => void check());
  useDomEvent(document, "visibilitychange", () => void check());
  useDomEvent(window, "storage", (event: StorageEvent) => {
    if (event.key === SESSION_SIGNAL_KEY) void check(true);
  });
}

function userDiverged(before: User, now: User): boolean {
  return before.isAdmin !== now.isAdmin || before.emailVerified !== now.emailVerified || before.name !== now.name;
}

function RouteProgress() {
  const pending = useRouterState({ select: (state) => state.status === "pending" });
  if (!pending) return null;
  return <div aria-hidden data-route-progress="true" className="route-progress" />;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  useSessionSync();

  useDomEvent(
    document,
    "click",
    (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      const clickable = target?.closest("button, [role='button'], a[href]");
      if (!clickable) return;
      if (clickable.closest("[data-sound-toggle], [data-no-click-sound]")) return;
      const namedHost = clickable.closest("[data-click-sound]");
      const named = namedHost instanceof HTMLElement ? namedHost.dataset.clickSound : undefined;
      if (named && isSoundName(named)) {
        playSound(named);
        return;
      }
      playSound("click");
    },
    true,
  );

  if (BARE_ROUTES.some((re) => re.test(pathname))) {
    return (
      <>
        {children}
        <RouteProgress />
        {pathname === "/" && (
          <SoundToggleButton className={cn(RAIL_SQUARE_BTN, "fixed right-gutter bottom-gutter z-50")} />
        )}
      </>
    );
  }
  return <RailShell pathname={pathname}>{children}</RailShell>;
}

function VerifyGate() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [resent, setResent] = useState(false);
  const [failed, setFailed] = useState(false);
  const resend = useMutation({
    mutationFn: () => client.auth.emailVerifyResend(),
    onSuccess: () => {
      setFailed(false);
      setResent(true);
    },
    onError: () => setFailed(true),
  });
  const logout = useMutation({
    mutationFn: () => sessionLogout(),
    onSuccess: async () => {
      queryClient.clear();
      queryClient.setQueryData(meQueryOptions.queryKey, null);
      await navigate({ to: "/" });
    },
  });
  const target = useQuery(emailVerifyTargetOptions);
  const email = target.data?.email ?? null;
  return (
    <AuthPage>
      <h1 className="font-serif text-[28px] leading-tight font-black">{t("verify_gate_title")}</h1>
      {email && (
        <div className={cn(AUTH_BOX, "mt-4 bg-comic-paper px-3.5 py-2.5")}>
          <p className="text-[12px] text-comic-soft">{t("verify_gate_email_to")}</p>
          <p className="mt-0.5 min-w-0 font-dot text-[14px] wrap-anywhere">{email}</p>
        </div>
      )}
      <p className="mt-3 text-[13px] leading-relaxed text-comic-soft">{t("verify_gate_hint")}</p>
      {email && <p className="mt-2 text-[13px] leading-relaxed text-comic-soft">{t("verify_gate_wrong_email")}</p>}
      {failed && (
        <p role="alert" className="mt-2 text-[13px] leading-relaxed text-ember">
          {t("verify_gate_failed")}
        </p>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => resend.mutate()}
          disabled={resend.isPending}
          aria-busy={resend.isPending}
          className={cn(
            AUTH_BOX,
            AUTH_FOCUS,
            "comic-sink cursor-pointer bg-vermilion px-4.5 py-2.5 text-[14px] font-bold text-comic-paper disabled:cursor-not-allowed disabled:opacity-55",
          )}
        >
          {resent ? t("verify_gate_sent") : t("verify_gate_resend")}
        </button>
        <button
          type="button"
          onClick={() => logout.mutate()}
          disabled={logout.isPending}
          className={cn(
            AUTH_FOCUS,
            "cursor-pointer text-[13px] text-comic-soft underline underline-offset-4 hover:text-comic-ink disabled:cursor-not-allowed disabled:opacity-55",
          )}
        >
          {t("verify_gate_logout")}
        </button>
      </div>
    </AuthPage>
  );
}

function RailShell({ pathname, children }: { pathname: string; children: React.ReactNode }) {
  const { t } = useI18n();
  const theme = useTheme();
  const { enabled: soundEnabled, setEnabled: setSoundEnabled } = useSound();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const account = useHoverPopover();
  const classroomsView = useRouterState({
    select: (state) => {
      const search: unknown = state.location.search;
      if (state.location.pathname !== "/classrooms" || typeof search !== "object" || search === null) return undefined;
      return "view" in search && typeof search.view === "string" ? search.view : undefined;
    },
  });
  const adminTab = useRouterState({
    select: (state) => {
      const search: unknown = state.location.search;
      if (state.location.pathname !== "/admin" || typeof search !== "object" || search === null) return undefined;
      return "tab" in search && typeof search.tab === "string" ? search.tab : undefined;
    },
  });

  const me = useQuery(meQueryOptions);
  const isAdmin = Boolean(me.data?.isAdmin);
  const seenTasks = useSeenTaskKeys(me.data?.id);
  const backgroundTasks = useQuery({ ...backgroundTasksOptions(), enabled: Boolean(me.data) });
  const taskBadge = backgroundTaskBadge(backgroundTasks.data ?? [], seenTasks);
  const taskBadgeKey = taskBadge === "unseen" ? "bg_tasks_unseen" : taskBadge === "running" ? "bg_tasks_running" : null;
  const notifications = useNotificationFeed(me.data?.id);
  const profile = useProfile(me.data);
  const accountProfile = useQuery({ ...profileQueryOptions, enabled: Boolean(me.data) });
  const logout = useMutation({
    mutationFn: () => sessionLogout(),
    onSuccess: async () => {
      account.close();
      setNotificationsOpen(false);
      queryClient.clear();
      queryClient.setQueryData(meQueryOptions.queryKey, null);
      await navigate({ to: "/" });
    },
  });

  const accountRequest = useAccountSheetRequest();
  const [prevAccountRequest, setPrevAccountRequest] = useState(accountRequest);
  if (accountRequest !== prevAccountRequest) {
    setPrevAccountRequest(accountRequest);
    account.pin();
  }

  const locationKey = `${pathname}|${classroomsView ?? ""}|${adminTab ?? ""}`;
  const [prevLocationKey, setPrevLocationKey] = useState(locationKey);
  if (locationKey !== prevLocationKey) {
    setPrevLocationKey(locationKey);
    setDrawerOpen(false);
    account.close();
    setNotificationsOpen(false);
  }

  const accountPreferences = useQuery({ ...preferencesQueryOptions(me.data?.id ?? ""), enabled: Boolean(me.data) });
  const preferencesReady = Boolean(me.data) && accountPreferences.status !== "pending";
  const gateRequired = Boolean(me.data && !me.data.emailVerified);
  const tourWants = useTourActive(preferencesReady ? me.data?.id : undefined);
  const touring = tourWants && (!accountPreferences.data?.tourSeen || tourRequested()) && !gateRequired;

  const halftone = !BASE_THEME_ROUTES.some((re) => re.test(pathname));
  const visibleRoles = ROLE_OPTIONS.filter((option) => !option.adminOnly || isAdmin);
  const railRole: RailRole = touring ? "student" : roleForLocation(pathname, classroomsView, isAdmin);
  const enrolledActive =
    (pathname === "/classrooms" && classroomsView !== "teaching") ||
    pathname.startsWith("/join") ||
    pathname.startsWith("/dialogue");
  const teachingActive = (pathname === "/classrooms" && classroomsView === "teaching") || pathname.startsWith("/t/");
  const reportsActive = pathname.startsWith("/reports") || pathname.startsWith("/report/");
  const chatActive = pathname.startsWith("/chat");
  const topicsActive = pathname.startsWith("/topics");
  const currentAdminTab = adminTab ?? "overview";

  const selectRole = (role: RailRole) => {
    if (role === "student") {
      if (me.data) writeViewpoint(me.data.id, "enrolled");
      void navigate({ to: "/classrooms", search: { view: "enrolled" } });
    } else if (role === "teacher") {
      if (me.data) writeViewpoint(me.data.id, "teaching");
      void navigate({ to: "/classrooms", search: { view: "teaching" } });
    } else if (isAdmin) {
      void navigate({ to: "/admin", search: {} });
    }
  };

  const toggleSound = () => {
    if (!soundEnabled) {
      setSoundEnabled(true);
      playSound("toggleOn");
      resumeDesiredBgm();
    } else {
      playSound("toggleOff", 0.5, { survivesStopAll: true });
      setSoundEnabled(false);
      stopAllSounds();
    }
  };

  const rail = () => (
    <nav className="flex h-full w-[88px] flex-col items-center overflow-x-hidden overflow-y-auto border-r-[1.5px] border-ht-line bg-ht-surface py-4 font-comic-sans">
      <Link
        to="/classrooms"
        aria-label={t("brand_name")}
        className={cn(
          "flex size-11 shrink-0 items-center justify-center bg-ht-solid font-comic-serif text-[21px] font-black text-ht-on-solid",
          RAIL_FOCUS,
        )}
      >
        {t("app_mark")}
      </Link>
      <span aria-hidden className="mt-1.5 font-dot text-[10px] tracking-[0.25em] text-ht-ink uppercase">
        {t("brand_name")}
      </span>
      <i aria-hidden className="my-3.5 block w-11 shrink-0 border-t-2 border-dotted border-ht-dotted" />

      {me.data ? (
        <>
          <fieldset
            aria-label={t("rail_role_label")}
            className="mb-3 flex w-[76px] shrink-0 flex-col gap-0.5 border-[1.5px] border-ht-line bg-ht-surface p-0.5"
          >
            {visibleRoles.map((option) => {
              const pressed = railRole === option.role;
              return (
                <button
                  key={option.role}
                  type="button"
                  data-rail-role={option.role}
                  aria-pressed={pressed}
                  onClick={() => selectRole(option.role)}
                  className={cn(
                    "touch-target min-h-11 w-full cursor-pointer py-1 text-center text-[11px] leading-tight transition-colors",
                    RAIL_FOCUS,
                    pressed
                      ? "bg-ht-solid font-bold text-ht-on-solid"
                      : "text-ht-soft hover:bg-ht-hover hover:text-ht-ink",
                  )}
                >
                  {t(option.label)}
                </button>
              );
            })}
          </fieldset>

          <div className="flex flex-col items-center gap-1.5">
            {railRole === "student" && (
              <>
                <Link
                  to="/classrooms"
                  search={{ view: "enrolled" }}
                  onClick={() => {
                    if (me.data) writeViewpoint(me.data.id, "enrolled");
                  }}
                  data-tour="classrooms"
                  data-menu="enrolled"
                  aria-current={enrolledActive ? "page" : undefined}
                  className={cn(NAV_BTN, enrolledActive && NAV_ACTIVE)}
                >
                  <BookOpen className="size-[19px]" />
                  <span className="max-w-full text-center leading-tight wrap-anywhere">
                    {t("nav_classrooms_enrolled")}
                  </span>
                </Link>
                <Link
                  to="/reports"
                  data-tour="reports"
                  data-rail="reports"
                  aria-current={reportsActive ? "page" : undefined}
                  className={cn(NAV_BTN, reportsActive && NAV_ACTIVE)}
                >
                  <ChartNoAxesColumn className="size-[19px]" />
                  <span className="max-w-full text-center leading-tight wrap-anywhere">{t("room_my_reports")}</span>
                </Link>
                <Link
                  to="/chat"
                  data-tour="chat"
                  data-rail="chat"
                  aria-current={chatActive ? "page" : undefined}
                  className={cn(NAV_BTN, chatActive && NAV_ACTIVE)}
                >
                  <MessageCircle className="size-[19px]" />
                  <span className="max-w-full text-center leading-tight wrap-anywhere">{t("nav_chat")}</span>
                </Link>
              </>
            )}

            {railRole === "teacher" && (
              <>
                <Link
                  to="/classrooms"
                  search={{ view: "teaching" }}
                  onClick={() => {
                    if (me.data) writeViewpoint(me.data.id, "teaching");
                  }}
                  data-menu="teaching"
                  aria-current={teachingActive ? "page" : undefined}
                  className={cn(NAV_BTN, teachingActive && NAV_ACTIVE)}
                >
                  <Presentation className="size-[19px]" />
                  <span className="max-w-full text-center leading-tight wrap-anywhere">
                    {t("nav_classrooms_manage")}
                  </span>
                </Link>
                <Link
                  to="/topics"
                  data-rail="topics"
                  aria-current={topicsActive ? "page" : undefined}
                  className={cn(NAV_BTN, topicsActive && NAV_ACTIVE)}
                >
                  <BookMarked className="size-[19px]" />
                  <span className="max-w-full text-center leading-tight wrap-anywhere">{t("nav_topic_library")}</span>
                </Link>
              </>
            )}

            {railRole === "admin" &&
              ADMIN_SECTIONS.map((section) => {
                const Icon = section.icon;
                const active = pathname.startsWith("/admin") && currentAdminTab === section.tab;
                return (
                  <Link
                    key={section.tab}
                    to="/admin"
                    search={section.tab === "overview" ? {} : { tab: section.tab }}
                    data-rail={`admin-${section.tab}`}
                    aria-current={active ? "page" : undefined}
                    className={cn(NAV_BTN, active && NAV_ACTIVE)}
                  >
                    <Icon className="size-[19px]" />
                    <span className="max-w-full text-center leading-tight wrap-anywhere">{t(section.label)}</span>
                  </Link>
                );
              })}
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center gap-1.5">
          <Link to="/try" data-rail="try" className={cn(NAV_BTN, pathname.startsWith("/try") && NAV_ACTIVE)}>
            <MessageCircle className="size-[19px]" />
            <span className="max-w-full text-center leading-tight wrap-anywhere">{t("guest_try_short")}</span>
          </Link>
          <Link
            to="/classrooms"
            data-rail="classrooms"
            className={cn(
              NAV_BTN,
              (pathname.startsWith("/classrooms") ||
                pathname.startsWith("/join") ||
                pathname.startsWith("/dialogue") ||
                pathname.startsWith("/report")) &&
                NAV_ACTIVE,
            )}
          >
            <GraduationCap className="size-[19px]" />
            <span className="max-w-full text-center leading-tight wrap-anywhere">{t("nav_classrooms")}</span>
          </Link>
        </div>
      )}

      <a
        href={USER_GUIDE_URL}
        target="_blank"
        rel={USER_GUIDE_REL}
        data-rail="user-guide"
        className={cn(NAV_BTN, "touch-target mt-2")}
      >
        <BookOpen className="size-[19px]" />
        <span className="max-w-full text-center leading-tight wrap-anywhere">{t("nav_user_guide")}</span>
      </a>

      <div className="flex-1" />

      <div className="mt-3 flex w-full shrink-0 flex-col items-center gap-2 border-t-2 border-dotted border-ht-dotted pt-3">
        {me.data ? (
          <>
            <Link
              to="/background-tasks"
              data-rail="background-tasks"
              aria-current={pathname.startsWith("/background-tasks") ? "page" : undefined}
              className={cn(NAV_BTN, "relative", pathname.startsWith("/background-tasks") && NAV_ACTIVE)}
            >
              <span className="relative">
                <Clock className="size-[19px]" />
                <TaskBadgeDot state={taskBadge} className="-top-1 -right-1.5" />
              </span>
              <span className="max-w-full text-center leading-tight wrap-anywhere">{t("bg_tasks_title")}</span>
              {taskBadgeKey && <span className="sr-only">{t(taskBadgeKey)}</span>}
            </Link>
            <button
              type="button"
              {...account.hoverProps}
              onClick={() => {
                setDrawerOpen(false);
                account.pin();
              }}
              aria-haspopup="dialog"
              aria-expanded={account.open}
              data-tour="account"
              className={cn(
                "flex w-full shrink-0 cursor-pointer flex-col items-center gap-1.25 py-1.5 text-ht-ink transition-colors hover:bg-ht-hover",
                RAIL_FOCUS,
              )}
            >
              <span className="relative">
                {profile.image ? (
                  <ProfileAvatar profile={profile} className="size-8 rounded-none" aria-hidden />
                ) : (
                  <Initial
                    aria-hidden
                    name={profile.name}
                    className={cn(
                      "size-8 rounded-none bg-ht-solid font-comic-serif text-[14px] font-bold text-ht-on-solid",
                      profile.avatar !== "ink" && AVATAR_CLASS[profile.avatar],
                    )}
                  />
                )}
                {notifications.unread > 0 && (
                  <span
                    aria-hidden
                    data-notice-dot
                    className="anim-notice-blink absolute -top-1 -right-1 size-2.5 rounded-full border-2 border-ht-surface bg-vermilion"
                  />
                )}
              </span>
              <span className="max-w-[76px] truncate text-center text-[11px] leading-tight">
                <Truncate text={profile.name} kind="title" />
              </span>
              {notifications.unread > 0 && (
                <span className="sr-only">{t("notify_bell_unread", { n: notifications.unread })}</span>
              )}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              {...account.hoverProps}
              onClick={() => {
                setDrawerOpen(false);
                account.pin();
              }}
              aria-label={t("rail_more_menu")}
              aria-haspopup="dialog"
              aria-expanded={account.open}
              className={RAIL_SQUARE_BTN}
            >
              <MoreHorizontal className="size-[17px]" aria-hidden />
            </button>
            {me.isSuccess && (
              <Link
                to="/login"
                data-rail="login"
                className={cn(
                  "flex w-full shrink-0 flex-col items-center gap-1.25 py-1.5 text-ht-ink transition-colors hover:bg-ht-hover",
                  RAIL_FOCUS,
                )}
              >
                <LogIn className="size-[19px]" />
                <span className="text-[11px] leading-tight">{t("login_title")}</span>
              </Link>
            )}
          </>
        )}
      </div>
    </nav>
  );

  return (
    <div className={cn("flex h-dvh bg-paper text-ink", !gateRequired && "[--font-serif:var(--font-sans)]")}>
      {gateRequired ? (
        <VerifyGate />
      ) : (
        <>
          <aside
            {...{ [TOUR_RAIL_ATTR]: "" }}
            className={cn(
              "relative hidden h-dvh shrink-0 md:block",
              touring && "max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:z-40 max-md:block",
            )}
          >
            {rail()}
          </aside>

          <button
            type="button"
            aria-label={taskBadgeKey ? `${t("menu_open")} · ${t(taskBadgeKey)}` : t("menu_open")}
            onClick={() => setDrawerOpen(true)}
            className="fixed top-1.5 left-1.5 z-30 flex size-11 cursor-pointer items-center justify-center rounded-full border border-line-strong bg-card text-ink-soft md:hidden"
          >
            <Menu className="size-[17px]" />
            <TaskBadgeDot state={taskBadge} className="top-0 right-0 border-card" />
          </button>

          {drawerOpen && !touring && (
            <TrapDialog className="absolute inset-y-0 left-0" onClose={() => setDrawerOpen(false)}>
              {rail()}
            </TrapDialog>
          )}

          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <RouteProgress />
            <main
              key={pathname.split("/")[1] ?? ""}
              data-route-content
              className={cn(
                "anim-route relative min-h-0 min-w-0 flex-1 overflow-y-auto max-md:has-[[data-page-shell]]:mt-14",
                halftone && "ht-theme",
              )}
            >
              {children}
            </main>
          </div>

          <LazyBoundary>
            <Suspense fallback={null}>
              <SocratesCompanion />
            </Suspense>
          </LazyBoundary>

          {touring && me.data && (
            <OnboardingTour
              key={me.data.id}
              userId={me.data.id}
              onStep={(step) => {
                if (
                  (step === "classrooms" || step === "reports" || step === "chat") &&
                  roleForLocation(pathname, classroomsView, isAdmin) !== "student"
                ) {
                  if (me.data) writeViewpoint(me.data.id, "enrolled");
                  void navigate({ to: "/classrooms", search: { view: "enrolled" } });
                }
              }}
            />
          )}

          {me.data && accountPreferences.data && (
            <span
              aria-hidden
              className="hidden"
              ref={(node) => {
                if (
                  node &&
                  me.data &&
                  accountPreferences.data &&
                  adoptAccountPreferences(me.data.id, accountPreferences.data)
                )
                  void queryClient.invalidateQueries({ queryKey: termHistoryOptions.queryKey });
              }}
            />
          )}

          {me.data && accountProfile.data && (
            <span
              hidden
              ref={(node) => {
                if (node && me.data && accountProfile.data) adoptAccountLocale(me.data.id, accountProfile.data.lang);
              }}
            />
          )}

          {me.data && preferencesReady && <ChangelogHost userId={me.data.id} tourActive={touring} />}

          <HoverPopoverPanel
            popover={account}
            ariaLabelledBy="account-title"
            className={cn(
              POPUP_SURFACE,
              "anim-rise absolute bottom-3 left-3 flex w-64 flex-col border border-line bg-paper p-1.5 md:left-24",
            )}
          >
            <h2 id="account-title" className="sr-only">
              {me.data ? t("account_title") : t("rail_more_menu")}
            </h2>
            {me.data && (
              <>
                <Link
                  to="/settings"
                  data-menu="settings"
                  title={t("settings_title")}
                  onClick={() => account.close()}
                  className="touch-target flex w-full cursor-pointer items-center gap-3 px-2.5 py-2.5 text-left text-ink transition-colors hover:bg-paper-deep focus-visible:outline-2 focus-visible:outline-ember"
                >
                  <ProfileAvatar profile={profile} className="size-9 text-[14px]" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14px] font-medium text-ink">
                      <Truncate text={profile.name} kind="title" />
                    </div>
                  </div>
                  <Settings className="size-4 shrink-0 text-ink-soft" aria-hidden />
                  <span className="sr-only">{t("settings_title")}</span>
                </Link>
                <div className="my-1 h-px bg-line" aria-hidden />
                <button
                  type="button"
                  data-menu="notifications"
                  aria-label={
                    notifications.unread > 0 ? t("notify_bell_unread", { n: notifications.unread }) : t("notify_bell")
                  }
                  onClick={() => {
                    account.close();
                    setNotificationsOpen(true);
                    notifications.markSeen();
                  }}
                  className={POPUP_ITEM}
                >
                  <Bell className="size-4 text-ink-soft" aria-hidden />
                  <span className="flex-1">{t("notify_bell")}</span>
                  {notifications.unread > 0 && (
                    <span className="rounded-full bg-vermilion px-1.5 py-0.5 font-mono text-[11px] font-bold text-comic-paper tabular-nums">
                      {notifications.unread}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  data-menu="changelog"
                  onClick={() => {
                    account.close();
                    openChangelog();
                  }}
                  className={POPUP_ITEM}
                >
                  <Sparkles className="size-4 text-ink-soft" aria-hidden />
                  <span className="flex-1">{t("changelog_history_title")}</span>
                  <span className="rounded-full border border-line-strong bg-paper-deep px-2 py-0.5 font-mono text-[11px] text-ink-soft">
                    v{CURRENT_VERSION}
                  </span>
                </button>
              </>
            )}
            <button
              type="button"
              data-menu="sound"
              data-sound-toggle="true"
              aria-label={soundEnabled ? t("sound_off") : t("sound_on")}
              onClick={toggleSound}
              className={POPUP_ITEM}
            >
              {soundEnabled ? (
                <Volume2 className="size-4 text-ink-soft" aria-hidden />
              ) : (
                <VolumeX className="size-4 text-ink-soft" aria-hidden />
              )}
              <span className="flex-1">{t("sound_label")}</span>
              <span className="text-[12px] text-ink-soft">
                {t(soundEnabled ? "sound_state_on" : "sound_state_off")}
              </span>
            </button>
            <button
              type="button"
              data-menu="theme"
              aria-label={t("theme_toggle")}
              onClick={toggleTheme}
              className={POPUP_ITEM}
            >
              {theme === "dark" ? (
                <Moon className="size-4 text-ink-soft" aria-hidden />
              ) : (
                <Sun className="size-4 text-ink-soft" aria-hidden />
              )}
              <span className="flex-1">{t("theme_toggle")}</span>
              <span className="text-[12px] text-ink-soft">
                {t(theme === "dark" ? "theme_state_dark" : "theme_state_light")}
              </span>
            </button>
            {me.data && (
              <>
                <div className="my-1 h-px bg-line" aria-hidden />
                <button
                  type="button"
                  data-menu="logout"
                  onClick={() => logout.mutate()}
                  disabled={logout.isPending}
                  className={cn(POPUP_ITEM, "text-flag hover:bg-flag-wash")}
                >
                  <LogOut className="size-4" aria-hidden />
                  {t("account_logout")}
                </button>
              </>
            )}
          </HoverPopoverPanel>

          {me.data && (
            <NotificationDialog
              open={notificationsOpen}
              onClose={() => setNotificationsOpen(false)}
              feed={notifications.feed}
              seenError={notifications.seenError}
            />
          )}
        </>
      )}
    </div>
  );
}
