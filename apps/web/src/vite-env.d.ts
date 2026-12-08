declare module "virtual:socrates-changelog" {
  export interface ChangelogRelease {
    readonly version: string;
    readonly date: string;
    readonly body: string;
  }

  export const CURRENT_VERSION: string;
  export const REPO_URL: string;
  export const CHANGELOG_RELEASES: readonly ChangelogRelease[];
}

declare module "virtual:socrates-vad-assets" {
  export const VAD_ASSET_BASE: string;
}
