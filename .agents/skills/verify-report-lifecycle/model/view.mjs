export const title = "Report lifecycle for one finished activity";

const LABELS = {
  none: "No report yet",
  pending: "Report queued",
  generating: "Report generating",
  ready: "Report ready",
  partial: "Partial report saved",
  failed: "Report failed",
};

const wfPhase = (v) => (v.wfAlive.includes(v.episode) ? "Current run live" : "No live run");

export const state = (v) => ({
  Report: LABELS[v.status] ?? v.status,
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
    case "TeacherFinish":
      if (to.launch === "interrupted") return "the report reservation survives an interrupted launch";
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
      return "an authorized read reclaims an expired report reservation";
    case "WfProgress":
      return "the current run advances generation progress";
    case "WfMarkGenerating":
      return "the run starts generating";
    case "WfSucceed":
      return to.status === "ready" ? "the report finishes" : "the run saves partial results";
    case "WfFail":
      return "the run fails and marks the report";
    case "WfSuperseded":
      return "the run no longer owns a writable reservation";
    default:
      return null;
  }
};
