import type { AxeResults, Result } from "axe-core";

export const FAILING_IMPACTS = new Set(["serious", "critical"]);

export function failingViolations(results: AxeResults): Result[] {
  return results.violations.filter((violation) => violation.impact != null && FAILING_IMPACTS.has(violation.impact));
}

export function violationReport(violations: readonly Result[]): string[] {
  return violations.map((violation) => {
    const targets = violation.nodes
      .slice(0, 5)
      .map((node) => node.target.join(" "))
      .join(" | ");
    return `${violation.id} (${violation.impact}): ${targets}`;
  });
}

export function failingRules(results: AxeResults): string[] {
  return failingViolations(results).map((violation) => violation.id);
}
