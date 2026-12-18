export const BUILD_PROFILES = ["production", "profiling", "debug"] as const;

export type BuildProfile = (typeof BUILD_PROFILES)[number];

export function parseBuildProfile(value: string | undefined): BuildProfile {
  switch (value) {
    case undefined:
    case "":
    case "production":
      return "production";
    case "profiling":
    case "debug":
      return value;
    default:
      throw new Error(
        `build profile must be one of ${BUILD_PROFILES.join(", ")}; received ${value}`,
      );
  }
}

export const NATIVE_ORCA_ENTRIES: Record<BuildProfile, string> = {
  production: "src/app/runtime/native-orca.ts",
  profiling: "src/devtools/runtime/observed.ts",
  debug: "src/devtools/runtime/debug.ts",
};

export const DEVTOOLS_ENTRY = {
  mod: "MOD__DEVTOOLS_ID",
  file: "main.js",
  source: "src/devtools/runtime/native-devtools.ts",
} as const;

export function includesDevtools(profile: BuildProfile): profile is "debug" {
  return profile === "debug";
}

export function includesInstrumentation(
  profile: BuildProfile,
): profile is Exclude<BuildProfile, "production"> {
  return profile !== "production";
}

export function profileFromArgs(args: readonly string[]): BuildProfile {
  if (args.length === 0) return "production";
  if (args.length !== 2 || args[0] !== "--profile")
    throw new Error("expected no arguments or --profile <production|profiling|debug>");
  return parseBuildProfile(args[1]);
}
