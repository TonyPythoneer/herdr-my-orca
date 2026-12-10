import { OInput, OTextarea } from "@/ui/components/input";
import {
  PRODUCT_ASSET_PREFIX__AGENT_SETTINGS,
  PRODUCT_ASSET_PREFIX__ASSETS,
} from "@/config/definitions/product-assets";
import { KEYBOARD__ESCAPE_KEY } from "@/config/system-settings/keyboard";
import { type Context, type NativeElement, type Color } from "gpui-kit";
import {
  AGENT_SETTINGS__CANCEL_AGENT_EDIT_BUTTON_ID_PREFIX,
  AGENT_SETTINGS__CANCEL_UNINSTALL_BUTTON_ID_PREFIX,
  AGENT_SETTINGS__CONFIRM_UNINSTALL_BUTTON_ID_PREFIX,
  AGENT_SETTINGS__INSTALL_AGENT_ID_PREFIX,
  AGENT_SETTINGS__INSTALL_GUIDE_LINK_ID_PREFIX,
  AGENT_SETTINGS__LIST_ITEM_HIGHLIGHT_ID_PREFIX,
  AGENT_SETTINGS__LIST_ITEM_ID_PREFIX,
  AGENT_SETTINGS__LIST_ITEM_MORE_BUTTON_ID_PREFIX,
  AGENT_SETTINGS__LIST_ITEM_NAME_ID_PREFIX,
  AGENT_SETTINGS__OVERWRITE_AGENT_BUTTON_ID_PREFIX,
  AGENT_SETTINGS__RELOAD_AGENT_BUTTON_ID_PREFIX,
  AGENT_SETTINGS__RESET_AGENT_BUTTON_ID_PREFIX,
  AGENT_SETTINGS__SAVE_AGENT_BUTTON_ID_PREFIX,
  AGENT_SETTINGS__UNINSTALL_AGENT_BUTTON_ID_PREFIX,
  AGENT_SETTINGS__UNINSTALL_GUIDE_LINK_ID_PREFIX,
} from "@/config/definitions/ui-ids/agent-settings-ids";
import type { Model, TextareaModel } from "@/ui/runtime/model";
import { argsEditable, draftRun, formatArgv } from "@/stores/agent/state";
import { installMethodFor } from "@/services/agent/install";
import { sameRun } from "@/models/agent-settings";
import { permissionRow } from "@/ui/pages/agent-settings/permission-menu";
import { badge, monoFont, permissionBadge, type PartsTheme } from "@/ui/pages/agent-settings/parts";
import { logoIcon } from "@/ui/components/logo-icon";
import { OButton } from "@/ui/components/button";
import { AGENT_SETTINGS__SHARED_ASSET_PATHS } from "@/config/definitions/agent-settings-assets";
import type {
  AgentEditor,
  AgentSettingRow,
  AgentSettingsViewOwner,
} from "@/ui/pages/agent-settings/agent-settings-types";
import {
  AGENT_SETTINGS__AGENT_ITEM_EDIT_BUTTON_SIZE_PX,
  AGENT_SETTINGS__AGENT_ITEM_INSTALL_BUTTON_HEIGHT_PX,
  AGENT_SETTINGS__AGENT_ITEM_LOGO_BUTTON_SIZE_PX,
  AGENT_SETTINGS__LIST_ITEM_HEIGHT_PX,
} from "@/config/ui-settings/agent-settings/agent-settings-page-layout";
import {
  AGENT_SETTINGS__QUIET_ROW_OPACITY,
  AGENT_SETTINGS__SPINNER_FRAME_MS,
  AGENT_SETTINGS__SPINNER_FRAMES,
} from "@/config/ui-settings/agent-settings/agent-settings-parts-layout";

type ViewOwner = AgentSettingsViewOwner;
type ViewRow = AgentSettingRow;
type EditorLike = AgentEditor;
type ButtonOptions = {
  height?: number;
  px?: number;
  color?: Color;
  primary?: boolean;
  disabled?: boolean;
};
type SettingsButton = (
  id: string,
  label: string,
  handler: (_event: unknown, cx: Context) => void,
  opts?: ButtonOptions,
) => NativeElement;

const note = (color: Color, text: string): NativeElement => (
  <div text_size={11} text_color={color}>
    {text}
  </div>
);

const label = (text: string): NativeElement => (
  <div text_size={10} font_semibold text_color={$theme.dim}>
    {text}
  </div>
);

const guideLink = (id: string, text: string, row: ViewRow): NativeElement => (
  <Link
    id={id}
    href={row.homepage ?? ""}
    text_size={11}
    text_color={$theme.accent}
    underline
    tooltip={row.homepage ?? ""}
  >
    {text}
  </Link>
);

export function agentSettingsListItem(owner: ViewOwner, row: ViewRow, last = false): NativeElement {
  const open = (owner as { expanded?: Set<string> }).expanded?.has(row.key as string) ?? false;
  const editor = (owner as { editors?: Map<string, EditorLike> }).editors?.get(row.key as string);
  const quiet = !(row.enabled as boolean);
  return (
    <v_flex
      id={`${AGENT_SETTINGS__LIST_ITEM_ID_PREFIX}${row.key}`}
      relative
      w_full
      flex_none
      border_b={last ? undefined : 1}
      border_color={last ? undefined : $theme.border}
    >
      <h_flex
        id={`${AGENT_SETTINGS__LIST_ITEM_HIGHLIGHT_ID_PREFIX}${row.key}`}
        w_full
        rounded={8}
        hover={(s) => s.bg($theme.hover)}
        h={AGENT_SETTINGS__LIST_ITEM_HEIGHT_PX - 12}
        my={6}
        px={8}
        min_w={0}
        gap={12}
        py={0}
        items_center
        overflow_hidden
      >
        {AgentLogoButton(row, quiet)}
        {agentCommandTitle(owner, row, open, { quiet })}
        {agentSettingsItemActions(owner, row, open)}
      </h_flex>
      {open && editor !== undefined
        ? (
            owner as {
              editor: (row: ViewRow, editor: EditorLike) => NativeElement;
            }
          ).editor(row, editor)
        : null}
    </v_flex>
  );
}

function AgentLogoButton(
  row: ViewRow,
  quiet: boolean,
  { sizePx = AGENT_SETTINGS__AGENT_ITEM_LOGO_BUTTON_SIZE_PX }: { sizePx?: number } = {},
): NativeElement {
  return (
    <h_flex
      w={sizePx}
      h={sizePx}
      flex_none
      items_center
      justify_center
      rounded={8}
      border_1
      border_color={$theme.border}
      bg={$theme.surface}
      opacity={quiet ? 0.5 : undefined}
    >
      {logoIcon(row as { icon?: string; tint?: boolean; name?: string }, 18)}
    </h_flex>
  );
}

function agentCommandTitle(
  owner: ViewOwner,
  row: ViewRow,
  open: boolean,
  { quiet, titleMinWidthPx = 100 }: { quiet: boolean; titleMinWidthPx?: number },
): NativeElement {
  return (
    <v_flex flex_1 min_w={titleMinWidthPx} gap={3}>
      <h_flex gap={6} items_center flex_wrap>
        <div
          id={`${AGENT_SETTINGS__LIST_ITEM_NAME_ID_PREFIX}${row.key}`}
          rounded={3}
          cursor_pointer
          text_size={13}
          font_medium
          text_color={$theme.foreground}
          opacity={quiet ? AGENT_SETTINGS__QUIET_ROW_OPACITY : undefined}
          role="button"
          accessibility_label={`${row.name}: edit command`}
          tooltip={open ? "Hide command editor" : "Edit command and arguments"}
          on_click={(_event: unknown, cx: Context) => owner.toggleExpand(row, cx)}
        >
          {row.name as string}
        </div>
        {row.customized ? badge("Customized", { color: $theme.accent, border: true }) : null}
        {row.entryError ? badge("Invalid command", { color: $theme.blocked, border: true }) : null}
        {(row.supports as boolean) &&
        ((row.permission as string) !== "own" || (row.permissionOverride as boolean))
          ? permissionBadge((row.permission as string) ?? "own")
          : null}
      </h_flex>
      {(owner as { commandLine: (row: ViewRow, quiet: boolean) => NativeElement }).commandLine(
        row,
        quiet,
      )}
    </v_flex>
  );
}

function installLink(
  row: ViewRow,
  { heightPx = AGENT_SETTINGS__AGENT_ITEM_INSTALL_BUTTON_HEIGHT_PX }: { heightPx?: number } = {},
): NativeElement {
  return (
    <Link
      id={`${AGENT_SETTINGS__INSTALL_AGENT_ID_PREFIX}${row.key}`}
      href={row.homepage ?? ""}
      tooltip={`Open ${row.name} installation guide`}
    >
      <h_flex
        h={heightPx}
        px={8}
        flex_none
        items_center
        justify_center
        rounded={6}
        border_1
        border_color={$theme.border}
        text_size={12}
        font_medium
        text_color={$theme.foreground}
        cursor_pointer
        hover={(style) => style.bg($theme.hover)}
      >
        Install
      </h_flex>
    </Link>
  );
}

function agentCommandEditorTrigger(
  owner: ViewOwner,
  row: ViewRow,
  open: boolean,
  { chevronSizePx = 14 }: { chevronSizePx?: number } = {},
): NativeElement {
  const accessibleName = open ? `Hide ${row.name} command` : `Edit ${row.name} command`;
  return (
    <OButton
      shape="icon"
      id={`${AGENT_SETTINGS__LIST_ITEM_MORE_BUTTON_ID_PREFIX}${row.key}`}
      label={accessibleName}
      icon={
        <svg
          path={
            sharedAsset(
              `${PRODUCT_ASSET_PREFIX__AGENT_SETTINGS}${open ? "chevron-down" : "chevron-right"}.svg`,
            ) as `#${string}`
          }
          size={chevronSizePx}
        />
      }
      boxSizePx={AGENT_SETTINGS__AGENT_ITEM_EDIT_BUTTON_SIZE_PX}
      tooltip={open ? "Hide command editor" : "Edit command and arguments"}
      onClick={(_event: unknown, cx: Context) => {
        cx.stop_propagation();
        owner.toggleExpand(row, cx);
      }}
    />
  );
}

function agentSettingsItemActions(owner: ViewOwner, row: ViewRow, open: boolean): NativeElement {
  return (
    <h_flex ml_auto flex_none items_center gap={10}>
      {(owner as { toggle: (row: ViewRow) => NativeElement }).toggle(row)}
      {!(row.installed as boolean) && (row.homepage as string) ? installLink(row) : null}
      {!(row.installed as boolean) && !(row.homepage as string)
        ? note($theme.dim, "No install guide")
        : null}
      {row.installed ? agentCommandEditorTrigger(owner, row, open) : null}
    </h_flex>
  );
}

type DraftResult = { run: string[] } | { error: string };

function draftSummary(
  editor: EditorLike,
  row: ViewRow,
): { draft: DraftResult; preview: string; dirty: boolean; saveLabel: string } {
  const cmd = (editor as { command: { value(): string } }).command;
  const args = (editor as { args: { value(): string } }).args;
  const draft = draftRun(cmd.value(), args.value(), editor.originalArgs);
  const hasRun = "run" in draft;
  return {
    draft,
    preview: hasRun ? formatArgv(draft.run) : "",
    dirty: hasRun ? !sameRun(draft.run, row.run as string[]) : true,
    saveLabel: editor.conflict ? "Overwrite" : "Save",
  };
}

function handleEditorEscapeKey(owner: ViewOwner, row: ViewRow, cx: Context): void {
  cancelEditing(owner, row, cx);
}

function handleEditorSubmitKey(owner: ViewOwner, row: ViewRow, cx: Context): void {
  cx.stop_propagation();
  (owner as { typing: boolean }).typing = false;
  owner.save(row, cx);
}

function cancelEditing(owner: ViewOwner, row: ViewRow, cx: Context): void {
  cx.stop_propagation();
  (owner as { typing: boolean }).typing = false;
  owner.cancelEdit(row, cx);
  (owner as { handle: { focus(): void } }).handle.focus();
}

type EditorView = {
  owner: ViewOwner;
  row: ViewRow;
  editor: EditorLike;
  mono: string;
  unsafeArgs: boolean;
  draft: DraftResult;
  preview: string;
  dirty: boolean;
  saveLabel: string;
};

function editorKeyDown(owner: ViewOwner, row: ViewRow) {
  return (_event: { key: string; keystroke?: string }, cx: Context) => {
    if (_event.keystroke === "cmd-enter" || _event.keystroke === "ctrl-enter") {
      handleEditorSubmitKey(owner, row, cx);
    } else if (_event.key === KEYBOARD__ESCAPE_KEY) {
      handleEditorEscapeKey(owner, row, cx);
    }
  };
}

function editorFieldNodes(view: EditorView): (NativeElement | null)[] {
  const { owner, row, editor, mono, unsafeArgs } = view;
  return [
    editor.conflict ? AgentCommandConflictNotice(owner, row, editor) : null,
    !(row.installed as boolean) ? notInstalledNotice(row) : null,
    row.supports ? permissionRow(owner.permissions, row) : null,
    label("EXECUTABLE"),
    executableField(editor as { command: Model }, mono),
    note(
      $theme.dim,
      "A name from PATH or an absolute path. Spaces are allowed; quotes are literal.",
    ),
    label("LAUNCH ARGUMENTS"),
    unsafeArgs ? unsafeArgsBox(editor as { originalArgs: unknown }, mono) : null,
    !unsafeArgs ? argsField(editor as { args: TextareaModel }, mono) : null,
  ];
}

function editorFooterNodes(view: EditorView): (NativeElement | null)[] {
  const { owner, row, mono, unsafeArgs, draft, preview } = view;
  return [
    !unsafeArgs
      ? note(
          $theme.dim,
          "One argument per line; spaces, quotes and backslashes stay literal. Blank lines are ignored.",
        )
      : null,
    previewLine(draft, preview, mono),
    (row.customized as boolean) && (row.builtin as boolean) ? resetRow(owner, row, mono) : null,
    (row.customized as boolean) && !(row.builtin as boolean)
      ? note(
          $theme.dim,
          "This agent was added in programs.json; there is no built-in command to reset to.",
        )
      : null,
  ];
}

function editorStatusNodes(view: EditorView): (NativeElement | null)[] {
  const { owner, row, editor, dirty, saveLabel } = view;
  return [
    row.entryError ? note($theme.blocked, row.entryError as string) : null,
    (editor as { error?: string }).error
      ? note($theme.blocked, (editor as { error?: string }).error as string)
      : null,
    (owner as { writeError?: string }).writeError && editor.conflict
      ? note($theme.blocked, (owner as { writeError?: string }).writeError as string)
      : null,
    editorActions(owner, row, {
      saveLabel,
      disabled: !(dirty as boolean) && !(editor.conflict as boolean),
    }),
    row.installed
      ? (owner as { uninstallSection: (row: ViewRow) => NativeElement }).uninstallSection(row)
      : null,
  ];
}

export function agentCommandEditorForm(
  owner: ViewOwner,
  row: ViewRow,
  editor: EditorLike,
): NativeElement {
  const mono = monoFont();
  const unsafeArgs = !argsEditable(editor.originalArgs);
  const { draft, preview, dirty, saveLabel } = draftSummary(editor, row);
  const view: EditorView = {
    owner,
    row,
    editor,
    mono,
    unsafeArgs,
    draft,
    preview,
    dirty,
    saveLabel,
  };
  return (
    <v_flex w_full pl={52} pr={2} pb={14} gap={8} on_key_down={editorKeyDown(owner, row)}>
      {editorFieldNodes(view)}
      {editorFooterNodes(view)}
      {editorStatusNodes(view)}
    </v_flex>
  );
}

function AgentCommandConflictNotice(
  owner: ViewOwner,
  row: ViewRow,
  editor: EditorLike,
): NativeElement {
  return (
    <v_flex gap={6} p={10} rounded={8} border_1 border_color={$theme.blocked} bg="#ef444414">
      {note(
        $theme.blocked,
        "programs.json changed on disk. Your draft is kept; reload or overwrite this agent's command.",
      )}
      {conflictActions(owner, row, editor)}
    </v_flex>
  );
}

function conflictActions(owner: ViewOwner, row: ViewRow, editor: EditorLike): NativeElement {
  const button = (owner as { button: SettingsButton }).button;
  return (
    <h_flex gap={8}>
      {button(
        `${AGENT_SETTINGS__RELOAD_AGENT_BUTTON_ID_PREFIX}${row.key}`,
        "Reload",
        (_event, cx) =>
          (owner as { reloadRow: (row: ViewRow, cx: unknown) => void }).reloadRow(row, cx),
        { height: 24, px: 8 },
      )}
      {button(
        `${AGENT_SETTINGS__OVERWRITE_AGENT_BUTTON_ID_PREFIX}${row.key}`,
        "Overwrite",
        (_event, cx) => {
          (editor as { force?: boolean }).force = true;
          (owner as { save: (row: ViewRow, cx: unknown) => void }).save(row, cx);
        },
        { height: 24, px: 8, color: $theme.blocked },
      )}
    </h_flex>
  );
}

function notInstalledNotice(row: ViewRow): NativeElement {
  return (
    <h_flex gap={6} items_center flex_wrap>
      {note($theme.dim, "This CLI is not installed.")}
      {(row.homepage as string)
        ? guideLink(
            `${AGENT_SETTINGS__INSTALL_GUIDE_LINK_ID_PREFIX}${row.key}`,
            "Install guide ↗",
            row,
          )
        : null}
    </h_flex>
  );
}

function executableField(
  editor: { command: Model },
  mono: string,
  { inputHeightPx = 30 }: { inputHeightPx?: number } = {},
): NativeElement {
  return (
    <h_flex
      w_full
      h={inputHeightPx}
      px={8}
      rounded={6}
      border_1
      border_color={$theme.input}
      bg={$theme.background}
    >
      <OInput
        model={editor.command}
        boxWidthFull
        boxFontFamily={mono}
        boxTextSizePx={12}
        boxTextColor={$theme.foreground}
        boxBackground={"#00000000" as never}
      />
    </h_flex>
  );
}

function unsafeArgsBox(editor: { originalArgs: unknown }, mono: string): NativeElement {
  return (
    <v_flex
      w_full
      gap={6}
      p={8}
      rounded={6}
      border_1
      border_color={$theme.border}
      bg={$theme.background}
    >
      <div font_family={mono} text_size={11} text_color={$theme.muted}>
        {formatArgv(editor.originalArgs as string[]) || "No arguments"}
      </div>
      {note(
        $theme.dim,
        "These arguments contain an empty or multi-line value, which this line editor cannot change without losing data. Only the executable is editable here; edit programs.json to change the arguments.",
      )}
    </v_flex>
  );
}

function argsField(
  editor: { args: TextareaModel },
  mono: string,
  { textareaHeightPx = 76 }: { textareaHeightPx?: number } = {},
): NativeElement {
  return (
    <v_flex
      w_full
      h={textareaHeightPx}
      px={8}
      py={6}
      rounded={6}
      border_1
      border_color={$theme.input}
      bg={$theme.background}
    >
      <OTextarea
        model={editor.args}
        boxSizeFull
        boxFontFamily={mono}
        boxTextSizePx={11}
        boxTextColor={$theme.foreground}
        boxBackground={"#00000000" as never}
      />
    </v_flex>
  );
}

function previewColor(draft: DraftResult, preview: string): Color {
  if (preview) return $theme.muted;
  return "error" in draft ? $theme.blocked : $theme.dim;
}

function previewText(draft: DraftResult, preview: string): string {
  if (preview) return `Runs: ${preview}`;
  if ("error" in draft) return draft.error;
  return "Runs: (nothing yet)";
}

function previewLine(draft: DraftResult, preview: string, mono: string): NativeElement {
  return (
    <div
      min_w={0}
      truncate
      font_family={mono}
      text_size={11}
      text_color={previewColor(draft, preview)}
    >
      {previewText(draft, preview)}
    </div>
  );
}

function resetRow(owner: ViewOwner, row: ViewRow, mono: string): NativeElement {
  return (
    <h_flex gap={6} items_center>
      <div font_family={mono} text_size={11} text_color={$theme.dim}>
        {`Default: ${formatArgv((row.defaultCmd as string[] | undefined) ?? [])}`}
      </div>
      {(
        owner as {
          button: (
            id: string,
            label: string,
            handler: (_event: unknown, cx: unknown) => void,
            opts?: { height?: number; px?: number; color?: unknown },
          ) => NativeElement;
        }
      ).button(
        `${AGENT_SETTINGS__RESET_AGENT_BUTTON_ID_PREFIX}${row.key}`,
        "Reset to default",
        (_event: unknown, cx: unknown) =>
          (owner as { reset: (row: ViewRow, cx: unknown) => void }).reset(row, cx),
        {
          height: 24,
          px: 8,
          color: $theme.muted,
        },
      )}
    </h_flex>
  );
}

function editorActions(
  owner: ViewOwner,
  row: ViewRow,
  opts: { saveLabel: string; disabled: boolean },
): NativeElement {
  const button = (owner as { button: SettingsButton }).button;
  return (
    <h_flex w_full flex_wrap gap={8} items_center justify_end>
      {(owner as { savedKey?: string }).savedKey === row.key
        ? note($theme.done, "Saved · commands re-checked")
        : null}
      {button(
        `${AGENT_SETTINGS__CANCEL_AGENT_EDIT_BUTTON_ID_PREFIX}${row.key}`,
        "Cancel",
        (_event: unknown, cx: unknown) =>
          (owner as { cancelEdit: (row: ViewRow, cx: unknown) => void }).cancelEdit(row, cx),
        {
          height: 26,
          px: 10,
          color: $theme.muted,
        },
      )}
      {button(
        `${AGENT_SETTINGS__SAVE_AGENT_BUTTON_ID_PREFIX}${row.key}`,
        opts.saveLabel,
        (_event: unknown, cx: unknown) =>
          (owner as { save: (row: ViewRow, cx: unknown) => void }).save(row, cx),
        {
          height: 26,
          px: 12,
          primary: true,
          disabled: opts.disabled,
        },
      )}
    </h_flex>
  );
}

function uninstallState(
  owner: ViewOwner,
  row: ViewRow,
): { request: unknown; action: unknown; phase: string | undefined; method: unknown } {
  const uninstall = (
    owner as { uninstall?: { key?: string; phase?: string; message?: string; status?: unknown } }
  ).uninstall;
  const request = uninstall?.key === row.key ? uninstall : null;
  const action = (
    owner as { action?: { key?: string; kind?: string; phase?: string; message?: string } }
  ).action;
  const actionMatch = action?.key === row.key && action?.kind === "uninstall" ? action : null;
  return {
    request,
    action: actionMatch,
    phase: request?.phase,
    method: installMethodFor(row.key as string),
  };
}

function uninstallMethodNodes(
  owner: ViewOwner,
  row: ViewRow,
  state: ReturnType<typeof uninstallState>,
): (NativeElement | null)[] {
  const { request, phase, method } = state;
  return [
    !method
      ? note(
          $theme.muted,
          "No verified automatic uninstall is defined for this CLI. Use its official install guide to remove it.",
        )
      : null,
    !method && (row.homepage as string)
      ? guideLink(
          `${AGENT_SETTINGS__UNINSTALL_GUIDE_LINK_ID_PREFIX}${row.key}`,
          "Official guide ↗",
          row,
        )
      : null,
    Boolean(method) && (!request || phase === "error") ? AgentUninstallActions(owner, row) : null,
    phase === "confirm" ? uninstallConfirmationContent(owner, row, request) : null,
    phase === "checking" || phase === "running" ? uninstallProgressStatus(request) : null,
    phase === "error"
      ? note($theme.blocked, (request as { message?: string }).message as string)
      : null,
  ];
}

function uninstallActionNode(action: unknown): NativeElement | null {
  const status = action as { phase?: string; message?: string } | null;
  if (!status || status.phase === "running") return null;
  return note(status.phase === "done" ? $theme.muted : $theme.blocked, status.message as string);
}

export function agentUninstallSection(owner: ViewOwner, row: ViewRow): NativeElement {
  const state = uninstallState(owner, row);
  return (
    <v_flex w_full gap={6} pt={12} mt={4} border_t={1} border_color={$theme.border}>
      {label("UNINSTALL")}
      {uninstallMethodNodes(owner, row, state)}
      {uninstallActionNode(state.action)}
    </v_flex>
  );
}

function AgentUninstallActions(owner: ViewOwner, row: ViewRow): NativeElement {
  return (
    <h_flex gap={8} items_center>
      {(
        owner as {
          button: (
            id: string,
            label: string,
            handler: (_event: unknown, cx: unknown) => void,
            opts?: { height?: number; px?: number; color?: unknown; disabled?: boolean },
          ) => NativeElement;
        }
      ).button(
        `${AGENT_SETTINGS__UNINSTALL_AGENT_BUTTON_ID_PREFIX}${row.key}`,
        "Uninstall…",
        (_event: unknown, cx: unknown) =>
          (owner as { requestUninstall: (row: ViewRow, cx: unknown) => void }).requestUninstall(
            row,
            cx,
          ),
        {
          height: 26,
          px: 10,
          color: $theme.blocked,
          disabled:
            (owner as { action?: { phase?: string }; uninstall?: { phase?: string } }).action
              ?.phase === "running" ||
            (owner as { action?: { phase?: string }; uninstall?: { phase?: string } }).uninstall
              ?.phase === "checking",
        },
      )}
      {(row.homepage as string)
        ? guideLink(
            `${AGENT_SETTINGS__UNINSTALL_GUIDE_LINK_ID_PREFIX}${row.key}`,
            "Official guide ↗",
            row,
          )
        : null}
    </h_flex>
  );
}

function uninstallConfirmationContent(
  owner: ViewOwner,
  row: ViewRow,
  request: unknown,
): NativeElement {
  return (
    <v_flex gap={8} p={10} rounded={8} border_1 border_color={$theme.blocked} bg="#ef444414">
      {note(
        $theme.blocked,
        `Remove ${row.name}? This runs npm uninstall -g ${(request as { status?: { method?: { package?: string } } }).status?.method?.package as string}. It does not delete settings, sessions, or your command override.`,
      )}
      {confirmActions(owner, row)}
    </v_flex>
  );
}

function confirmActions(owner: ViewOwner, row: ViewRow): NativeElement {
  const button = (owner as { button: SettingsButton }).button;
  return (
    <h_flex gap={8}>
      {button(
        `${AGENT_SETTINGS__CANCEL_UNINSTALL_BUTTON_ID_PREFIX}${row.key}`,
        "Cancel",
        (_event: unknown, cx: Context) => owner.cancelUninstall(cx),
        { height: 24, px: 8, color: $theme.muted },
      )}
      {button(
        `${AGENT_SETTINGS__CONFIRM_UNINSTALL_BUTTON_ID_PREFIX}${row.key}`,
        "Confirm uninstall",
        (_event: unknown, cx: Context) => owner.confirmUninstall(row, cx),
        { height: 24, px: 8, color: $theme.blocked },
      )}
    </h_flex>
  );
}

function uninstallProgressStatus(request: unknown): NativeElement {
  return (
    <h_flex gap={6} items_center>
      <div
        text_size={11}
        text_color={$theme.accent}
        frames={[AGENT_SETTINGS__SPINNER_FRAMES, AGENT_SETTINGS__SPINNER_FRAME_MS]}
      />
      {note(
        $theme.muted,
        (request as { phase?: string }).phase === "checking"
          ? "Checking the installation method…"
          : "Uninstalling…",
      )}
    </h_flex>
  );
}

function sharedAsset(path: string): string {
  return (
    AGENT_SETTINGS__SHARED_ASSET_PATHS[path] ??
    `${PRODUCT_ASSET_PREFIX__ASSETS}${path.slice(path.lastIndexOf("/") + 1)}`
  );
}
