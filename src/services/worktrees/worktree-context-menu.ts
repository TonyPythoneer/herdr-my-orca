import type { GitKind } from "@/models/source-control/checkout-kind";
import type { MenuTarget } from "@/services/tabs/context-menu-types";

export function worktreeFacts(
  target: MenuTarget,
  git: GitKind | null,
): { linked: boolean; repo: boolean } {
  const known = typeof target.linked === "boolean";
  return { linked: known ? Boolean(target.linked) : git === "linked", repo: known || git !== null };
}
