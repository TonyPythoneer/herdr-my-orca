import {
  PRODUCT_ASSET_PREFIX__AGENT_SETTINGS,
  PRODUCT_ASSET_PREFIX__ASSETS,
  PRODUCT_ASSET__CHEVRON_DOWN_AGENT_SETTINGS_SVG,
} from "@/config/definitions/product-assets";
import { type Color, type Context, type NativeElement } from "gpui-kit";
import {
  AGENT_SETTINGS__PERMISSION_ITEM_ID_PREFIX,
  AGENT_SETTINGS__PERMISSION_MENU_ITEM_ID_PREFIX,
  AGENT_SETTINGS__PERMISSION_POPOVER_ID_PREFIX,
} from "@/config/definitions/ui-ids/agent-settings-ids";
import { AGENT_SETTINGS__SHARED_ASSET_PATHS } from "@/config/definitions/agent-settings-assets";
import {
  PERMISSION_DESCRIPTIONS,
  PERMISSION_LABELS,
  permissionChoices,
  type Permissions,
  type PermissionChoice,
} from "@/services/agent/permissions";
import { type PartsTheme } from "@/ui/pages/agent-settings/parts";
import type { AgentSettingRow } from "@/ui/pages/agent-settings/agent-settings-types";
import {
  AGENT_SETTINGS__PERMISSION_MENU_DEFAULT_WIDTH_PX,
  AGENT_SETTINGS__PERMISSION_ROW_ACTION_HEIGHT_PX,
  AGENT_SETTINGS__PERMISSION_ROW_NOTE_MIN_WIDTH_PX,
} from "@/config/ui-settings/agent-settings/agent-settings-page-layout";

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

type MenuItem = {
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

type PermissionRowOwner = Permissions;
type PermissionRowRow = Pick<AgentSettingRow, "permission" | "permissionOverride">;

export function permissionRow(
  owner: PermissionRowOwner,
  row: PermissionRowRow,
  {
    noteMinWidthPx = AGENT_SETTINGS__PERMISSION_ROW_NOTE_MIN_WIDTH_PX,
  }: { noteMinWidthPx?: number } = {},
): NativeElement {
  const inherited = owner.default ?? "ask";
  const inheritedLabel =
    PERMISSION_LABELS[inherited as keyof typeof PERMISSION_LABELS].toLowerCase();
  let noteText: string;
  if ((row.permission as string) === "custom") {
    noteText = "This command sets its own permission flags; a choice here replaces them.";
  } else if (row.permissionOverride as boolean) {
    noteText = `Set for this agent; every other agent follows ${inheritedLabel}.`;
  } else {
    noteText = `Follows all agents (${inheritedLabel}).`;
  }
  return (
    <v_flex w_full gap={6}>
      <div text_size={10} font_semibold text_color={$theme.dim}>
        PERMISSION
      </div>
      <h_flex w_full gap={10} items_center flex_wrap>
        <div flex_1 min_w={noteMinWidthPx} text_size={11} text_color={$theme.muted}>
          {noteText}
        </div>
      </h_flex>
    </v_flex>
  );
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

function sharedAsset(path: string): string {
  return (
    AGENT_SETTINGS__SHARED_ASSET_PATHS[path] ??
    `${PRODUCT_ASSET_PREFIX__ASSETS}${path.slice(path.lastIndexOf("/") + 1)}`
  );
}

function permissionIcon(choice: string, color: Color, size = 14): NativeElement {
  const name = isIconChoice(choice) ? ICONS[choice] : ICONS.own;
  return (
    <svg
      path={sharedAsset(`${PRODUCT_ASSET_PREFIX__AGENT_SETTINGS}${name}.svg`)}
      size={size}
      flex_none
      text_color={color}
    />
  );
}

function suffixChildren(suffix: NonNullable<MenuItem["suffix"]>): NativeElement[] {
  return [
    <div text_size={12} text_color={$theme.muted}>
      ·
    </div>,
    permissionIcon(suffix.choice, suffix.warn ? $theme.blocked : $theme.muted, 12),
    <div text_size={12} text_color={suffix.warn ? $theme.blocked : $theme.muted}>
      {suffix.label}
    </div>,
  ];
}

function menuSeparator({ heightPx = 1 }: { heightPx?: number } = {}): NativeElement {
  return <div w_full h={heightPx} my={4} bg={$theme.border} />;
}

function menuBullet(
  selected: boolean | undefined,
  { sizePx = 5 }: { sizePx?: number } = {},
): NativeElement {
  return (
    <div
      size={sizePx}
      mt={6}
      flex_none
      rounded_full
      bg={selected ? $theme.foreground : "#00000000"}
    />
  );
}

function menuItem(menuId: string, item: MenuItem, active: boolean): NativeElement {
  const textColor = item.warn ? $theme.blocked : $theme.foreground;
  const choice = item.choice ?? "";
  const description = item.description ?? "";
  const detail = item.detail ?? "";
  return (
    <v_flex w_full>
      {item.separator ? menuSeparator() : null}
      <h_flex
        id={`${AGENT_SETTINGS__PERMISSION_MENU_ITEM_ID_PREFIX}${menuId}-${item.id}`}
        w_full
        px={8}
        py={6}
        gap={8}
        items_start
        rounded={6}
        cursor_pointer
        bg={active ? $theme.hover : "#00000000"}
        hover={(style) => style.bg($theme.hover)}
        role="button"
        accessibility_label={item.label}
        on_click={(_event, cx) => item.onPick(cx)}
      >
        {menuBullet(item.selected)}
        <v_flex flex_1 min_w={0} gap={2}>
          <h_flex gap={6} items_center>
            {choice ? permissionIcon(choice, textColor) : null}
            <div text_size={12} font_medium text_color={textColor}>
              {item.label}
            </div>
            {item.suffix ? suffixChildren(item.suffix) : null}
          </h_flex>
          {description ? (
            <div text_size={11} line_height="15px" text_color={$theme.muted}>
              {description}
            </div>
          ) : null}
          {detail ? (
            <div text_size={10} text_color={$theme.dim}>
              {detail}
            </div>
          ) : null}
        </v_flex>
      </h_flex>
    </v_flex>
  );
}

type PermissionSelectSpec = {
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

function permissionChevron({ sizePx = 12 }: { sizePx?: number } = {}): NativeElement {
  return (
    <svg
      path={PRODUCT_ASSET__CHEVRON_DOWN_AGENT_SETTINGS_SVG}
      size={sizePx}
      flex_none
      text_color={$theme.muted}
    />
  );
}

function permissionTrigger(
  spec: PermissionSelectSpec,
  {
    actionHeightPx = AGENT_SETTINGS__PERMISSION_ROW_ACTION_HEIGHT_PX,
  }: { actionHeightPx?: number } = {},
): NativeElement {
  const textColor = spec.warn ? $theme.blocked : $theme.foreground;
  const prefix = spec.prefix ?? "";
  return (
    <h_flex
      id={`${AGENT_SETTINGS__PERMISSION_ITEM_ID_PREFIX}${spec.id}`}
      h={actionHeightPx}
      px={10}
      gap={6}
      flex_none
      items_center
      rounded={6}
      border_1
      border_color={spec.open ? $theme.ring : $theme.input}
      bg={$theme.raised}
      cursor_pointer
      role="button"
      accessibility_label={`${spec.label}: choose permission`}
      tooltip="Choose how much this agent may do without asking"
    >
      {permissionIcon(spec.choice, textColor)}
      {prefix ? (
        <div text_size={12} font_medium text_color={$theme.muted}>
          {`${prefix} ·`}
        </div>
      ) : null}
      <div text_size={12} font_medium text_color={textColor}>
        {spec.label}
      </div>
      {permissionChevron()}
    </h_flex>
  );
}

export function permissionSelect(spec: PermissionSelectSpec): NativeElement {
  const trigger = permissionTrigger(spec);
  return (
    <Popover
      id={`${AGENT_SETTINGS__PERMISSION_POPOVER_ID_PREFIX}${spec.id}`}
      open={spec.open}
      anchor="top_right"
      on_open_change={(open, cx) => spec.onOpenChange(open, cx)}
      trigger={trigger}
      content={
        <v_flex
          w={spec.width ?? AGENT_SETTINGS__PERMISSION_MENU_DEFAULT_WIDTH_PX}
          p={4}
          gap={1}
          rounded={8}
          border_1
          border_color={$theme.border}
          bg={$theme.popover}
        >
          {spec.items.map((item, index) => menuItem(spec.id, item, spec.active === index))}
        </v_flex>
      }
    />
  );
}
