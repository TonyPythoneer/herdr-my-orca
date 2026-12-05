import {
  GIT_DIFF__MAX_ARGUMENT_BYTES,
  GIT_DIFF__MAX_PATHS_PER_COMMAND_COUNT,
} from "../../../config/system-settings/git-diff.js";

const NO_OPTIONAL_LOCKS = "--no-optional-locks";
const GIT_READ_CONFIG = ["-c", "core.fsmonitor=false", "-c", "diff.autoRefreshIndex=false"];
export const GIT_READ_OPTIONS = [NO_OPTIONAL_LOCKS, ...GIT_READ_CONFIG];
export const GIT_OPTIONS = [NO_OPTIONAL_LOCKS, "--literal-pathspecs", ...GIT_READ_CONFIG];

const BYTES_PER_CHARACTER = 3;

export function chunkPaths(paths: string[]): string[][] {
  const chunks: string[][] = [];
  let current: string[] = [],
    bytes = 0;
  for (const path of paths) {
    const size = path.length * BYTES_PER_CHARACTER + 1;
    if (
      current.length &&
      (current.length === GIT_DIFF__MAX_PATHS_PER_COMMAND_COUNT ||
        bytes + size > GIT_DIFF__MAX_ARGUMENT_BYTES)
    ) {
      chunks.push(current);
      current = [];
      bytes = 0;
    }
    current.push(path);
    bytes += size;
  }
  if (current.length) chunks.push(current);
  return chunks;
}
