import { openOverlay } from "@/app/apis/native/herdr/core-routing";
import { MOD__BOTTOM_RESOURCE_MANAGER_ID } from "@/settings/definitions/mod-ids";
import { workspaceCleanupScanReadyState } from "@/app/stores/workspace/workspace-cleanup-state";
import {
  WORKSPACE_SPACE__PANEL_HEIGHT_PX,
  WORKSPACE_SPACE__PANEL_HEIGHT_SHARE,
  WORKSPACE_SPACE__PANEL_HORIZONTAL_MARGIN_PX,
  WORKSPACE_SPACE__PANEL_WIDTH_PX,
} from "@/settings/ui-settings/workspace-space-layout";
import type { HoverTooltipLine } from "@/app/components/hover-tooltip";
import type { WorkspaceSpaceSnapshot } from "@/app/stores/workspace/workspace-space";

export const MANAGER_BUTTON_IDENTITY = "open-manager";

export const WORKSPACE_SPACE_COPY = {
  label: "Clean up workspaces",
  notScanned: "Not scanned",
  scanned: "Scanned",
  scanFailed: "Scan failed",
  updated: "Updated",
  scan: "Scan",
  rescan: "Rescan",
  retry: "Retry",
  cancel: "Cancel",
  seeStorage: "See where workspace storage goes",
  review: "Review",
  noScan: "Workspace disk usage is not scanned.",
  scanning: "Scanning workspace sizes.",
  scanningShort: "Scanning",
  cancelling: "Cancelling scan",
  reclaimable: "{{size}} reclaimable",
  linked: "Linked worktrees",
  noRows: "No workspace rows were available from the scan.",
} as const;

export function spaceRowLabel(snapshot: WorkspaceSpaceSnapshot): string {
  if (snapshot.state === "scanning") return WORKSPACE_SPACE_COPY.scanningShort;
  if (snapshot.state === "cancelling") return WORKSPACE_SPACE_COPY.cancelling;
  if (snapshot.state === "failed") return WORKSPACE_SPACE_COPY.scanFailed;
  if (snapshot.scannedAt === null) return WORKSPACE_SPACE_COPY.notScanned;
  if (snapshot.workspaces.length === 0) return WORKSPACE_SPACE_COPY.noRows;
  const total = snapshot.workspaces
    .filter((row) => !row.main && row.changedFiles?.length === 0)
    .reduce((sum, row) => sum + (row.sizeBytes ?? 0), 0);
  return WORKSPACE_SPACE_COPY.reclaimable.replace("{{size}}", formatSpaceSize(total));
}

export function spaceRowAction(snapshot: WorkspaceSpaceSnapshot): string {
  if (snapshot.state === "scanning") return WORKSPACE_SPACE_COPY.cancel;
  if (snapshot.state === "cancelling") return WORKSPACE_SPACE_COPY.cancelling;
  if (snapshot.state === "failed") return WORKSPACE_SPACE_COPY.retry;
  return snapshot.scannedAt === null ? WORKSPACE_SPACE_COPY.scan : WORKSPACE_SPACE_COPY.rescan;
}

export function spaceTooltipLines(
  snapshot: WorkspaceSpaceSnapshot,
  label: string,
): HoverTooltipLine[] {
  if (snapshot.scannedAt === null)
    return [
      { text: snapshot.error ?? WORKSPACE_SPACE_COPY.noScan },
      { text: WORKSPACE_SPACE_COPY.seeStorage },
    ];
  const total = snapshot.workspaces
    .filter((row) => !row.main && row.changedFiles?.length === 0)
    .reduce((sum, row) => sum + (row.sizeBytes ?? 0), 0);
  return [
    { text: snapshot.error ?? label },
    { text: `${WORKSPACE_SPACE_COPY.scanned} ${snapshot.workspaces.length}` },
    { text: `${WORKSPACE_SPACE_COPY.linked} · ${formatSpaceSize(total)}` },
    {
      text: `${WORKSPACE_SPACE_COPY.updated} ${new Date(snapshot.scannedAt).toLocaleString()}`,
    },
  ];
}

export function workspaceSpaceScanReady(): boolean {
  return workspaceCleanupScanReadyState.get() === true;
}

export function openSpaceManager(): void {
  const viewport = (
    globalThis.window as { viewport_size?(): { width: number; height: number } } | undefined
  )?.viewport_size?.();
  openOverlay({
    mod: MOD__BOTTOM_RESOURCE_MANAGER_ID,

    kind: "dialog",

    key: "space-manager",
    modal: false,
    width: viewport
      ? Math.max(
          1,
          Math.min(
            WORKSPACE_SPACE__PANEL_WIDTH_PX,
            viewport.width - WORKSPACE_SPACE__PANEL_HORIZONTAL_MARGIN_PX * 2,
          ),
        )
      : 0.9,
    height: viewport
      ? Math.max(
          1,
          Math.min(
            WORKSPACE_SPACE__PANEL_HEIGHT_PX,
            viewport.height * WORKSPACE_SPACE__PANEL_HEIGHT_SHARE,
          ),
        )
      : WORKSPACE_SPACE__PANEL_HEIGHT_SHARE,
    props: { route: "space-manager" },
  });
}

export function formatSpaceSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}
