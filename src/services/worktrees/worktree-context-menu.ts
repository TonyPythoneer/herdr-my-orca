import type { GitKind } from "../../models/source-control/checkout-kind.js";
import type { MenuTarget } from "../tabs/context-menu-types.js";

export function worktreeFacts(
  target: MenuTarget,
  git: GitKind | null,
): { linked: boolean; repo: boolean } {
  const known = typeof target.linked === "boolean";
  return { linked: known ? Boolean(target.linked) : git === "linked", repo: known || git !== null };
}
