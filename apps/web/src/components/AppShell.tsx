import { Component, Suspense, lazy, useRef, useState, type ReactNode } from "react";
import { backgroundTasksOptions, classroomsScopeOptions, termHistoryOptions } from "@/api/queries";
import { useAccountSheetRequest } from "@/lib/accountSheet";
import { ProfileAvatar } from "@/components/ProfileCard";
import { AVATAR_CLASS, adoptAccountLocale, useProfile } from "@/lib/profile";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  ChevronDown,
  Clock,
  Eye,
  GraduationCap,
  Home,
  Library,
  LogIn,
  LogOut,
  Menu,
  MessageCircle,
  Moon,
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
import { NotificationBell } from "@/components/Notifications";
import { OnboardingTour, TOUR_RAIL_ATTR } from "@/components/OnboardingTour";
import { HoverPopoverPanel, Initial, POPUP_SURFACE, TrapDialog, cn, useHoverPopover, Truncate } from "@/components/ui";
import { useDomEvent } from "@/hooks/useSubscription";
import { useSound } from "@/hooks/useSound";
import { backgroundTaskBadge, type BackgroundTaskBadgeState, useSeenTaskKeys } from "@/lib/backgroundTasksSeen";
import { playSound, resumeDesiredBgm, stopAllSounds } from "@/lib/sound";
import { useI18n } from "@/i18n";
import {
  CURRENT_VERSION,
  dismissChangelog,
  openChangelog,
  seedChangelogBaseline,
  useChangelogModal,
} from "@/lib/changelog";
import { adoptAccountPreferences } from "@/lib/accountPreferences";
import { tourRequested, useTourActive } from "@/lib/tour";
import { type ClassroomsViewpoint, VIEWPOINT_ITEMS, writeViewpoint } from "@/lib/viewpoint";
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
  "comic-sink flex size-10 cursor-pointer items-center justify-center rounded-none border-[1.5px] border-ht-line bg-ht-surface text-ht-ink hover:border-ht-line hover:bg-ht-hover hover:text-ht-ink",
  RAIL_FOCUS,
);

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

const NAV = [
  { to: "/home", label: "nav_home", icon: Home, match: ["/home"], tour: "home" },
  { to: "/chat", label: "nav_chat", icon: MessageCircle, match: ["/chat"], tour: "chat" },
  {
    to: "/classrooms",
    tour: "classrooms",
    label: "nav_classrooms",
    icon: GraduationCap,
    match: ["/classrooms", "/join", "/dialogue", "/t/", "/report"],
  },
] as const;

const CLASSROOM_ICONS = {
  enrolled: BookOpen,
  teaching: Presentation,
} as const satisfies Record<ClassroomsViewpoint, typeof BookOpen>;

const CLASSROOM_SUBMENU = VIEWPOINT_ITEMS.map(({ value, label }) => ({
  view: value,
  label,
  icon: CLASSROOM_ICONS[value],
}));

const HALFTONE_MATCH = [
  "/home",
  "/chat",
  "/try",
  "/classrooms",
  "/library",
  "/dialogue",
  "/admin",
  "/t/",
  "/report",
  "/settings",
  "/join",
  "/dev",
];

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

function SoundToggleButton({ className = RAIL_SQUARE_BTN }: { className?: string }) {
  const { t } = useI18n();
  const { enabled, setEnabled } = useSound();
  const label = enabled ? t("sound_off") : t("sound_on");

  return (
    <button
      type="button"
      data-sound-toggle="true"
      onClick={() => {
        if (!enabled) {
          setEnabled(true);
          playSound("toggleOn");
          resumeDesiredBgm();
        } else {
          playSound("toggleOff", 0.5, { survivesStopAll: true });
          setEnabled(false);
          stopAllSounds();
        }
      }}
      aria-label={label}
      title={label}
      className={className}
    >
      {enabled ? <Volume2 className="size-[17px]" /> : <VolumeX className="size-[17px]" />}
    </button>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  useSessionSync();

  useDomEvent(document, "click", (event: MouseEvent) => {
    const target = event.target instanceof HTMLElement ? event.target : null;
    const clickable = target?.closest("button, [role='button'], a[href]");
    if (!clickable) return;
    if (clickable instanceof HTMLElement && clickable.dataset.soundToggle) return;
    if (clickable instanceof HTMLElement && clickable.dataset.noClickSound) return;
    playSound("click");
  });

  if (BARE_ROUTES.some((re) => re.test(pathname))) {
    return <BareChrome>{children}</BareChrome>;
  }
  return <RailShell pathname={pathname}>{children}</RailShell>;
}

function BareChrome({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <RouteProgress />
      <div className="fixed right-4 bottom-4 z-50">
        <SoundToggleButton />
      </div>
    </>
  );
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
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const account = useHoverPopover();
  const classroomsView = useRouterState({
    select: (state) => {
      const search: unknown = state.location.search;
      if (state.location.pathname !== "/classrooms" || typeof search !== "object" || search === null) return undefined;
      return "view" in search && typeof search.view === "string" ? search.view : undefined;
    },
  });
  const [classroomsOpen, setClassroomsOpen] = useState(pathname.startsWith("/classrooms"));

  const me = useQuery(meQueryOptions);
  const seenTasks = useSeenTaskKeys(me.data?.id);
  const backgroundTasks = useQuery({ ...backgroundTasksOptions(), enabled: Boolean(me.data) });
  const taskBadge = backgroundTaskBadge(backgroundTasks.data ?? [], seenTasks);
  const taskBadgeKey = taskBadge === "unseen" ? "bg_tasks_unseen" : taskBadge === "running" ? "bg_tasks_running" : null;
  const profile = useProfile(me.data);
  const accountProfile = useQuery({ ...profileQueryOptions, enabled: Boolean(me.data) });
  const logout = useMutation({
    mutationFn: () => sessionLogout(),
    onSuccess: async () => {
      account.close();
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

  const [prevPathname, setPrevPathname] = useState(pathname);
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setDrawerOpen(false);
    account.close();
    if (pathname.startsWith("/classrooms")) setClassroomsOpen(true);
  }

  const accountPreferences = useQuery({ ...preferencesQueryOptions(me.data?.id ?? ""), enabled: Boolean(me.data) });
  const preferencesReady = Boolean(me.data) && accountPreferences.status !== "pending";
  const gateRequired = Boolean(me.data && !me.data.emailVerified);
  const tourWants = useTourActive(preferencesReady ? me.data?.id : undefined);
  const touring = tourWants && (!accountPreferences.data?.tourSeen || tourRequested()) && !gateRequired;

  const inAdmin = pathname.startsWith("/admin");
  const halftone = HALFTONE_MATCH.some((prefix) => pathname.startsWith(prefix));
  const themeTip = t("theme_toggle");

  const rail = (classroomsMenuId: string) => (
    <nav className="flex h-full w-[88px] flex-col items-center overflow-x-hidden overflow-y-auto border-r-[1.5px] border-ht-line bg-ht-surface py-4 font-comic-sans">
      <Link
        to="/home"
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

      <div className="flex flex-col items-center gap-1.5">
        {!me.data && (
          <Link to="/try" data-rail="try" className={cn(NAV_BTN, pathname.startsWith("/try") && NAV_ACTIVE)}>
            <MessageCircle className="size-[19px]" />
            <span className="max-w-full text-center leading-tight wrap-anywhere">{t("guest_try_short")}</span>
          </Link>
        )}
        {NAV.map((item) => {
          if (item.to === "/chat" && !me.data) return null;
          const active = item.match.some((prefix) => pathname === prefix || pathname.startsWith(prefix));
          const Icon = item.icon;
          if (item.to === "/classrooms" && me.data) {
            return (
              <div key={item.to} data-tour={item.tour} className="flex flex-col items-center gap-1">
                <button
                  type="button"
                  data-rail="classrooms"
                  aria-expanded={classroomsOpen}
                  aria-controls={classroomsMenuId}
                  onClick={() => setClassroomsOpen(!classroomsOpen)}
                  className={cn(NAV_BTN, "relative", active && NAV_ACTIVE)}
                >
                  <Icon className="size-[19px]" />
                  <span className="max-w-full text-center leading-tight wrap-anywhere">{t(item.label)}</span>
                  <ChevronDown
                    aria-hidden
                    className={cn("absolute top-1.5 right-1.5 size-3", classroomsOpen && "rotate-180")}
                  />
                </button>
                <div id={classroomsMenuId} hidden={!classroomsOpen} className="flex flex-col items-center gap-1.5">
                  {CLASSROOM_SUBMENU.map((sub) => (
                    <Link
                      key={sub.view}
                      to="/classrooms"
                      search={{ view: sub.view }}
                      onClick={() => {
                        if (me.data) writeViewpoint(me.data.id, sub.view);
                      }}
                      data-menu={sub.view}
                      aria-current={classroomsView === sub.view ? "page" : undefined}
                      className={cn(
                        NAV_BTN,
                        classroomsView === sub.view && "border-ht-line bg-ht-hover font-bold text-ht-ink",
                      )}
                    >
                      <sub.icon className="size-[19px]" />
                      <span className="max-w-full text-center leading-tight wrap-anywhere">{t(sub.label)}</span>
                    </Link>
                  ))}
                </div>
              </div>
            );
          }
          return (
            <Link key={item.to} to={item.to} data-tour={item.tour} className={cn(NAV_BTN, active && NAV_ACTIVE)}>
              <Icon className="size-[19px]" />
              <span className="max-w-full text-center leading-tight wrap-anywhere">{t(item.label)}</span>
            </Link>
          );
        })}
        {me.data && (
          <Link
            to="/library"
            data-rail="library"
            className={cn(NAV_BTN, pathname.startsWith("/library") && NAV_ACTIVE)}
          >
            <Library className="size-[19px]" />
            <span className="max-w-full text-center leading-tight wrap-anywhere">{t("nav_library")}</span>
          </Link>
        )}
        {me.data && (
          <Link
            to="/background-tasks"
            data-rail="background-tasks"
            className={cn(NAV_BTN, "relative", pathname.startsWith("/background-tasks") && NAV_ACTIVE)}
          >
            <span className="relative">
              <Clock className="size-[19px]" />
              <TaskBadgeDot state={taskBadge} className="-top-1 -right-1.5" />
            </span>
            <span className="max-w-full text-center leading-tight wrap-anywhere">{t("bg_tasks_title")}</span>
            {taskBadgeKey && <span className="sr-only">{t(taskBadgeKey)}</span>}
          </Link>
        )}
      </div>

      <div className="flex-1" />

      {me.data?.isAdmin && (
        <div className="mb-3 flex w-full justify-center">
          <Link to={inAdmin ? "/home" : "/admin"} data-rail="site" className={NAV_BTN}>
            {inAdmin ? <Eye className="size-[19px]" /> : <ShieldCheck className="size-[19px]" />}
            <span className="max-w-full text-center leading-tight wrap-anywhere">
              {t(inAdmin ? "nav_back_to_site" : "nav_manage_site")}
            </span>
          </Link>
        </div>
      )}
      <div className="mb-3.5 flex flex-col items-center gap-2 pt-3">
        {me.data && (
          <div data-tour="notifications" className="flex">
            <NotificationBell key={me.data.id} userId={me.data.id} className={RAIL_SQUARE_BTN} />
          </div>
        )}
        <SoundToggleButton />
        <button
          type="button"
          data-tour="theme"
          onClick={toggleTheme}
          aria-label={themeTip}
          title={themeTip}
          className={RAIL_SQUARE_BTN}
        >
          {theme === "dark" ? <Moon className="size-[17px]" /> : <Sun className="size-[17px]" />}
        </button>
      </div>
      {me.data ? (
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
            "flex w-full shrink-0 cursor-pointer flex-col items-center gap-1.25 border-t-2 border-dotted border-ht-dotted pt-3.5 pb-1 text-ht-ink transition-colors hover:bg-ht-hover",
            RAIL_FOCUS,
          )}
        >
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
          <span className="max-w-[76px] truncate text-center text-[11px] leading-tight">
            <Truncate text={profile.name} kind="title" />
          </span>
        </button>
      ) : (
        me.isSuccess && (
          <Link
            to="/login"
            data-rail="login"
            className={cn(
              "flex w-full shrink-0 flex-col items-center gap-1.25 border-t-2 border-dotted border-ht-dotted pt-3.5 pb-2 text-ht-ink transition-colors hover:bg-ht-hover",
              RAIL_FOCUS,
            )}
          >
            <LogIn className="size-[19px]" />
            <span className="text-[11px] leading-tight">{t("login_title")}</span>
          </Link>
        )
      )}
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
            {rail("rail-classrooms-menu")}
          </aside>

          <button
            type="button"
            aria-label={taskBadgeKey ? `${t("menu_open")} · ${t(taskBadgeKey)}` : t("menu_open")}
            onClick={() => setDrawerOpen(true)}
            className="fixed top-3 left-3 z-30 flex size-8 cursor-pointer items-center justify-center rounded-full border border-line-strong bg-card text-ink-soft md:hidden"
          >
            <Menu className="size-[17px]" />
            <TaskBadgeDot state={taskBadge} className="-top-0.5 -right-0.5 border-card" />
          </button>

          {drawerOpen && !touring && (
            <TrapDialog className="absolute inset-y-0 left-0" onClose={() => setDrawerOpen(false)}>
              {rail("drawer-classrooms-menu")}
            </TrapDialog>
          )}

          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <RouteProgress />
            <main
              key={pathname.split("/")[1] ?? ""}
              data-route-content
              className={cn("anim-route relative min-h-0 min-w-0 flex-1 overflow-y-auto", halftone && "ht-theme")}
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
                if (step === "classrooms") setClassroomsOpen(true);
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
              {t("account_title")}
            </h2>
            {me.data && (
              <div className="flex items-center gap-3 px-2.5 py-2.5">
                <ProfileAvatar profile={profile} className="size-9 text-[14px]" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14px] font-medium text-ink">
                    <Truncate text={profile.name} kind="title" />
                  </div>
                </div>
              </div>
            )}
            <div className="my-1 h-px bg-line" aria-hidden />
            <Link
              to="/settings"
              data-menu="settings"
              className="flex w-full cursor-pointer items-center gap-2.5 px-2.5 py-2 text-left text-[13.5px] text-ink transition-colors hover:bg-paper-deep"
            >
              <Settings className="size-4 text-ink-soft" />
              <span className="flex-1">{t("settings_title")}</span>
            </Link>
            <button
              type="button"
              data-menu="changelog"
              onClick={() => {
                account.close();
                openChangelog();
              }}
              className="flex w-full cursor-pointer items-center gap-2.5 px-2.5 py-2 text-left text-[13.5px] text-ink transition-colors hover:bg-paper-deep"
            >
              <Sparkles className="size-4 text-ink-soft" />
              <span className="flex-1">{t("changelog_history_title")}</span>
              <span className="rounded-full border border-line-strong bg-paper-deep px-2 py-0.5 font-mono text-[11px] text-ink-soft">
                v{CURRENT_VERSION}
              </span>
            </button>
            <div className="my-1 h-px bg-line" aria-hidden />
            <button
              type="button"
              data-menu="logout"
              onClick={() => logout.mutate()}
              disabled={logout.isPending}
              className="flex w-full cursor-pointer items-center gap-2.5 px-2.5 py-2 text-left text-[13.5px] text-flag transition-colors hover:bg-flag-wash"
            >
              <LogOut className="size-4" />
              {t("account_logout")}
            </button>
          </HoverPopoverPanel>
        </>
      )}
    </div>
  );
}
