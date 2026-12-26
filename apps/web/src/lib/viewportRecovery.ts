const SETTLE_MS = 1200;
const POLL_INTERVAL_MS = 100;
const MAX_NUDGES = 3;

type ViewportSnapshot = { width: number; height: number; angle: number };

const legacyAngle = () => {
  const legacy = Reflect.get(window, "orientation");
  return typeof legacy === "number" ? legacy : 0;
};

const angleOf = () => screen.orientation?.angle ?? legacyAngle();

const axisOf = (angle: number) => Math.floor((((angle % 360) + 360) % 360) / 90) % 2;

const snapshot = (): ViewportSnapshot => ({
  width: window.innerWidth,
  height: window.innerHeight,
  angle: angleOf(),
});

const sameBox = (a: ViewportSnapshot, b: ViewportSnapshot) => a.width === b.width && a.height === b.height;

export function forceViewportReflow(): void {
  const root = document.documentElement;
  const previous = root.style.display;
  root.style.display = "none";
  void root.offsetHeight;
  root.style.display = previous;
}

export function installViewportRecovery(): () => void {
  let settled = snapshot();
  let watcher: ReturnType<typeof setInterval> | null = null;
  let deadline = 0;
  let nudges = 0;
  let moved = false;

  const stopWatching = () => {
    if (watcher !== null) {
      clearInterval(watcher);
      watcher = null;
    }
  };

  const watch = () => {
    stopWatching();
    nudges = 0;
    moved = false;
    deadline = Date.now() + SETTLE_MS;
    watcher = setInterval(() => {
      const current = snapshot();
      if (!sameBox(current, settled)) {
        settled = current;
        moved = true;
        deadline = Date.now() + SETTLE_MS;
        return;
      }
      if (Date.now() < deadline) return;
      if (moved) {
        stopWatching();
        return;
      }
      if (nudges >= MAX_NUDGES) {
        stopWatching();
        return;
      }
      nudges += 1;
      forceViewportReflow();
      const after = snapshot();
      if (!sameBox(after, settled)) {
        settled = after;
        stopWatching();
        return;
      }
      settled = after;
      deadline = Date.now() + SETTLE_MS;
    }, POLL_INTERVAL_MS);
  };

  const onResize = () => {
    if (watcher === null) settled = snapshot();
  };
  const onOrientationChange = () => {
    const current = snapshot();
    if (current.angle === settled.angle) return;
    if (!sameBox(current, settled)) {
      settled = current;
      return;
    }
    if (axisOf(current.angle) === axisOf(settled.angle)) {
      settled = current;
      return;
    }
    watch();
  };
  const onPageShow = () => {
    if (watcher === null) settled = snapshot();
  };

  window.addEventListener("resize", onResize);
  window.addEventListener("orientationchange", onOrientationChange);
  window.addEventListener("pageshow", onPageShow);

  return () => {
    stopWatching();
    window.removeEventListener("resize", onResize);
    window.removeEventListener("orientationchange", onOrientationChange);
    window.removeEventListener("pageshow", onPageShow);
  };
}
