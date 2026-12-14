import { closeOverlay } from "herdr";
import type { Context } from "gpui-kit";
import { HERDR__COMMAND_ID } from "@/settings/definitions/herdr-commands";
import { MOD__FILES_ID } from "@/settings/definitions/mod-ids";
import { run } from "@/app/apis/native/herdr/core-routing";
import {
  conflictResolutions,
  isKeepDeletion,
  type Entry,
  type Resolution,
} from "@/app/models/source-control/change-status";
import { copyText, reveal } from "@/app/apis/system/clipboard";
import { type OperationTarget } from "@/app/models/source-control/operation-target";
import { hostProps, location } from "@/app/components/right-sidebar/workspace-location";
import { getMainChangesView } from "@/app/components/right-sidebar/main-changes-view";
import {
  absolutePath,
  platformRevealLabel,
  relPath,
  RESOLUTION,
} from "@/app/components/right-sidebar/change-presentation";

export type EntryItem = {
  id: string | number;
  label: string;
  icon: string;
  onActivate: (clickCx: Context) => void;
  enabled?: boolean;
};

export type EntryMenu = {
  entry: Entry;
  close: () => void;
  view: EntryItem;
  copyPath: EntryItem;
  copyRelativePath: EntryItem;
  reveal: EntryItem;
  explorer: EntryItem;
  resolutions: EntryItem[];
};

function overlayCloser(overlay: string | undefined): () => void {
  return () => {
    if (overlay) closeOverlay(overlay);
  };
}

function viewEntryDiff(target: OperationTarget, entry: Entry): void {
  const main = getMainChangesView();
  if (main?.matchesTarget(target)) main.openDiff(entry, target.root, target.on);
}

function openEntryInExplorer(target: OperationTarget, entry: Entry, abs: string): void {
  if (!getMainChangesView()?.matchesTarget(target)) return;
  const cwd = location().cwd;
  const file = cwd ? relPath(cwd, abs) : entry.path;
  run(HERDR__COMMAND_ID.tabNew, { mod: MOD__FILES_ID, props: { file } });
}

function resolutionEntryItems(
  entry: Entry,
  target: OperationTarget,
  resolutions: Resolution[],
): EntryItem[] {
  return resolutions.map((r) => {
    const [icon, title] = RESOLUTION[r];
    return {
      id: `resolution-${r}`,
      label: title,
      icon: icon.replace(/\.svg$/, ""),
      onActivate: (clickCx: Context) => {
        const main = getMainChangesView();
        if (main?.matchesTarget(target)) main.resolveConflict(entry, r, clickCx, target);
      },
      enabled: !isKeepDeletion(r),
    };
  });
}

export function entryMenu(): EntryMenu | null {
  const { entry, target } = hostProps() ?? {};
  if (!entry || !target) return null;
  const abs = absolutePath(target.root, entry.path);
  return {
    entry,
    close: overlayCloser(hostProps()?.overlay),
    view: { id: 0, label: "View", icon: "eye", onActivate: () => viewEntryDiff(target, entry) },
    copyPath: {
      id: 1,
      label: "Copy Path",
      icon: "copy",
      onActivate: (clickCx) => void copyText(abs, clickCx),
    },
    copyRelativePath: {
      id: 2,
      label: "Copy Relative Path",
      icon: "copy",
      onActivate: (clickCx) => void copyText(entry.path, clickCx),
    },
    reveal: {
      id: 3,
      label: platformRevealLabel(),
      icon: "external-link",
      onActivate: () => void reveal(abs, false),
      enabled: entry.status !== "D",
    },
    explorer: {
      id: 4,
      label: "Open in File Explorer",
      icon: "folder-open",
      onActivate: () => openEntryInExplorer(target, entry, abs),
    },
    resolutions: resolutionEntryItems(
      entry,
      target,
      entry.section === "conflicts" ? conflictResolutions(entry.xy) : [],
    ),
  };
}
