import type { Context } from "gpui-kit";
import {
  SOURCE_CONTROL__DISCARD_ALL_BUTTON_ID_PREFIX,
  SOURCE_CONTROL__DISCARD_FILE_BUTTON_ID_PREFIX,
  SOURCE_CONTROL__RESOLVE_CONFLICT_BUTTON_ID_PREFIX,
  SOURCE_CONTROL__STAGE_ALL_BUTTON_ID_PREFIX,
  SOURCE_CONTROL__STAGE_FILE_BUTTON_ID_PREFIX,
  SOURCE_CONTROL__UNSTAGE_ALL_BUTTON_ID_PREFIX,
  SOURCE_CONTROL__UNSTAGE_FILE_BUTTON_ID_PREFIX,
} from "@/settings/definitions/ui-ids/source-control-ids";
import {
  conflictResolutions,
  isKeepDeletion,
  type Entry,
  type Section,
} from "@/app/models/source-control/change-status";
import { RESOLUTION } from "@/app/components/right-sidebar/change-presentation";
import type { ChangesHost } from "@/app/components/right-sidebar/changes-host";

export type ActionSpec = {
  id: string;
  icon: string;
  title: string;
  enabled: boolean;
  onActivate: () => void;
};

export type SectionGroup = { sectionKey: Section; label: string };

const SECTION_LABELS: [Section, string][] = [
  ["conflicts", "Conflicts"],
  ["changes", "Changes"],
  ["staged", "Staged Changes"],
];

export const isSelectedEntry = (host: ChangesHost, f: Entry): boolean =>
  host.openTarget?.path === f.path && host.openTarget?.section === f.section;

export function visibleSectionGroups(host: ChangesHost): SectionGroup[] {
  return SECTION_LABELS.filter(([sectionKey]) =>
    host.files.some((f) => f.section === sectionKey),
  ).map(([sectionKey, label]) => ({ sectionKey, label }));
}

export function rowButtons(host: ChangesHost, f: Entry, name: string, cx: Context): ActionSpec[] {
  const buttons: ActionSpec[] = [];
  if (f.section === "changes") {
    buttons.push({
      id: `${SOURCE_CONTROL__DISCARD_FILE_BUTTON_ID_PREFIX}${f.path}`,
      icon: f.fresh ? "trash.svg" : "undo.svg",
      title: f.fresh ? "Delete untracked file" : "Discard changes",
      enabled: !host.busy,
      onActivate: () => host.confirmDiscard(f, name, cx),
    });
    buttons.push({
      id: `${SOURCE_CONTROL__STAGE_FILE_BUTTON_ID_PREFIX}${f.path}`,
      icon: "plus.svg",
      title: "Stage",
      enabled: !host.busy,
      onActivate: () => host.stagePaths([f.path], cx),
    });
  } else if (f.section === "staged") {
    buttons.push({
      id: `${SOURCE_CONTROL__UNSTAGE_FILE_BUTTON_ID_PREFIX}${f.path}`,
      icon: "minus.svg",
      title: "Unstage",
      enabled: !host.busy,
      onActivate: () => host.unstagePaths([f.path], cx),
    });
  } else if (f.section === "conflicts") {
    for (const r of conflictResolutions(f.xy)) {
      const [icon, title] = RESOLUTION[r];
      buttons.push({
        id: `${SOURCE_CONTROL__RESOLVE_CONFLICT_BUTTON_ID_PREFIX}${r}-${f.path}`,
        icon,
        title,
        enabled: !host.busy && !isKeepDeletion(r),
        onActivate: () => host.resolveConflict(f, r, cx),
      });
    }
  }
  return buttons;
}

export function sectionBulkButtons(
  host: ChangesHost,
  sectionKey: Section,
  items: Entry[],
  cx: Context,
): ActionSpec[] {
  const bulk: ActionSpec[] = [];
  if (sectionKey !== "conflicts")
    bulk.push({
      id: `${SOURCE_CONTROL__DISCARD_ALL_BUTTON_ID_PREFIX}${sectionKey}`,
      icon: "undo.svg",
      title: "Discard all",
      enabled: !host.busy,
      onActivate: () =>
        host.confirmDiscardAll(
          sectionKey,
          items.map((f) => f.path),
          cx,
        ),
    });
  if (sectionKey === "changes")
    bulk.push({
      id: `${SOURCE_CONTROL__STAGE_ALL_BUTTON_ID_PREFIX}${sectionKey}`,
      icon: "plus.svg",
      title: "Stage all",
      enabled: !host.busy,
      onActivate: () =>
        host.stagePaths(
          items.map((f) => f.path),
          cx,
        ),
    });
  if (sectionKey === "staged")
    bulk.push({
      id: `${SOURCE_CONTROL__UNSTAGE_ALL_BUTTON_ID_PREFIX}${sectionKey}`,
      icon: "minus.svg",
      title: "Unstage all",
      enabled: !host.busy,
      onActivate: () =>
        host.unstagePaths(
          items.map((f) => f.path),
          cx,
        ),
    });
  return bulk;
}
