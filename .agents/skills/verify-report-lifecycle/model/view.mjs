export const title = "Report lifecycle for one finished activity";

const LABELS = {
  none: "No report yet",
  pending: "Report queued",
  generating: "Report generating",
  ready: "Report ready",
  partial: "Partial report saved",
  failed: "Report failed",
  unreadable: "Unreadable saved report",
};

const wfPhase = (v) => (v.wfAlive.includes(v.episode) ? "Current run live" : "No live run");

export const state = (v) => ({
  Report: v.status === "unreadable" && v.retryEp > 0 ? "Checking for a competing repair" : (LABELS[v.status] ?? v.status),
  Workflow: wfPhase(v),
});

export const group = (v) => {
  if (v.status === "none" || v.status === "pending") return "waiting";
  if (v.status === "generating") return "working";
  return "settled";
};

export const colors = { waiting: "yellow", working: "blue", settled: "teal" };

export const step = (action, from, to) => {
  const again = from.status !== "none";
  switch (action) {
    case "ObserveUnreadable":
      return "the teacher requests recovery of an unreadable report";
    case "RepairUnreadable":
      return "a concurrent repair restores the report";
    case "RetryUnreadable":
      if (to.launch === "interrupted") return "the launch stops after the reservation";
      if (to.launch === "lostAck") return "the workflow starts and its acknowledgement is lost";
      return to.wfAlive.includes(to.episode)
        ? "the report is still unreadable, so a new run starts"
        : "the report is still unreadable and the new run fails to launch";
    case "TeacherFinish":
      if (to.launch === "interrupted") return "the launch stops after the reservation";
      if (to.launch === "lostAck") return "the workflow starts and its acknowledgement is lost";
      return to.wfAlive.includes(to.episode)
        ? again
          ? "the teacher regenerates the report"
          : "the teacher finishes the activity"
        : `${again ? "the teacher regenerates, but the workflow fails to launch" : "the teacher finishes, but the workflow fails to launch"}`;
    case "CompensateLaunch":
      return from.status !== to.status
        ? "the rejected launch fails the current pending report"
        : "the report no longer matches the pending reservation";
    case "ReclaimExpired":
      return "an authorized read reclaims the expired launch";
    case "WfProgress":
      return "the current run advances generation progress";
    case "WfMarkGenerating":
      return "the run starts generating";
    case "WfSucceed":
      return to.status === "ready" ? "the report finishes" : "the run saves partial results";
    case "WfFail":
      return "the run fails and marks the report";
    case "WfSuperseded":
      return "the workflow no longer owns a writable reservation";
    default:
      return null;
  }
};
