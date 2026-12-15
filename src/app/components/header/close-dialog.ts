import type { FocusHandle } from "gpui-kit";
import { closeOverlay, spaces } from "herdr";
import { PANE__COMMAND_ID } from "@/settings/definitions/pane-commands";
import { run } from "@/app/apis/native/herdr/core-routing";
import { closePlan } from "@/app/services/tabs/close-plan";
import type { ConfirmClose, HeaderProps } from "@/app/models/layout";

export type DialogView = {
  dontAskAgain?: boolean;
  handle?: FocusHandle;
};

export type DialogCopy = { title: string; desc: string; confirmLabel: string };

export function dialogCopy(kind: string, cfg: ConfirmClose): DialogCopy {
  if (kind === "agent")
    return {
      title: "Stop this agent?",
      desc: "Closing this terminal will stop the agent's current work.",
      confirmLabel: "Stop Agent",
    };
  if (kind === "pinned")
    return {
      title: "Close pinned tab?",
      desc: "This tab is pinned. Are you sure you want to close it?",
      confirmLabel: "Close",
    };
  if (kind !== "bulk")
    return {
      title: "Stop running command?",
      desc: "Closing this terminal will stop the command running inside it.",
      confirmLabel: "Stop and Close",
    };
  return { ...bulkCopy(cfg), confirmLabel: "Close tabs" };
}

function bulkCopy(cfg: ConfirmClose): { title: string; desc: string } {
  const title = bulkTitle(cfg.scope);
  const n = (cfg.tabIds ?? []).length;
  return {
    title,
    desc: `${n} ${n === 1 ? "tab" : "tabs"} will be closed. Pinned tabs will stay open.`,
  };
}

function bulkTitle(scope: string | undefined): string {
  if (scope === "others") return "Close other tabs?";
  if (scope === "right") return "Close tabs to the right?";
  if (scope === "left") return "Close tabs to the left?";
  return "Close tabs?";
}

function rememberChoice(kind: string): void {
  try {
    if (kind === "pinned") {
      localStorage.setItem("orca.confirmClosePinnedTab", "false");
    } else if (kind === "agent" || kind === "command") {
      localStorage.setItem("orca.skipCloseTerminalWithRunningProcessConfirm", "true");
    }
  } catch {}
}

export function closeTabs(view: DialogView, p: HeaderProps, cfg: ConfirmClose, kind: string): void {
  if (view.dontAskAgain) rememberChoice(kind);
  closeOverlay(p.overlay as string);
  if (cfg.tabId) {
    run(PANE__COMMAND_ID.closeTab, { id: cfg.tabId });
  } else if (cfg.tabIds) {
    for (const [command, args] of closePlan(spaces(), cfg.tabIds)) run(command, args);
  }
}
