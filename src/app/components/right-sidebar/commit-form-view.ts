import type { Context } from "gpui-kit";
import { CHANGES__PULL_REQUEST_ASSET_PATH } from "@/settings/definitions/changes-assets";
import type { ChangesHost } from "@/app/components/right-sidebar/changes-host";

export type ActionMenuItemSpec = {
  id: string;
  label: string;
  enabled: boolean;
  onActivate: (eventCx: Context) => void;
  icon?: string;
};

export function commitMenuSpecs(
  host: ChangesHost,
  canCommit: boolean,
): (ActionMenuItemSpec | "separator")[] {
  const unavailable = (id: string, label: string, icon?: string): ActionMenuItemSpec => ({
    id,
    label,
    enabled: false,
    onActivate: () => {},
    icon,
  });
  const online = Boolean(host.root);
  return [
    { id: "commit", label: "Commit", enabled: canCommit, onActivate: (cx) => host.runPrimary(cx) },
    unavailable("commit-and-push", "Commit & Push · destination binding unavailable"),
    "separator",
    unavailable("push", "Push · destination binding unavailable"),
    unavailable("force-push", "Force Push · destination binding unavailable"),
    {
      id: "create-pr",
      label: "Create PR…",
      enabled: online,
      onActivate: (cx) => host.openCreatePrDialog(cx),
      icon: CHANGES__PULL_REQUEST_ASSET_PATH,
    },
    unavailable(
      "push-and-create-pr",
      "Push & Create PR · target unavailable",
      CHANGES__PULL_REQUEST_ASSET_PATH,
    ),
    { id: "pull", label: "Pull", enabled: online, onActivate: (cx) => host.runPull(cx) },
    unavailable("sync", "Sync · target unavailable"),
    unavailable("rebase", "Rebase · base unavailable"),
    { id: "fetch", label: "Fetch", enabled: online, onActivate: (cx) => host.runFetch(cx) },
    unavailable("publish", "Publish · target unavailable"),
  ];
}
