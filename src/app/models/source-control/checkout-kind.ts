import { exec } from "herdr";

export type GitKind = "main" | "linked";

export async function classifyCheckout(folder: string, on: string | null): Promise<GitKind | null> {
  const top = await exec("git", ["rev-parse", "--show-toplevel"], { cwd: folder, on });
  const common = await exec("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], {
    cwd: folder,
    on,
  });
  if (top.code !== 0 || common.code !== 0) return null;
  return common.stdout.trim() === `${top.stdout.trim()}/.git` ? "main" : "linked";
}
