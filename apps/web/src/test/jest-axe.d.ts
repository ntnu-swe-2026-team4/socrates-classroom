declare module "jest-axe" {
  type AxeResults = import("axe-core").AxeResults;
  type RunOptions = import("axe-core").RunOptions;

  export type JestAxe = (html?: Element | string, options?: RunOptions) => Promise<AxeResults>;

  export const axe: JestAxe;

  export function configureAxe(options?: {
    disabledRules?: string | string[];
    globalOptions?: import("axe-core").Spec;
    rules?: RunOptions["rules"];
  }): JestAxe;
}
