import { GIT_READ_OPTIONS } from "@/app/apis/system/git/options";
import { exec, type ExecResult } from "herdr";

export async function isGitWorkTree(location: {
  cwd: string;
  on?: string | null;
}): Promise<boolean> {
  const result: ExecResult | null = await exec(
    "git",
    [...GIT_READ_OPTIONS, "rev-parse", "--show-toplevel"],
    location,
  ).catch(() => null);
  return result?.code === 0;
}
