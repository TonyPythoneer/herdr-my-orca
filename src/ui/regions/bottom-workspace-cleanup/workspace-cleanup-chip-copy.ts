import type { WorkspaceCleanupSnapshot } from "../../../config/definitions/workspace-cleanup-state.js";

export const WORKSPACE_CLEANUP_CHIP_COPY = {
  deleting: "Deleting workspaces",
  minimize: "Minimize cleanup progress",
  deletedSingle: "Deleted {{deleted}} of {{total}} workspace",
  deletedPlural: "Deleted {{deleted}} of {{total}} workspaces",
} as const;

export function progressText(snapshot: WorkspaceCleanupSnapshot): string {
  return `${snapshot.done}/${snapshot.total}`;
}

export function finishedTitle(snapshot: WorkspaceCleanupSnapshot): string {
  return snapshot.total === 1
    ? WORKSPACE_CLEANUP_CHIP_COPY.deletedSingle
        .replace("{{deleted}}", String(snapshot.done))
        .replace("{{total}}", String(snapshot.total))
    : WORKSPACE_CLEANUP_CHIP_COPY.deletedPlural
        .replace("{{deleted}}", String(snapshot.done))
        .replace("{{total}}", String(snapshot.total));
}
