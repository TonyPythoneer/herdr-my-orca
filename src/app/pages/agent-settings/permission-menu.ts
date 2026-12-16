import type { Context } from "gpui-kit";
import { PRODUCT_ASSET_PREFIX__ASSETS } from "@/settings/definitions/product-assets";
import { AGENT_SETTINGS__SHARED_ASSET_PATHS } from "@/settings/definitions/agent-settings-assets";
import {
  PERMISSION_DESCRIPTIONS,
  PERMISSION_LABELS,
  permissionChoices,
  type Permissions,
  type PermissionChoice,
} from "@/app/services/agent/permissions";
import type { AgentSettingRow } from "@/app/pages/agent-settings/agent-settings-types";
import { sharedAsset as sharedAssetPath } from "@/app/runtime/assets";

const AGENT_OWN = "Terminals and chats follow the agent's own permission settings.";
const DETAIL_NAMES = 3;

type OwnerLike = {
  permissions: Permissions;
  setDefaultPermission: (choice: PermissionChoice, cx: Context) => unknown;
  setAgentPermission: (
    row: AgentSettingRow,
    choice: PermissionChoice | "default",
    cx: Context,
  ) => unknown;
};
type RowLike = AgentSettingRow;

function choiceDetail(choice: string, names: string[]): string | null {
  if (choice === "own") return null;
  if (names.length === 0) return "No installed agent supports this choice";
  const extra = names.length > DETAIL_NAMES ? ` +${names.length - DETAIL_NAMES}` : "";
  return `${names.slice(0, DETAIL_NAMES).join(", ")}${extra}`;
}

export type MenuItem = {
  id: string;
  label: string;
  choice?: string | null;
  warn?: boolean;
  separator?: boolean;
  selected?: boolean;
  suffix?: { choice: string; label: string; warn?: boolean };
  description?: string;
  detail?: string | null;
  onPick: (cx: Context) => void;
};

export function defaultPermissionItems(owner: OwnerLike, managed: RowLike[]): MenuItem[] {
  const permissions = owner.permissions;
  const defaultChoice = permissions.default ?? "ask";
  const actions = owner;
  const order = ["ask", "auto", "full-access", "own"] as const;
  return order.map((choice) => {
    const names = managed
      .filter((row) => (permissionChoices(row.key) ?? []).includes(choice))
      .map((row) => row.name);
    return {
      id: choice,
      label: PERMISSION_LABELS[choice as keyof typeof PERMISSION_LABELS],
      description: PERMISSION_DESCRIPTIONS[choice as keyof typeof PERMISSION_DESCRIPTIONS],
      detail: choiceDetail(choice, names),
      choice,
      warn: choice === "full-access",
      separator: choice === "own",
      selected: defaultChoice === choice,
      onPick: (cx) => {
        void actions.setDefaultPermission(choice, cx);
      },
    };
  });
}

export function agentPermissionItems(owner: OwnerLike, row: RowLike): MenuItem[] {
  const choices = permissionChoices(row.key) ?? [];
  const inherited = owner.permissions.default ?? "ask";

  const following =
    choices.includes(inherited) && !row.permissionOverride && row.permission !== "custom";
  const items: MenuItem[] = [];

  if (choices.includes(inherited)) {
    items.push(makeDefaultItem(inherited, following, owner, row));
  }

  for (const choice of choices) {
    if (choice === "own") continue;
    items.push(makeChoiceItem(choice, following, owner, row));
  }

  items.push(makeOwnItem(following, owner, row, items.length > 0));
  return items;
}

function makeDefaultItem(
  inherited: string,
  following: boolean,
  owner: OwnerLike,
  row: RowLike,
): MenuItem {
  const actions = owner;
  return {
    id: "default",
    label: "Same as all agents",
    choice: null,
    suffix: {
      choice: inherited,
      label: PERMISSION_LABELS[inherited as keyof typeof PERMISSION_LABELS],
      warn: inherited === "full-access",
    },
    selected: following,
    onPick: (cx) => {
      void actions.setAgentPermission(row, "default", cx);
    },
  };
}

function makeChoiceItem(
  choice: PermissionChoice,
  following: boolean,
  owner: OwnerLike,
  row: RowLike,
): MenuItem {
  const actions = owner;
  return {
    id: choice,
    label: PERMISSION_LABELS[choice as keyof typeof PERMISSION_LABELS],
    description: PERMISSION_DESCRIPTIONS[choice as keyof typeof PERMISSION_DESCRIPTIONS],
    choice,
    warn: choice === "full-access",
    separator: false,
    selected: !following && row.permission === choice,
    onPick: (cx) => {
      void actions.setAgentPermission(row, choice, cx);
    },
  };
}

function makeOwnItem(
  following: boolean,
  owner: OwnerLike,
  row: RowLike,
  hasPrev: boolean,
): MenuItem {
  const actions = owner;
  return {
    id: "own",
    label: `Use ${String(row.name)}'s own settings`,
    description: AGENT_OWN,
    choice: "own",
    separator: hasPrev,
    selected: !following && row.permission === "own",
    onPick: (cx) => {
      void actions.setAgentPermission(row, "own", cx);
    },
  };
}

export function permissionNote(
  row: { permission: string; permissionOverride: boolean },
  inheritedLabel: string,
): string {
  if (row.permission === "custom") {
    return "This command sets its own permission flags; a choice here replaces them.";
  }
  if (row.permissionOverride) {
    return `Set for this agent; every other agent follows ${inheritedLabel}.`;
  }
  return `Follows all agents (${inheritedLabel}).`;
}

const ICONS = {
  own: "square-terminal",
  custom: "square-terminal",
  ask: "hand",
  auto: "shield-check",
  "full-access": "shield-alert",
} as const;

type IconChoice = keyof typeof ICONS;

function isIconChoice(choice: string): choice is IconChoice {
  return Object.hasOwn(ICONS, choice);
}

export function permissionIconName(choice: string): string {
  return isIconChoice(choice) ? ICONS[choice] : ICONS.own;
}

export function sharedAsset(path: string): string {
  return sharedAssetPath(PRODUCT_ASSET_PREFIX__ASSETS, AGENT_SETTINGS__SHARED_ASSET_PATHS, path);
}

export type PermissionSelectSpec = {
  id: string;
  label: string;
  choice: string;
  prefix?: string;
  warn?: boolean;
  open: boolean;
  active?: number | null;
  width?: number;
  items: MenuItem[];
  onOpenChange: (open: boolean, cx: Context) => void;
};
