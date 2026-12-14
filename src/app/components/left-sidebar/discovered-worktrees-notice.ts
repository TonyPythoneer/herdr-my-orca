import type { Context } from "gpui-kit";
import type { PlanRow } from "@/app/services/worktrees/worktree-plan";

export type Notice = {
  repo: string;
  rows: readonly PlanRow[];
  expanded: boolean;
  toggle(cx: Context): void;
  keepHidden(cx: Context): void;
  show(cx: Context): void;
};

export function worktreesByParent(rows: readonly PlanRow[]): [string, string[]][] {
  const groups = new Map<string, string[]>();
  for (const { w } of rows) {
    const parent = w.folder?.replace(/\/+$/, "").replace(/\/[^/]*$/, "") || "/";
    const group = groups.get(parent) ?? [];
    group.push(w.name ?? w.folder ?? "");
    groups.set(parent, group);
  }
  return [...groups];
}
