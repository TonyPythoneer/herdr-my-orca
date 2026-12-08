import {
  PRODUCT_ASSET__BELL_SIDEBAR_TOP_SVG,
  PRODUCT_ASSET__CHEVRON_DOWN_FILES_SVG,
} from "@/config/definitions/product-assets";
import {
  WORKSPACE_SETTINGS__TOGGLE_ACTIVITY_BUTTON_ID,
  WORKSPACE_SETTINGS__TOGGLE_PROJECTS_SECTION_BUTTON_ID,
} from "@/config/definitions/ui-ids/workspace-settings-ids";
import {
  WORKSPACE_SETTINGS__COLLAPSE_ALL_ICON_SIZE_PX,
  WORKSPACE_SETTINGS__HEADER_ACTIONS_GAP_PX,
  WORKSPACE_SETTINGS__HEADER_GAP_PX,
  WORKSPACE_SETTINGS__HEADER_HEIGHT_PX,
  WORKSPACE_SETTINGS__HEADER_TOP_MARGIN_PX,
  WORKSPACE_SETTINGS__OPTIONS_ICON_SIZE_PX,
  WORKSPACE_SETTINGS__TITLE_LEFT_PADDING_PX,
  WORKSPACE_SETTINGS__TITLE_RIGHT_PADDING_PX,
  WORKSPACE_SETTINGS__TITLE_TEXT_SIZE_PX,
} from "@/config/ui-settings/workspace-settings-layout";
import type { Context, NativeElement } from "gpui-kit";
import { setShared, shared } from "herdr";
import {
  SIDEBAR_PROJECTS_ALL_COLLAPSED_KEY,
  SIDEBAR_PROJECTS_ACTIVITY_KEY,
  SIDEBAR_PROJECTS_COUNT_KEY,
  SIDEBAR_PROJECTS_SECTION_COLLAPSED_KEY,
  readOptions,
} from "@/stores/workspace/options";
import { IconButton } from "@/ui/components/icon-button";
import {
  COLOR,
  ICON,
  PROJECTS_LABEL,
  type NavTheme,
} from "@/ui/pages/workspace-settings/workspace-settings-model";
import {
  addProjectButton,
  collapseAllButton,
  optionsButton,
} from "@/ui/pages/workspace-settings/native-workspace-settings-chrome";

export type ProjectsHeaderModel = {
  activity: boolean;
  allCollapsed: boolean;
  collapsed: boolean;
  label: string;
  projectCount: number;
};

export type ProjectsHeaderHandlers = {
  hovered: boolean | undefined;
  onHover: (hovered: boolean, cx: Context) => void;
};

export function projectsHeaderModel(): ProjectsHeaderModel {
  return {
    activity: Boolean(shared(SIDEBAR_PROJECTS_ACTIVITY_KEY)),
    allCollapsed: Boolean(shared(SIDEBAR_PROJECTS_ALL_COLLAPSED_KEY)),
    collapsed: Boolean(shared(SIDEBAR_PROJECTS_SECTION_COLLAPSED_KEY)),
    label: readOptions().groupBy === "repo" ? PROJECTS_LABEL : "Workspaces",
    projectCount: Number(shared(SIDEBAR_PROJECTS_COUNT_KEY) ?? 0),
  };
}

type ProjectsHeaderSizes = { headerHeightPx?: number; optionsIconSizePx?: number };

export function projectsHeaderView(
  model: ProjectsHeaderModel,
  t: NavTheme,
  handlers: ProjectsHeaderHandlers,
  {
    headerHeightPx = WORKSPACE_SETTINGS__HEADER_HEIGHT_PX,
    optionsIconSizePx = WORKSPACE_SETTINGS__OPTIONS_ICON_SIZE_PX,
  }: ProjectsHeaderSizes = {},
): NativeElement {
  const { activity } = model;
  return (
    <h_flex
      w_full
      h={headerHeightPx}
      mt={WORKSPACE_SETTINGS__HEADER_TOP_MARGIN_PX}
      gap={WORKSPACE_SETTINGS__HEADER_GAP_PX}
      items_center
      justify_between
      on_hover={handlers.onHover}
    >
      {projectsTitleView(model, t, handlers.hovered)}
      <h_flex flex_none items_center gap={WORKSPACE_SETTINGS__HEADER_ACTIONS_GAP_PX}>
        <IconButton
          id={WORKSPACE_SETTINGS__TOGGLE_ACTIVITY_BUTTON_ID}
          label={activity ? "Turn off activity view" : "View activity"}
          icon={<svg path={PRODUCT_ASSET__BELL_SIDEBAR_TOP_SVG} size={optionsIconSizePx} />}
          t={t}
          active={activity}
          onActivate={(_e, cx) => {
            setShared(SIDEBAR_PROJECTS_ACTIVITY_KEY, !activity);
            cx.notify();
          }}
        />
        {!activity && optionsButton(t)}
        {addProjectButton(t)}
      </h_flex>
    </h_flex>
  );
}

function projectsTitleView(
  { activity, allCollapsed, collapsed, label, projectCount }: ProjectsHeaderModel,
  t: NavTheme,
  hovered: boolean | undefined,
  {
    collapseIconSizePx = WORKSPACE_SETTINGS__COLLAPSE_ALL_ICON_SIZE_PX,
  }: { collapseIconSizePx?: number } = {},
): NativeElement {
  return (
    <h_flex min_w={0} items_center>
      {activity ? (
        <div text_size={WORKSPACE_SETTINGS__TITLE_TEXT_SIZE_PX}>Activity</div>
      ) : (
        <Button
          id={WORKSPACE_SETTINGS__TOGGLE_PROJECTS_SECTION_BUTTON_ID}
          flex
          items_center
          gap={8}
          pl={WORKSPACE_SETTINGS__TITLE_LEFT_PADDING_PX}
          pr={WORKSPACE_SETTINGS__TITLE_RIGHT_PADDING_PX}
          text_size={WORKSPACE_SETTINGS__TITLE_TEXT_SIZE_PX}
          font_semibold
          text_color={COLOR.projectsTitle}
          role="button"
          accessibility_label={`${collapsed ? "Expand" : "Collapse"} ${label}`}
          on_click={(_e, cx) => {
            setShared(SIDEBAR_PROJECTS_SECTION_COLLAPSED_KEY, !collapsed);
            cx.notify();
          }}
        >
          <svg
            path={collapsed ? ICON.chevronRight : PRODUCT_ASSET__CHEVRON_DOWN_FILES_SVG}
            size={collapseIconSizePx}
          />
          {label}
        </Button>
      )}
      {!activity &&
        !collapsed &&
        projectCount > 0 &&
        hovered &&
        label === PROJECTS_LABEL &&
        collapseAllButton(t, allCollapsed)}
    </h_flex>
  );
}
