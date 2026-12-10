import { OInput } from "@/ui/components/input";
import { PRODUCT_ASSET__X_CONTEXT_MENU_SVG } from "@/config/definitions/product-assets";
import {
  WORKSPACE_OPTIONS__OPTION_ID_PREFIX,
  WORKSPACE_SETTINGS__PROJECT_FILTER_INPUT_ID,
  WORKSPACE_SETTINGS__REMOVE_PROJECT_FILTER_ID_PREFIX,
} from "@/config/definitions/ui-ids/workspace-settings-ids";
import {
  WORKSPACE_SETTINGS__ADD_PROJECT_FIELD_HEIGHT_PX,
  WORKSPACE_SETTINGS__FILTER_ROW_HEIGHT_PX,
  WORKSPACE_SETTINGS__FILTER_ROW_TEXT_SIZE_PX,
  WORKSPACE_SETTINGS__GROUP_TOGGLE_BORDER_RADIUS_PX,
  WORKSPACE_SETTINGS__GROUP_TOGGLE_BOTTOM_MARGIN_PX,
  WORKSPACE_SETTINGS__GROUP_TOGGLE_HEIGHT_PX,
  WORKSPACE_SETTINGS__GROUP_TOGGLE_HORIZONTAL_MARGIN_PX,
  WORKSPACE_SETTINGS__GROUP_TOGGLE_TOP_MARGIN_PX,
  WORKSPACE_SETTINGS__OPTION_DISABLED_OPACITY,
  WORKSPACE_SETTINGS__OPTION_MARK_TEXT_SIZE_PX,
  WORKSPACE_SETTINGS__OPTION_MARK_WIDTH_PX,
  WORKSPACE_SETTINGS__OPTION_ROW_BORDER_RADIUS_PX,
  WORKSPACE_SETTINGS__OPTION_ROW_GAP_PX,
  WORKSPACE_SETTINGS__OPTION_ROW_HEIGHT_PX,
  WORKSPACE_SETTINGS__OPTION_ROW_HORIZONTAL_PADDING_PX,
  WORKSPACE_SETTINGS__OPTION_ROW_LINE_HEIGHT_PX,
  WORKSPACE_SETTINGS__OPTION_ROW_TEXT_SIZE_PX,
  WORKSPACE_SETTINGS__OPTION_VALUE_MAX_WIDTH_PX,
  WORKSPACE_SETTINGS__OPTION_VALUE_TEXT_SIZE_PX,
  WORKSPACE_SETTINGS__OPTIONS_VIEW_PADDING_PX,
  WORKSPACE_SETTINGS__OPTIONS_VIEW_TEXT_SIZE_PX,
  WORKSPACE_SETTINGS__PROJECT_FILTER_RESULTS_HEIGHT_PX,
  WORKSPACE_SETTINGS__PROJECT_FILTER_SELECTION_HEIGHT_PX,
} from "@/config/ui-settings/workspace-settings-layout";
import type { Color, NativeElement } from "gpui-kit";
import { OButton } from "@/ui/components/button";
import { readOptions, readProjectChoices, type Options } from "@/stores/workspace/options";
import type Nav from "@/ui/pages/workspace-settings/native-workspace-settings";
import {
  BACK_LABEL,
  CHECK_KINDS,
  GROUP_BY_CHOICES,
  NON_NAV_KINDS,
  PAGE,
  PROJECTS_LABEL,
  SETTINGS_ROW_KIND,
  WORKSPACE_OPTIONS_MENU,
  checkMark,
  optionIdentity,
  valueText,
  type NavTheme,
  type Row,
} from "@/ui/pages/workspace-settings/workspace-settings-model";
import {
  groupToggleItem,
  staticRow,
} from "@/ui/pages/workspace-settings/native-workspace-settings-chrome";

export function renderOptionsView(nav: Nav): NativeElement {
  if (nav.page === PAGE.projects && nav.projectQuery) {
    return (
      <v_flex
        id={WORKSPACE_OPTIONS_MENU}
        track_focus={nav.handle}
        w_full
        p={WORKSPACE_SETTINGS__OPTIONS_VIEW_PADDING_PX}
        bg={$theme.popover}
        text_color={$theme.foreground}
        on_key_down={(e, eventCx) => nav.projectFilterKey(e, eventCx)}
      >
        {renderOptionRow(nav, { kind: SETTINGS_ROW_KIND.back, label: BACK_LABEL }, -2)}
        {renderProjectFilterView(nav)}
      </v_flex>
    );
  }
  const rows = nav.page ? nav.pageRows(nav.page) : nav.rootRows();
  const selectable = rows.filter((r) => !NON_NAV_KINDS.has(r.kind) && !r.disabled);
  if (!selectable.includes(rows[nav.at])) nav.at = rows.indexOf(selectable[0] ?? rows[0]);
  return (
    <v_flex
      id={WORKSPACE_OPTIONS_MENU}
      track_focus={nav.handle}
      w_full
      min_h={0}
      p={WORKSPACE_SETTINGS__OPTIONS_VIEW_PADDING_PX}
      bg={$theme.popover}
      text_size={WORKSPACE_SETTINGS__OPTIONS_VIEW_TEXT_SIZE_PX}
      on_key_down={(e, eventCx) => nav.optionsKey(e, eventCx, rows, selectable)}
    >
      {rows.map((row, i) => renderMenuRow(nav, row, i))}
    </v_flex>
  );
}

export function renderMenuRow(nav: Nav, row: Row, i: number): NativeElement {
  if (row.kind === SETTINGS_ROW_KIND.groupby) return renderGroupToggle(readOptions());
  if (row.kind === SETTINGS_ROW_KIND.filter) return renderFilterRow(nav, row);
  return staticRow(row) ?? renderOptionRow(nav, row, i);
}

export function renderProjectFilterView(
  nav: Nav,
  {
    resultsMaxHeightPx = WORKSPACE_SETTINGS__PROJECT_FILTER_RESULTS_HEIGHT_PX,
  }: { resultsMaxHeightPx?: number } = {},
): NativeElement {
  const projects = readProjectChoices();
  const selected = projects.filter((project) => readOptions().filterRepoIds.includes(project.id));
  const rows = nav.availableProjects();
  return (
    <v_flex gap={4}>
      {renderProjectFilterHeading(nav, selected.length)}
      {selected.length > 0 && renderSelectedProjectFilters(nav, selected)}
      {renderProjectFilterInput(nav)}
      <v_flex max_h={resultsMaxHeightPx} overflow_y_scroll>
        {rows.length === 0 && (
          <div p={8} text_size={11} text_color={$theme.muted}>
            {selected.length ? "No unselected projects match" : "No projects match"}
          </div>
        )}
        {rows.map(({ id, label }, i) =>
          renderOptionRow(nav, { kind: SETTINGS_ROW_KIND.project, project: id, label }, i),
        )}
      </v_flex>
    </v_flex>
  );
}

function renderSelectedProjectFilters(
  nav: Nav,
  selected: ReturnType<typeof readProjectChoices>,
  {
    removeIconSizePx = 10,
    selectionMaxHeightPx = WORKSPACE_SETTINGS__PROJECT_FILTER_SELECTION_HEIGHT_PX,
  }: { removeIconSizePx?: number; selectionMaxHeightPx?: number } = {},
): NativeElement {
  return (
    <h_flex
      flex_wrap
      gap={4}
      p={4}
      rounded={7}
      border_1
      border_color={$theme.border}
      max_h={selectionMaxHeightPx}
      overflow_y_scroll
    >
      {selected.map(({ id, label }) => (
        <OButton
          shape="icon"
          id={`${WORKSPACE_SETTINGS__REMOVE_PROJECT_FILTER_ID_PREFIX}${encodeURIComponent(id)}`}
          label={`Remove ${label} filter`}
          icon={
            <h_flex items_center gap={4}>
              <div truncate>{label}</div>
              <svg path={PRODUCT_ASSET__X_CONTEXT_MENU_SVG} size={removeIconSizePx} flex_none />
            </h_flex>
          }
          boxWidthPx="auto"
          boxHeightPx={20}
          boxPaddingXPx={6}
          boxBorderColor={$theme.border}
          boxFontSizePx={11}
          onClick={(_e, cx) =>
            nav.act({ kind: SETTINGS_ROW_KIND.project, project: id, checked: true }, cx)
          }
        />
      ))}
    </h_flex>
  );
}

function renderProjectFilterHeading(nav: Nav, count: number): NativeElement {
  return (
    <h_flex items_center justify_between px={8}>
      <div font_semibold text_size={11} text_color={$theme.muted}>
        {count ? `Projects · ${count}` : PROJECTS_LABEL}
      </div>
      {renderOptionRow(
        nav,
        { kind: SETTINGS_ROW_KIND.projectClear, label: "Clear", disabled: count === 0 },
        -2,
      )}
    </h_flex>
  );
}

function renderProjectFilterInput(
  nav: Nav,
  {
    fieldHeightPx = WORKSPACE_SETTINGS__ADD_PROJECT_FIELD_HEIGHT_PX,
  }: { fieldHeightPx?: number } = {},
): NativeElement {
  if (!nav.projectQuery) return <div />;
  return (
    <OInput
      model={nav.projectQuery}
      id={WORKSPACE_SETTINGS__PROJECT_FILTER_INPUT_ID}
      accessibilityLabel="Filter projects"
      boxHeightPx={fieldHeightPx}
      boxPaddingXPx={8}
      boxRadiusPx={7}
      boxBorderColor={$theme.border}
      onKeyDown={(e, cx) => {
        if (e.key === "backspace" && nav.projectQuery?.value() === "") {
          const project = readProjectChoices()
            .filter(({ id }) => readOptions().filterRepoIds.includes(id))
            .at(-1);
          if (project)
            nav.act({ kind: SETTINGS_ROW_KIND.project, project: project.id, checked: true }, cx);
          cx.stop_propagation();
        }
      }}
    />
  );
}

type FilterSwitchSizes = { widthPx?: number; heightPx?: number; knobSizePx?: number };

function filterSwitch(
  checked: boolean,
  track: Color,
  knob: Color,
  { widthPx = 28, heightPx = 16, knobSizePx = 12 }: FilterSwitchSizes = {},
): NativeElement {
  return (
    <div
      w={widthPx}
      h={heightPx}
      p={2}
      flex_none
      rounded_full
      bg={track}
      flex
      items_center
      justify_end={checked}
    >
      <div size={knobSizePx} rounded_full bg={knob} />
    </div>
  );
}

function renderFilterRow(
  nav: Nav,
  row: Row,
  {
    iconSizePx = 14,
    rowHeightPx = WORKSPACE_SETTINGS__FILTER_ROW_HEIGHT_PX,
  }: { iconSizePx?: number; rowHeightPx?: number } = {},
): NativeElement {
  const checked = Boolean(!row.disabled && row.key && readOptions()[row.key]);
  const disabled = Boolean(row.disabled);
  const track = checked ? $theme.foreground : $theme.border;
  const knob = checked ? $theme.background : $theme.muted;
  return (
    <h_flex
      id={`${WORKSPACE_OPTIONS__OPTION_ID_PREFIX}${optionIdentity(row)}`}
      h={rowHeightPx}
      px={WORKSPACE_SETTINGS__OPTION_ROW_HORIZONTAL_PADDING_PX}
      gap={WORKSPACE_SETTINGS__OPTION_ROW_GAP_PX}
      items_center
      rounded={WORKSPACE_SETTINGS__OPTION_ROW_BORDER_RADIUS_PX}
      role="switch"
      checked={checked}
      accessibility_label={row.label as string}
      opacity={disabled ? WORKSPACE_SETTINGS__OPTION_DISABLED_OPACITY : undefined}
      tooltip={disabled ? (row.note as string) : undefined}
      cursor_pointer={!disabled}
      hover={disabled ? undefined : (s) => s.bg($theme.hover)}
      on_click={disabled ? undefined : (_e, clickCx) => nav.act(row, clickCx)}
    >
      <svg path={row.icon as string} size={iconSizePx} flex_none text_color={$theme.muted} />
      <div
        flex_1
        min_w={0}
        truncate
        text_size={WORKSPACE_SETTINGS__FILTER_ROW_TEXT_SIZE_PX}
        font_medium
      >
        {row.label as string}
      </div>
      {filterSwitch(checked, track, knob)}
    </h_flex>
  );
}

function renderOptionRow(
  nav: Nav,
  row: Row,
  i: number,
  {
    markWidthPx = WORKSPACE_SETTINGS__OPTION_MARK_WIDTH_PX,
    rowHeightPx = WORKSPACE_SETTINGS__OPTION_ROW_HEIGHT_PX,
  }: { markWidthPx?: number; rowHeightPx?: number } = {},
): NativeElement {
  if (row.kind === SETTINGS_ROW_KIND.gap || row.disabled)
    return (
      <h_flex
        h={rowHeightPx}
        px={WORKSPACE_SETTINGS__OPTION_ROW_HORIZONTAL_PADDING_PX}
        gap={WORKSPACE_SETTINGS__OPTION_ROW_GAP_PX}
        items_center
        rounded={WORKSPACE_SETTINGS__OPTION_ROW_BORDER_RADIUS_PX}
        text_size={WORKSPACE_SETTINGS__OPTION_ROW_TEXT_SIZE_PX}
        line_height={`${WORKSPACE_SETTINGS__OPTION_ROW_LINE_HEIGHT_PX}px`}
        text_color={$theme.muted}
        opacity={WORKSPACE_SETTINGS__OPTION_DISABLED_OPACITY}
        tooltip={row.note as string}
      >
        {optionRowContent(row, markWidthPx)}
      </h_flex>
    );
  return (
    <h_flex
      id={`${WORKSPACE_OPTIONS__OPTION_ID_PREFIX}${optionIdentity(row)}`}
      role="menu_item"
      accessibility_label={row.label ?? ""}
      h={rowHeightPx}
      px={WORKSPACE_SETTINGS__OPTION_ROW_HORIZONTAL_PADDING_PX}
      gap={WORKSPACE_SETTINGS__OPTION_ROW_GAP_PX}
      items_center
      rounded={WORKSPACE_SETTINGS__OPTION_ROW_BORDER_RADIUS_PX}
      text_size={WORKSPACE_SETTINGS__OPTION_ROW_TEXT_SIZE_PX}
      line_height={`${WORKSPACE_SETTINGS__OPTION_ROW_LINE_HEIGHT_PX}px`}
      text_color={$theme.foreground}
      bg={nav.at === i ? $theme.selected : undefined}
      cursor_pointer
      hover={(s) => s.bg($theme.hover)}
      on_hover={(isHovered, hoverCx) => {
        if (isHovered && nav.at !== i) {
          nav.at = i;
          hoverCx.notify();
        }
      }}
      on_click={(_e, clickCx) => nav.act(row, clickCx)}
    >
      {optionRowContent(row, markWidthPx)}
    </h_flex>
  );
}

function optionRowContent(row: Row, markWidthPx: number): NativeElement {
  return (
    <>
      {CHECK_KINDS.has(row.kind) && (
        <div w={markWidthPx} flex_none text_size={WORKSPACE_SETTINGS__OPTION_MARK_TEXT_SIZE_PX}>
          {checkMark(row)}
        </div>
      )}
      <div flex_1 min_w={0} truncate>
        {row.label as string}
      </div>
      {renderOptionValue(row)}
    </>
  );
}

function renderOptionValue(
  row: Row,
  {
    valueMaxWidthPx = WORKSPACE_SETTINGS__OPTION_VALUE_MAX_WIDTH_PX,
  }: { valueMaxWidthPx?: number } = {},
): NativeElement {
  return (
    <div
      flex_none
      max_w={valueMaxWidthPx}
      truncate
      text_size={WORKSPACE_SETTINGS__OPTION_VALUE_TEXT_SIZE_PX}
      font_medium
      text_color={$theme.muted}
    >
      {valueText(row)}
    </div>
  );
}

function renderGroupToggle(
  o: Options,
  { toggleHeightPx = WORKSPACE_SETTINGS__GROUP_TOGGLE_HEIGHT_PX }: { toggleHeightPx?: number } = {},
): NativeElement {
  return (
    <h_flex
      mx={WORKSPACE_SETTINGS__GROUP_TOGGLE_HORIZONTAL_MARGIN_PX}
      mt={WORKSPACE_SETTINGS__GROUP_TOGGLE_TOP_MARGIN_PX}
      mb={WORKSPACE_SETTINGS__GROUP_TOGGLE_BOTTOM_MARGIN_PX}
      h={toggleHeightPx}
      rounded={WORKSPACE_SETTINGS__GROUP_TOGGLE_BORDER_RADIUS_PX}
      border_1
      border_color={$theme.border}
    >
      {GROUP_BY_CHOICES.map(([value, label]) => groupToggleItem(value, label, o))}
    </h_flex>
  );
}
