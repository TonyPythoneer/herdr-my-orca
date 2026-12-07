export type BuildProfile = "production" | "profiling" | "debug";

declare const __ORCA_BUILD_PROFILE__: BuildProfile;
declare const __ORCA_BUILD_ID__: string;

export const BUILD_PROFILE: BuildProfile =
  typeof __ORCA_BUILD_PROFILE__ === "undefined" ? "production" : __ORCA_BUILD_PROFILE__;
export const BUILD_ID: string =
  typeof __ORCA_BUILD_ID__ === "undefined" ? "unbuilt" : __ORCA_BUILD_ID__;
