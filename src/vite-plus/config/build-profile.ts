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

export function profileFromArgs(args: readonly string[]): BuildProfile {
  if (args.length === 0) return "production";
  if (args.length !== 2 || args[0] !== "--profile")
    throw new Error("expected no arguments or --profile <production|profiling|debug>");
  return parseBuildProfile(args[1]);
}
