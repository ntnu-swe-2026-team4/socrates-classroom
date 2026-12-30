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
  MessageCircle,
  Moon,
  MoreHorizontal,
  Presentation,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
} from "lucide-react";
import { client, logout as sessionLogout, type User } from "@/api";
import { emailVerifyTargetOptions, meQueryOptions, preferencesQueryOptions, profileQueryOptions } from "@/api/me";
import { SESSION_SIGNAL_KEY } from "@/api/session";
import { AUTH_BOX, AUTH_FOCUS, AuthPage } from "@/components/AuthPage";
import { CompactMenu, CompactNav, useCompactNav, type CompactNavItem } from "@/components/CompactNav";
import { NAV_ACTIVE, POPUP_ITEM, RAIL_FOCUS, RoleSwitch } from "@/components/navStyle";
import { NotificationDialog, useNotificationFeed } from "@/components/Notifications";
import { USER_GUIDE_REL, USER_GUIDE_URL } from "@/components/UserGuideLink";
import { GuidanceChoice } from "@/components/GuidanceChoice";
import { OnboardingTour, TOUR_RAIL_ATTR } from "@/components/OnboardingTour";
import { BrandMark, HoverPopoverPanel, Initial, POPUP_SURFACE, cn, useHoverPopover, Truncate } from "@/components/ui";
import { useDomEvent } from "@/hooks/useSubscription";
import { useViewpointSwipe } from "@/hooks/useViewpointSwipe";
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
import { PAGE_PAN } from "@/lib/pagePan";
import { tourRequested, tourSeen, useTourActive } from "@/lib/tour";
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

const NAV_BTN = cn(
  "comic-press flex w-[76px] cursor-pointer flex-col items-center gap-1 border-[1.5px] border-transparent py-2.25 text-[11.5px] text-ht-soft hover:border-ht-line hover:bg-ht-hover hover:text-ht-ink",
  RAIL_FOCUS,
);
const RAIL_SQUARE_BTN = cn(
  "comic-press touch-target flex size-10 cursor-pointer items-center justify-center rounded-none border-[1.5px] border-ht-line bg-ht-surface text-ht-ink hover:border-ht-line hover:bg-ht-hover hover:text-ht-ink",
  RAIL_FOCUS,
);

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

const TOP_LEVEL_PAGES = ["/classrooms", "/reports", "/chat", "/topics", "/admin"];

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
  return (
    before.isAdmin !== now.isAdmin ||
    before.emailVerified !== now.emailVerified ||
    before.isAnonymous !== now.isAnonymous ||
    before.name !== now.name
  );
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
  const { compact, phone } = useCompactNav();
  const { enabled: soundEnabled, setEnabled: setSoundEnabled } = useSound();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const account = useHoverPopover();
  const closeMenus = () => {
    account.close();
    setDrawerOpen(false);
  };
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
  const swipeable = compact && Boolean(me.data) && pathname === "/classrooms";
  const viewpointSwipe = useViewpointSwipe(swipeable ? me.data?.id : undefined, classroomsView);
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
      closeMenus();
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
    if (compact) setDrawerOpen(true);
    else account.pin();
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
  const onboardingReady = accountPreferences.isSuccess && !/^\/data-deletion\/?$/.test(pathname);
  const anonymous = me.data?.isAnonymous === true;
  const gateRequired = Boolean(me.data && !me.data.emailVerified);
  const tourWants = useTourActive(onboardingReady && !anonymous ? me.data?.id : undefined);
  const touring = tourWants && !anonymous && (!accountPreferences.data?.tourSeen || tourRequested()) && !gateRequired;

  const accountLocale = me.data && accountProfile.data && (
    <span
      hidden
      ref={(node) => {
        if (node && me.data && accountProfile.data) adoptAccountLocale(me.data.id, accountProfile.data.lang);
      }}
    />
  );

  if (
    me.data &&
    !gateRequired &&
    onboardingReady &&
    !accountPreferences.data.dialogueGuidance &&
    !accountPreferences.data.tourSeen &&
    !tourSeen(me.data.id)
  ) {
    return (
      <main className="ht-theme flex min-h-dvh flex-col bg-paper px-gutter py-stack text-ink">
        {accountLocale}
        <div className="m-auto flex w-full max-w-lg flex-col gap-stack">
          <GuidanceChoice key={me.data.id} userId={me.data.id} onboarding />
          <button
            type="button"
            onClick={() => logout.mutate()}
            disabled={logout.isPending}
            className={cn(
              AUTH_FOCUS,
              "touch-target cursor-pointer self-center text-sm text-ink underline underline-offset-4 disabled:opacity-55",
            )}
          >
            {t("account_logout")}
          </button>
        </div>
      </main>
    );
  }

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

  const pan = compact ? { viewTransition: PAGE_PAN } : {};
  const selectRole = (role: RailRole) => {
    if (role === "student") {
      if (me.data) writeViewpoint(me.data.id, "enrolled");
      void navigate({ to: "/classrooms", search: { view: "enrolled" }, ...pan });
    } else if (role === "teacher") {
      if (me.data) writeViewpoint(me.data.id, "teaching");
      void navigate({ to: "/classrooms", search: { view: "teaching" }, ...pan });
    } else if (isAdmin) {
      void navigate({ to: "/admin", search: {}, ...pan });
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

  const rail = (
    <nav className="flex h-full w-fit shrink-0 flex-col overflow-x-hidden overflow-y-auto border-r-[1.5px] border-ht-line bg-ht-surface font-comic-sans">
      <div className="sticky top-0 z-10 flex w-[88px] shrink-0 flex-col items-center bg-ht-surface px-1.5 pt-4 pb-3">
        <Link
          to="/classrooms"
          aria-label={t("brand_name")}
          className={cn("flex size-11 shrink-0 overflow-hidden border-[1.5px] border-ht-line", RAIL_FOCUS)}
        >
          <BrandMark className="size-full" />
        </Link>
        <span aria-hidden className="mt-1.5 font-dot text-[10px] tracking-[0.25em] text-ht-ink uppercase">
          {t("brand_name")}
        </span>
        <i aria-hidden className="my-3.5 block w-11 shrink-0 border-t-2 border-dotted border-ht-dotted" />
        {me.data && <RoleSwitch layout="rail" roles={visibleRoles} role={railRole} onRole={selectRole} />}
      </div>

      {me.data ? (
        <div className="flex w-[88px] shrink-0 flex-col items-center gap-1.5 px-1.5">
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
                <span className="max-w-full text-center leading-tight wrap-anywhere">{t("nav_classrooms_manage")}</span>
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
      ) : (
        <div className="flex w-[88px] shrink-0 flex-col items-center gap-1.5 px-1.5">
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

      <div className="flex w-[88px] shrink-0 flex-col items-center px-1.5">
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
      </div>

      <div className="flex-1" />

      <div className="sticky bottom-0 z-10 mt-3 flex w-[88px] shrink-0 flex-col items-center gap-2 border-t-2 border-dotted border-ht-dotted bg-ht-surface px-1.5 pt-3 pb-4">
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
              onClick={account.pin}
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
              onClick={account.pin}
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

  const accountPanel = (
    <>
      {me.data && (
        <>
          <Link
            to="/settings"
            data-menu="settings"
            title={t("settings_title")}
            onClick={() => closeMenus()}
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
          {me.data.isAnonymous === true && (
            <Link
              to="/settings"
              search={{ section: "account" }}
              data-menu="claim"
              onClick={() => closeMenus()}
              className="touch-target flex w-full cursor-pointer items-center gap-inline px-2.5 py-2 text-left text-[13.5px] font-semibold text-ember transition-colors hover:bg-ember-wash"
            >
              <ShieldCheck className="size-4" />
              <span className="flex-1">{t("guest_trial_login")}</span>
            </Link>
          )}
          <div className="my-1 h-px bg-line" aria-hidden />
          <button
            type="button"
            data-menu="notifications"
            aria-label={
              notifications.unread > 0 ? t("notify_bell_unread", { n: notifications.unread }) : t("notify_bell")
            }
            onClick={() => {
              closeMenus();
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
              closeMenus();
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
        <span className="text-[12px] text-ink-soft">{t(soundEnabled ? "sound_state_on" : "sound_state_off")}</span>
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
    </>
  );

  const roleSwitch = me.data ? (
    <RoleSwitch layout={phone ? "phone" : "tablet"} roles={visibleRoles} role={railRole} onRole={selectRole} />
  ) : null;
  const compactItems = compactNavItems();

  function compactNavItems(): CompactNavItem[] {
    if (!me.data) {
      return [
        {
          key: "try",
          link: { to: "/try" },
          label: "guest_try_short",
          icon: MessageCircle,
          active: pathname.startsWith("/try"),
        },
        {
          key: "classrooms",
          link: { to: "/classrooms" },
          label: "nav_classrooms",
          icon: GraduationCap,
          active: ["/classrooms", "/join", "/dialogue", "/report"].some((prefix) => pathname.startsWith(prefix)),
        },
      ];
    }
    const userId = me.data.id;
    if (railRole === "admin") {
      return ADMIN_SECTIONS.map((section) => ({
        key: section.tab,
        link: { to: "/admin", search: section.tab === "overview" ? {} : { tab: section.tab } },
        label: section.label,
        icon: section.icon,
        active: currentAdminTab === section.tab,
      }));
    }
    if (railRole === "teacher") {
      return [
        {
          key: "teaching",
          link: { to: "/classrooms", search: { view: "teaching" } },
          label: "nav_classrooms_manage",
          icon: Presentation,
          active: teachingActive,
          onSelect: () => writeViewpoint(userId, "teaching"),
        },
        { key: "topics", link: { to: "/topics" }, label: "nav_topic_library", icon: BookMarked, active: topicsActive },
      ];
    }
    return [
      {
        key: "enrolled",
        link: { to: "/classrooms", search: { view: "enrolled" } },
        label: "nav_classrooms_enrolled",
        icon: BookOpen,
        active: enrolledActive,
        tour: "classrooms",
        onSelect: () => writeViewpoint(userId, "enrolled"),
      },
      {
        key: "reports",
        link: { to: "/reports" },
        label: "room_my_reports",
        icon: ChartNoAxesColumn,
        active: reportsActive,
        tour: "reports",
      },
      { key: "chat", link: { to: "/chat" }, label: "nav_chat", icon: MessageCircle, active: chatActive, tour: "chat" },
    ];
  }

  return (
    <div
      className={cn(
        "group/shell flex h-dvh bg-paper text-ink max-lg:flex-col",
        !gateRequired && "[--font-serif:var(--font-sans)]",
      )}
    >
      {gateRequired ? (
        <VerifyGate />
      ) : (
        <>
          {compact ? (
            <CompactNav
              items={compactItems}
              roleSwitch={phone ? null : roleSwitch}
              signedOut={me.isSuccess && !me.data}
              taskLabel={taskBadgeKey && t(taskBadgeKey)}
              unread={notifications.unread}
              open={drawerOpen}
              onOpen={() => setDrawerOpen(true)}
            />
          ) : (
            <aside {...{ [TOUR_RAIL_ATTR]: "" }} className="relative h-dvh shrink-0">
              {rail}
            </aside>
          )}

          {compact && drawerOpen && !touring && (
            <CompactMenu
              items={compactItems}
              signedIn={Boolean(me.data)}
              tasksActive={pathname.startsWith("/background-tasks")}
              taskLabel={taskBadgeKey && t(taskBadgeKey)}
              account={accountPanel}
              onClose={() => setDrawerOpen(false)}
            />
          )}

          <div
            className={cn("flex min-h-0 min-w-0 flex-1 flex-col", swipeable && "touch-pan-y touch-pinch-zoom")}
            {...viewpointSwipe}
          >
            <RouteProgress />
            {phone && TOP_LEVEL_PAGES.includes(pathname) && roleSwitch}
            <main
              key={pathname.split("/")[1] ?? ""}
              data-route-content
              className={cn(
                "anim-route relative min-h-0 min-w-0 flex-1 overflow-y-auto",
                swipeable && "touch-pan-y touch-pinch-zoom overflow-x-hidden",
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

          {accountLocale}

          {me.data && onboardingReady && !anonymous && <ChangelogHost userId={me.data.id} tourActive={touring} />}

          <HoverPopoverPanel
            popover={account}
            ariaLabelledBy="account-title"
            className={cn(
              POPUP_SURFACE,
              "anim-rise absolute bottom-3 left-3 flex w-64 flex-col border border-line bg-paper p-1.5 lg:left-24",
            )}
          >
            <h2 id="account-title" className="sr-only">
              {me.data ? t("account_title") : t("rail_more_menu")}
            </h2>
            {accountPanel}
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
