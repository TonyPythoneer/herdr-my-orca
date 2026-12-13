import {
  WORKSPACE_CLEANUP__ACTION_KEY,
  WORKSPACE_CLEANUP__SCAN_READY_KEY,
  WORKSPACE_CLEANUP__SNAPSHOT_KEY,
  type WorkspaceCleanupSnapshot,
} from "@/settings/definitions/workspace-cleanup-state";
import { defineState, type SharedState } from "@/app/stores/shared-state";

export type WorkspaceCleanupAction = { type: "toggle-card"; runId: string };

function parseSnapshot(raw: unknown): WorkspaceCleanupSnapshot | undefined {
  if (raw === null || typeof raw !== "object") return undefined;
  const snapshot = raw as Partial<WorkspaceCleanupSnapshot>;
  if (
    typeof snapshot.runId === "string" &&
    Number.isFinite(snapshot.done) &&
    Number.isFinite(snapshot.total) &&
    Number.isFinite(snapshot.failures) &&
    typeof snapshot.finished === "boolean" &&
    typeof snapshot.minimized === "boolean"
  ) {
    return snapshot as WorkspaceCleanupSnapshot;
  }
  return undefined;
}

export const workspaceCleanupSnapshotState: SharedState<WorkspaceCleanupSnapshot | null> =
  defineState(WORKSPACE_CLEANUP__SNAPSHOT_KEY, {
    init: () => null,
    parse: (raw) => (raw === null ? null : parseSnapshot(raw)),
  });

export const workspaceCleanupActionState: SharedState<WorkspaceCleanupAction | null> = defineState(
  WORKSPACE_CLEANUP__ACTION_KEY,
  {
    init: () => null,
    parse: (raw) => {
      if (raw === null || typeof raw !== "object") return undefined;
      const action = raw as Partial<WorkspaceCleanupAction>;
      return action.type === "toggle-card" && typeof action.runId === "string"
        ? (action as WorkspaceCleanupAction)
        : undefined;
    },
  },
);

export const workspaceCleanupScanReadyState: SharedState<boolean> = defineState(
  WORKSPACE_CLEANUP__SCAN_READY_KEY,
  {
    init: () => false,
    parse: (raw) => (typeof raw === "boolean" ? raw : undefined),
  },
);
