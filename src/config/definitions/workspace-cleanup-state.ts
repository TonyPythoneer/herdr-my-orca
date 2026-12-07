import { MOD__BOTTOM_WORKSPACE_CLEANUP_ID } from "@/config/definitions/mod-ids";

export const WORKSPACE_CLEANUP__SNAPSHOT_KEY = `${MOD__BOTTOM_WORKSPACE_CLEANUP_ID}.snapshot`;
export const WORKSPACE_CLEANUP__ACTION_KEY = `${MOD__BOTTOM_WORKSPACE_CLEANUP_ID}.action`;
export const WORKSPACE_CLEANUP__SCAN_READY_KEY = `${MOD__BOTTOM_WORKSPACE_CLEANUP_ID}.scan-ready`;

export type WorkspaceCleanupSnapshot = {
  runId: string;
  done: number;
  total: number;
  failures: number;
  finished: boolean;
  minimized: boolean;
};

export type WorkspaceCleanupAction = { type: "toggle-card"; runId: string };
