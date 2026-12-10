import { OInput } from "@/ui/components/input";
import { KEYBOARD__ESCAPE_KEY } from "@/config/system-settings/keyboard";
import {
  WORKSPACE_SETTINGS__ADD_PROJECT_HOST_ID,
  WORKSPACE_SETTINGS__ADD_PROJECT_HOST_ID_PREFIX,
  WORKSPACE_SETTINGS__ADD_PROJECT_MENU_ID,
  WORKSPACE_SETTINGS__BROWSE_FORM_ID,
  WORKSPACE_SETTINGS__BROWSE_PATH_INPUT_ID,
  WORKSPACE_SETTINGS__CLONE_DEST_BROWSE_ID,
  WORKSPACE_SETTINGS__CLONE_DEST_INPUT_ID,
  WORKSPACE_SETTINGS__CLONE_FORM_ID,
  WORKSPACE_SETTINGS__CLONE_URL_INPUT_ID,
  WORKSPACE_SETTINGS__CREATE_DEST_BROWSE_ID,
  WORKSPACE_SETTINGS__CREATE_DEST_INPUT_ID,
  WORKSPACE_SETTINGS__CREATE_FORM_ID,
  WORKSPACE_SETTINGS__CREATE_NAME_INPUT_ID,
} from "@/config/definitions/ui-ids/workspace-settings-ids";
import {
  WORKSPACE_SETTINGS__ADD_PROJECT_FIELD_HEIGHT_PX,
  WORKSPACE_SETTINGS__ADD_PROJECT_FORM_PADDING_PX,
  WORKSPACE_SETTINGS__ADD_PROJECT_ITEM_HEIGHT_PX,
  WORKSPACE_SETTINGS__ADD_PROJECT_MENU_ICON_SIZE_PX,
  WORKSPACE_SETTINGS__ADD_PROJECT_MENU_PADDING_PX,
  WORKSPACE_SETTINGS__ADD_PROJECT_TEXT_SIZE_PX,
  WORKSPACE_SETTINGS__OPTION_DISABLED_OPACITY,
  WORKSPACE_SETTINGS__OPTION_MARK_WIDTH_PX,
  WORKSPACE_SETTINGS__OPTION_ROW_BORDER_RADIUS_PX,
} from "@/config/ui-settings/workspace-settings-layout";
import type { Model } from "@/ui/runtime/model";
import type { ClickEvent, Context, KeyEvent, NativeElement } from "gpui-kit";
import { closeOverlay, props } from "herdr";
import {
  ADD_PROJECT_ACTIONS,
  ADD_PROJECT_FORMS,
  ICON,
  RADIO_MARK,
  hostChoices,
  readTheme,
  type NavTheme,
} from "@/ui/pages/workspace-settings/workspace-settings-model";
import type Nav from "@/ui/pages/workspace-settings/native-workspace-settings";

type HostChoice = ReturnType<typeof hostChoices>[number];

export function renderAddProjectMenu(nav: Nav): NativeElement {
  const hosts = hostChoices();
  const host = hosts.find((h) => h.id === nav.addHost);
  return (
    <v_flex
      id={WORKSPACE_SETTINGS__ADD_PROJECT_MENU_ID}
      track_focus={nav.handle}
      size_full
      p={WORKSPACE_SETTINGS__ADD_PROJECT_MENU_PADDING_PX}
      rounded={8}
      border_1
      border_color={$theme.border}
      bg={$theme.popover}
      text_size={WORKSPACE_SETTINGS__ADD_PROJECT_TEXT_SIZE_PX}
      text_color={$theme.foreground}
      on_key_down={(e, keyCx) => nav.addProjectMenuKey(e, hosts, keyCx)}
    >
      {renderAddProjectMenuHeader(nav, hosts, host ?? hosts[0])}
      {nav.addHostPage && (
        <v_flex min_h={0} overflow_y_scroll>
          {hosts.map((h, i) => renderAddProjectHostRow(nav, h, i))}
        </v_flex>
      )}
      {!nav.addHostPage && renderAddProjectMenuChoices(nav)}
    </v_flex>
  );
}

function renderAddProjectMenuHeader(
  nav: Nav,
  hosts: ReturnType<typeof hostChoices>,
  host: HostChoice,
  {
    headerHeightPx = 26,
    chevronSizePx = 12,
  }: { headerHeightPx?: number; chevronSizePx?: number } = {},
): NativeElement {
  const toggleHostPage = (_e: ClickEvent, cx: Context): void => {
    nav.setAddHostPage(!nav.addHostPage, hosts);
    cx.notify();
  };
  return (
    <h_flex h={headerHeightPx} px={8} gap={8} items_center justify_between rounded={5}>
      <div text_size={11} font_semibold text_color={$theme.muted}>
        {nav.addHostPage ? "Project host" : "Add project"}
      </div>
      <Button
        id={WORKSPACE_SETTINGS__ADD_PROJECT_HOST_ID}
        flex
        items_center
        gap={4}
        text_size={12}
        text_color={$theme.muted}
        role="button"
        disabled={hosts.length <= 1}
        accessibility_label={`Project host: ${host.label}`}
        cursor_pointer={hosts.length > 1}
        on_click={hosts.length > 1 ? toggleHostPage : undefined}
      >
        {host.label}
        {hosts.length > 1 && <svg path={ICON.chevronRight} size={chevronSizePx} flex_none />}
      </Button>
    </h_flex>
  );
}

export function renderAddProjectMenuChoices(
  nav: Nav,
  {
    itemHeightPx = WORKSPACE_SETTINGS__ADD_PROJECT_ITEM_HEIGHT_PX,
    iconSizePx = WORKSPACE_SETTINGS__ADD_PROJECT_MENU_ICON_SIZE_PX,
  }: { itemHeightPx?: number; iconSizePx?: number } = {},
): NativeElement[] {
  return ADD_PROJECT_ACTIONS.map(({ action, id, icon, label }, i) => (
    <Button
      id={id}
      flex
      h={itemHeightPx}
      px={8}
      gap={8}
      items_center
      rounded={WORKSPACE_SETTINGS__OPTION_ROW_BORDER_RADIUS_PX}
      role="menu_item"
      accessibility_label={label}
      cursor_pointer
      bg={nav.addProjectIndex === i ? $theme.selected : undefined}
      hover={(style: NativeElement) => style.bg($theme.hover)}
      on_hover={(on: boolean, cx: Context) => {
        if (on && nav.addProjectIndex !== i) {
          nav.addProjectIndex = i;
          cx.notify();
        }
      }}
      on_click={() => nav.openAddProjectWindow(action)}
    >
      <svg path={icon} size={iconSizePx} flex_none text_color={$theme.muted} />
      <div flex_1 min_w={0} truncate>
        {label}
      </div>
      {action === "browse" && (
        <div text_size={11} text_color={$theme.muted}>
          ↵
        </div>
      )}
    </Button>
  ));
}

function renderAddProjectHostRow(
  nav: Nav,
  host: HostChoice,
  i: number,
  {
    itemHeightPx = WORKSPACE_SETTINGS__ADD_PROJECT_ITEM_HEIGHT_PX,
    markWidthPx = WORKSPACE_SETTINGS__OPTION_MARK_WIDTH_PX,
  }: { itemHeightPx?: number; markWidthPx?: number } = {},
): NativeElement {
  const checked = host.id === nav.addHost;
  return (
    <Button
      id={`${WORKSPACE_SETTINGS__ADD_PROJECT_HOST_ID_PREFIX}${encodeURIComponent(JSON.stringify(host.id))}`}
      flex
      h={itemHeightPx}
      px={8}
      gap={8}
      items_center
      rounded={WORKSPACE_SETTINGS__OPTION_ROW_BORDER_RADIUS_PX}
      role="radio_button"
      checked={checked}
      accessibility_label={host.label}
      cursor_pointer
      bg={nav.addProjectIndex === i ? $theme.selected : undefined}
      hover={(style: NativeElement) => style.bg($theme.hover)}
      on_click={(_e: ClickEvent, cx: Context) => {
        nav.selectAddProjectHost(host.id);
        cx.notify();
      }}
    >
      <div w={markWidthPx} flex_none>
        {checked ? RADIO_MARK : ""}
      </div>
      <div flex_1 truncate>
        {host.label}
      </div>
    </Button>
  );
}

export function renderAddProjectForm(nav: Nav): NativeElement {
  const form = props()?.addProjectForm;
  const clone = form === "clone";
  if (form === "browse") return renderBrowseProjectForm(nav);
  const formId = clone ? WORKSPACE_SETTINGS__CLONE_FORM_ID : WORKSPACE_SETTINGS__CREATE_FORM_ID;
  return (
    <v_flex
      id={formId}
      track_focus={nav.handle}
      size_full
      p={WORKSPACE_SETTINGS__ADD_PROJECT_FORM_PADDING_PX}
      gap={12}
      bg={$theme.popover}
      text_size={13}
      text_color={$theme.foreground}
      on_key_down={(e: KeyEvent) => {
        if (e.key === KEYBOARD__ESCAPE_KEY && !nav.formBusy) closeOverlay(props()?.overlay);
      }}
    >
      {renderAddProjectFormHeading(clone)}
      {renderAddProjectFormFields(nav, clone)}
      {renderAddProjectFormActions(nav, clone)}
    </v_flex>
  );
}

export function renderBrowseProjectForm(nav: Nav): NativeElement {
  return (
    <v_flex
      id={WORKSPACE_SETTINGS__BROWSE_FORM_ID}
      track_focus={nav.handle}
      size_full
      p={WORKSPACE_SETTINGS__ADD_PROJECT_FORM_PADDING_PX}
      gap={12}
      bg={$theme.popover}
      text_color={$theme.foreground}
      on_key_down={(e) => {
        if (e.key === KEYBOARD__ESCAPE_KEY && !nav.formBusy) closeOverlay(props()?.overlay);
      }}
    >
      <div text_size={16} font_semibold>
        {nav.addHost ? `Browse folder on ${nav.addHost}` : "Browse folder"}
      </div>
      {renderAddProjectField(
        WORKSPACE_SETTINGS__BROWSE_PATH_INPUT_ID,
        "Folder path",
        nav.destInput!,
      )}
      {renderAddProjectFormFooter(nav, "browse")}
      {nav.formError !== "" && <div text_size={12}>{nav.formError}</div>}
    </v_flex>
  );
}

function renderAddProjectFormHeading(clone: boolean): NativeElement {
  return (
    <v_flex gap={6}>
      <div text_size={16} font_semibold>
        {clone ? "Clone from URL" : "Create new project"}
      </div>
      <div text_size={12} text_color={$theme.muted}>
        {clone
          ? "Enter a Git URL and a destination folder."
          : "Create a Git repository in the folder you choose."}
      </div>
    </v_flex>
  );
}

function renderAddProjectFormFields(nav: Nav, clone: boolean): NativeElement {
  const fields = clone
    ? [
        renderAddProjectField(
          WORKSPACE_SETTINGS__CLONE_URL_INPUT_ID,
          "Git URL",
          nav.urlInput as Model,
        ),
        renderAddProjectField(
          WORKSPACE_SETTINGS__CLONE_DEST_INPUT_ID,
          "Destination",
          nav.destInput as Model,
        ),
      ]
    : [
        renderAddProjectField(
          WORKSPACE_SETTINGS__CREATE_NAME_INPUT_ID,
          "Name",
          nav.nameInput as Model,
        ),
        renderAddProjectField(
          WORKSPACE_SETTINGS__CREATE_DEST_INPUT_ID,
          "Parent folder",
          nav.destInput as Model,
        ),
      ];
  return <v_flex gap={12}>{fields}</v_flex>;
}

function renderAddProjectFormActions(nav: Nav, clone: boolean): NativeElement {
  return (
    <v_flex gap={12}>
      <h_flex gap={8} items_center>
        {!nav.addHost && renderAddProjectBrowse(nav, clone)}
        {nav.formError !== "" && (
          <div flex_1 min_w={0} text_size={12} text_color={$theme.muted} truncate>
            {nav.formError}
          </div>
        )}
      </h_flex>
      {renderAddProjectFormFooter(nav, clone ? "clone" : "create")}
    </v_flex>
  );
}

function renderAddProjectBrowse(
  nav: Nav,
  clone: boolean,
  {
    folderIconSizePx = 14,
    fieldHeightPx = WORKSPACE_SETTINGS__ADD_PROJECT_FIELD_HEIGHT_PX,
  }: { folderIconSizePx?: number; fieldHeightPx?: number } = {},
): NativeElement {
  return (
    <Button
      id={
        clone ? WORKSPACE_SETTINGS__CLONE_DEST_BROWSE_ID : WORKSPACE_SETTINGS__CREATE_DEST_BROWSE_ID
      }
      role="button"
      accessibility_label="Choose folder"
      h={fieldHeightPx}
      px={10}
      gap={6}
      flex
      items_center
      rounded={6}
      border_1
      border_color={$theme.border}
      text_size={12}
      disabled={nav.formBusy}
      cursor_pointer={!nav.formBusy}
      hover={nav.formBusy ? undefined : (s: NativeElement) => s.bg($theme.hover)}
      on_click={
        nav.formBusy
          ? undefined
          : (_e: ClickEvent, clickCx: Context) => nav.pickFolderForForm(clickCx)
      }
    >
      <svg path={ICON.folderOpen} size={folderIconSizePx} flex_none text_color={$theme.muted} />
      Choose folder
    </Button>
  );
}

function renderAddProjectFormFooter(
  nav: Nav,
  form: "browse" | "clone" | "create",
  { buttonHeightPx = 32 }: { buttonHeightPx?: number } = {},
): NativeElement {
  const ids = ADD_PROJECT_FORMS[form];
  const label = form === "browse" ? "Open folder" : nav.submitLabel(form === "clone");
  return (
    <h_flex justify_end gap={8} items_center>
      <Button
        id={ids.cancel}
        role="button"
        accessibility_label="Cancel"
        h={buttonHeightPx}
        px={12}
        flex
        items_center
        rounded={6}
        text_size={13}
        text_color={$theme.muted}
        disabled={nav.formBusy}
        cursor_pointer={!nav.formBusy}
        hover={nav.formBusy ? undefined : (s: NativeElement) => s.bg($theme.hover)}
        on_click={nav.formBusy ? undefined : () => closeOverlay(props()?.overlay)}
      >
        Cancel
      </Button>
      <Button
        id={ids.submit}
        role="button"
        accessibility_label={label}
        disabled={nav.formBusy}
        h={buttonHeightPx}
        px={12}
        flex
        items_center
        rounded={6}
        bg={$theme.accent}
        text_size={13}
        text_color={$theme.accent_foreground}
        opacity={nav.formBusy ? WORKSPACE_SETTINGS__OPTION_DISABLED_OPACITY : undefined}
        cursor_pointer={!nav.formBusy}
        on_click={
          nav.formBusy
            ? undefined
            : (_e: ClickEvent, clickCx: Context) => {
                void nav.submitAddProject(clickCx);
              }
        }
      >
        {label}
      </Button>
    </h_flex>
  );
}

function renderAddProjectField(
  id: string,
  label: string,
  input: Model,
  {
    fieldHeightPx = WORKSPACE_SETTINGS__ADD_PROJECT_FIELD_HEIGHT_PX,
  }: { fieldHeightPx?: number } = {},
): NativeElement {
  return (
    <v_flex gap={6}>
      <div text_size={11} text_color={$theme.muted}>
        {label}
      </div>
      <OInput
        model={input}
        id={id}
        accessibilityLabel={label}
        boxHeightPx={fieldHeightPx}
        boxPaddingXPx={8}
        boxRadiusPx={6}
        boxBorderColor={$theme.border}
        boxBackground={$theme.background}
        boxTextColor={$theme.foreground}
      />
    </v_flex>
  );
}
