export const title = "RoutingLedger: leases and cooldown for one credential";

const leasePhase = (v) => {
  if (v.activeCount === 0 && v.tombCount === 0) return "No leases";
  if (v.activeCount === 0) return "Only a swept lease (tombstone)";
  if (v.activeCount === 2) return "Concurrency full (2 in flight)";
  return "1 lease in flight";
};

const coolPhase = (v) => (v.cool === "cooling" ? "Cooling" : "Healthy");

export const state = (v) => ({
  Leases: leasePhase(v),
  Cooldown: coolPhase(v),
});

export const group = (v) => {
  if (v.cool === "cooling") return "cooling";
  if (v.activeCount > 0) return "serving";
  return "idle";
};

export const colors = { idle: "yellow", serving: "blue", cooling: "orange" };

export const step = (action, from, to) => {
  switch (action) {
    case "Reserve":
      return "a call reserves capacity";
    case "SettleOk":
      return "the call settles clean";
    case "CallerAbortGraceful":
      return "the user cancels, no failure counted";
    case "SettleFailProvider":
      return "the provider fails, a verdict is counted";
    case "CallerAbortThrows":
      return "the user cancels, but the provider is blamed";
    case "Release":
      return "the lease is released without a verdict";
    case "Sweep":
      return "the TTL sweep reclaims a lease";
    case "TombSettleOk":
      return "a late verdict lands on the tombstone";
    case "TombSettleFailProvider":
      return "a late provider verdict lands on the tombstone";
    case "TombSettleFailAbort":
      return "a late cancel verdict lands on the tombstone";
    case "TombExpire":
      return "the tombstone expires";
    case "CooldownPasses":
      return "the cooldown expires";
    default:
      return null;
  }
};
