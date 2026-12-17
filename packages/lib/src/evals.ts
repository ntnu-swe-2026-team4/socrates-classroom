export interface EvalSample {
  readonly latencyMs: number;
  readonly score: number | null;
}

export interface EvalSummary {
  readonly n: number;
  readonly unavailable: number;
  readonly meanScore: number | null;
  readonly p50Ms: number;
  readonly p95Ms: number;
}

export interface BlindSource<L, V> {
  readonly caseId: string;
  readonly response: L;
  readonly variant: V;
}

export interface BlindEntry<L> {
  readonly caseId: string;
  readonly label: string;
  readonly response: L;
}

export interface BlindAssignment<V> {
  readonly caseId: string;
  readonly label: string;
  readonly variant: V;
}

export interface BlindPacket<L, V> {
  readonly entries: readonly BlindEntry<L>[];
  readonly assignments: readonly BlindAssignment<V>[];
}

export function seededShuffle<T>(items: readonly T[], seed: number): T[] {
  const shuffled = [...items];
  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let at = shuffled.length - 1; at > 0; at -= 1) {
    const swap = Math.floor(next() * (at + 1));
    const held = shuffled[at];
    const taken = shuffled[swap];
    if (held !== undefined && taken !== undefined) {
      shuffled[at] = taken;
      shuffled[swap] = held;
    }
  }
  return shuffled;
}

export function meanOf(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((total, value) => total + value, 0) / values.length;
}

export function percentileOf(values: readonly number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = (sorted.length - 1) * Math.min(Math.max(p, 0), 1);
  const lower = Math.floor(rank);
  const upper = Math.ceil(rank);
  const low = sorted[lower];
  const high = sorted[upper];
  if (low === undefined || high === undefined) return low ?? high ?? null;
  return low + (high - low) * (rank - lower);
}

export function summarizeEvalSamples(samples: readonly EvalSample[]): EvalSummary {
  const scores = samples.flatMap((sample) => (sample.score === null ? [] : [sample.score]));
  const latencies = samples.map((sample) => sample.latencyMs);
  return {
    n: samples.length,
    unavailable: samples.length - scores.length,
    meanScore: meanOf(scores),
    p50Ms: percentileOf(latencies, 0.5) ?? 0,
    p95Ms: percentileOf(latencies, 0.95) ?? 0,
  };
}

export function blindLabelOf(index: number): string {
  let label = "";
  let at = Math.floor(index);
  do {
    label = String.fromCharCode(65 + (at % 26)) + label;
    at = Math.floor(at / 26) - 1;
  } while (at >= 0);
  return label;
}

export function blindPacketOf<L, V>(sources: readonly BlindSource<L, V>[], seed: number): BlindPacket<L, V> {
  const caseIds = [...new Set(sources.map((source) => source.caseId))];
  const entries: BlindEntry<L>[] = [];
  const assignments: BlindAssignment<V>[] = [];
  for (const [offset, caseId] of caseIds.entries()) {
    const group = sources.filter((source) => source.caseId === caseId);
    const shuffled = seededShuffle(group, seed + offset);
    const labeled = shuffled.map((source, index) => ({
      caseId,
      label: blindLabelOf(index),
      response: source.response,
      variant: source.variant,
    }));
    for (const { caseId: id, label, response, variant } of labeled) {
      entries.push({ caseId: id, label, response });
      assignments.push({ caseId: id, label, variant });
    }
  }
  return { entries, assignments };
}
