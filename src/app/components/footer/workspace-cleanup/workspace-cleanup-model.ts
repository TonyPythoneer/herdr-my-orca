import type { MouseButtonEvent } from "gpui-kit";
import type { WorkspaceCleanupSnapshot } from "@/settings/definitions/workspace-cleanup-state";

export type WorkspaceCleanupPopupEvent = Pick<MouseButtonEvent, "position"> &
  Partial<Pick<MouseButtonEvent, "bounds">>;

export type WorkspaceCleanupChipHandlers = {
  onPointer: (event: WorkspaceCleanupPopupEvent) => void;
  pointer: () => WorkspaceCleanupPopupEvent | undefined;
  onTrigger: (snapshot: WorkspaceCleanupSnapshot, event: WorkspaceCleanupPopupEvent) => void;
};

export type WorkspaceCleanupModel =
  | {
      kind: "card";
      overlay: string;
      snapshot: WorkspaceCleanupSnapshot | null;
      dismiss: () => void;
    }
  | {
      kind: "bar";
      snapshot: WorkspaceCleanupSnapshot;
      minimized: boolean;
      fading: boolean;
      handlers: WorkspaceCleanupChipHandlers;
    }
  | { kind: "hidden" };
