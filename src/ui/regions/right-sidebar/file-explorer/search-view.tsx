import {
  FILES__FILTERS_PANEL_ID,
  FILES__FILTERS_TOGGLE_BUTTON_ID,
  FILES__SEARCH_CLEAR_BUTTON_ID_PREFIX,
  FILES__SEARCH_EXCLUDE_FIELD_ID,
  FILES__SEARCH_INCLUDE_FIELD_ID,
} from "@/config/definitions/ui-ids/files-ids";
import { KEYBOARD__ENTER_KEY } from "@/config/system-settings/keyboard";
import {
  PRODUCT_ASSET__ELLIPSIS_FILES_SVG,
  PRODUCT_ASSET__LIST_FILTER_SVG,
  PRODUCT_ASSET__LOADER_CIRCLE_SVG,
  PRODUCT_ASSET__X_FILES_SVG,
} from "@/config/definitions/product-assets";
import { SPINNER__PERIOD_MS } from "@/config/ui-settings/primitives/ui-settings";
import type { Model } from "@/ui/runtime/model";
import { OInput } from "@/ui/components/input";
import type { Color, NativeElement } from "gpui-kit";
import type { ContentSearch } from "@/ui/regions/right-sidebar/file-explorer/content-search";

type FileTheme = Record<string, Color>;
type SearchToggleOptions = {
  id: string;
  enabled: boolean;
  label: string;
  icon: string;
  flip: () => void;
};

type InputRowOptions = {
  active: boolean;
  clearButtonIdentity: string;
  rowHeightPx?: number;
  filterIconSizePx?: number;
};

export function contentSearchInputRow(
  search: ContentSearch,
  theme: FileTheme,
  assetPath: (icon: string) => string,
  { active, clearButtonIdentity, rowHeightPx = 32, filterIconSizePx = 14 }: InputRowOptions,
): NativeElement {
  return (
    <h_flex
      w_full
      h={rowHeightPx}
      min_h={0}
      px={8}
      gap={4}
      items_center
      rounded={8}
      overflow_hidden
      border_1
      border_color={search.focused ? theme.ring : theme.border}
      bg={"#00000000"}
      hidden={!active}
    >
      <svg
        path={PRODUCT_ASSET__LIST_FILTER_SVG}
        size={filterIconSizePx}
        flex_none
        text_color={theme.muted}
      />
      {searchInputParts(search, theme, clearButtonIdentity)}
      {searchToggles(search, theme, assetPath)}
    </h_flex>
  );
}

function searchInputParts(
  search: ContentSearch,
  theme: FileTheme,
  clearButtonIdentity: string,
  { spinnerSizePx = 12 }: { spinnerSizePx?: number } = {},
): NativeElement[] {
  return [
    <OInput
      model={search.query}
      boxFlex1
      boxMinWidthPx={0}
      boxTextSizePx={12}
      boxTextColor={theme.foreground}
      boxBackground={"#00000000" as never}
      accessibilityLabel="Search file contents"
    />,
    ...(search.searching
      ? [
          <svg
            path={PRODUCT_ASSET__LOADER_CIRCLE_SVG}
            size={spinnerSizePx}
            flex_none
            text_color={theme.muted}
            spin={SPINNER__PERIOD_MS}
          />,
        ]
      : []),
    ...(search.query.value().trim()
      ? [contentSearchClearButton(search, theme, clearButtonIdentity)]
      : []),
  ];
}

function searchToggles(
  search: ContentSearch,
  theme: FileTheme,
  assetPath: (icon: string) => string,
): NativeElement[] {
  return [
    searchToggle(search, theme, assetPath, {
      id: "files-case",
      enabled: search.caseSensitive,
      label: "Match Case",
      icon: "case-sensitive",
      flip: () => (search.caseSensitive = !search.caseSensitive),
    }),
    searchToggle(search, theme, assetPath, {
      id: "files-word",
      enabled: search.wholeWord,
      label: "Match Whole Word",
      icon: "whole-word",
      flip: () => (search.wholeWord = !search.wholeWord),
    }),
    searchToggle(search, theme, assetPath, {
      id: "files-regex",
      enabled: search.useRegex,
      label: "Use Regular Expression",
      icon: "regex",
      flip: () => (search.useRegex = !search.useRegex),
    }),
  ];
}

function searchToggle(
  search: ContentSearch,
  theme: FileTheme,
  assetPath: (icon: string) => string,
  options: SearchToggleOptions,
  { iconSizePx = 14 }: { iconSizePx?: number } = {},
): NativeElement {
  const activate = (cx: Parameters<ContentSearch["requestRerun"]>[0]): void => {
    options.flip();
    search.requestRerun(cx);
  };
  return (
    <div
      id={options.id}
      flex_none
      p={2}
      rounded={4}
      cursor_pointer
      tab_index={0}
      role="button"
      accessibility_label={options.label}
      tooltip={options.label}
      bg={options.enabled ? theme.accent : undefined}
      text_color={options.enabled ? theme.accent_foreground : theme.muted}
      hover={
        options.enabled ? undefined : (hover) => hover.bg(theme.hover).text_color(theme.foreground)
      }
      on_click={(_event, cx) => activate(cx)}
      on_key_down={(event, cx) => {
        if (event.key !== KEYBOARD__ENTER_KEY && event.key !== "space") return;
        cx.stop_propagation();
        activate(cx);
      }}
    >
      <svg path={assetPath(options.icon)} size={iconSizePx} flex_none />
    </div>
  );
}

function contentSearchClearButton(
  search: ContentSearch,
  theme: FileTheme,
  identity: string,
  { iconSizePx = 12 }: { iconSizePx?: number } = {},
): NativeElement {
  const clear = (cx: Parameters<ContentSearch["clear"]>[0]): void => search.clear(cx);
  return (
    <div
      id={`${FILES__SEARCH_CLEAR_BUTTON_ID_PREFIX}${identity}`}
      p={2}
      flex_none
      rounded={6}
      cursor_pointer
      tab_index={0}
      role="button"
      accessibility_label="Clear content search"
      text_color={theme.muted}
      hover={(hover) => hover.text_color(theme.foreground)}
      on_click={(_event, cx) => clear(cx)}
      on_key_down={(event, cx) => {
        if (event.key !== KEYBOARD__ENTER_KEY && event.key !== "space") return;
        cx.stop_propagation();
        clear(cx);
      }}
    >
      <svg path={PRODUCT_ASSET__X_FILES_SVG} size={iconSizePx} />
    </div>
  );
}

export function contentSearchFiltersRow(
  search: ContentSearch,
  theme: FileTheme,
  active: boolean,
): NativeElement {
  const include = search.include.value();
  const exclude = search.exclude.value();
  const activeCount = Number(Boolean(include.trim())) + Number(Boolean(exclude.trim()));

  return (
    <v_flex id={FILES__FILTERS_PANEL_ID} w_full gap={4} hidden={!active}>
      {filterControls(search, theme, activeCount)}
      {search.filtersOpen && searchFilterFields(search, theme)}
    </v_flex>
  );
}

type FilterControlSizes = { rowHeightPx?: number; iconSizePx?: number };

function filterControls(
  search: ContentSearch,
  theme: FileTheme,
  activeCount: number,
  { rowHeightPx = 24, iconSizePx = 14 }: FilterControlSizes = {},
): NativeElement {
  const toggle = (cx: Parameters<ContentSearch["requestRerun"]>[0]): void => {
    search.filtersOpen = !search.filtersOpen;
    cx.notify();
  };
  return (
    <h_flex w_full h={rowHeightPx} items_center justify_end gap={6}>
      {activeCount > 0 && (
        <div text_size={10} text_color={theme.muted}>
          {`${activeCount} active`}
        </div>
      )}
      <div
        id={FILES__FILTERS_TOGGLE_BUTTON_ID}
        p={2}
        flex_none
        flex
        items_center
        justify_center
        rounded={4}
        cursor_pointer
        tab_index={0}
        role="button"
        accessibility_label="Toggle search details"
        tooltip="Toggle search details"
        text_color={theme.muted}
        hover={(element) => element.bg(theme.hover).text_color(theme.foreground)}
        on_click={(_event, cx) => toggle(cx)}
        on_key_down={(event, cx) => {
          if (event.key !== KEYBOARD__ENTER_KEY && event.key !== "space") return;
          cx.stop_propagation();
          toggle(cx);
        }}
      >
        <svg path={PRODUCT_ASSET__ELLIPSIS_FILES_SVG} size={iconSizePx} />
      </div>
    </h_flex>
  );
}

function searchFilterFields(search: ContentSearch, theme: FileTheme): NativeElement {
  return (
    <v_flex gap={6} pb={2}>
      {searchFilterField(FILES__SEARCH_INCLUDE_FIELD_ID, "files to include", search.include, theme)}
      {searchFilterField(FILES__SEARCH_EXCLUDE_FIELD_ID, "files to exclude", search.exclude, theme)}
    </v_flex>
  );
}

function searchFilterField(
  id: string,
  label: string,
  state: Model,
  theme: FileTheme,
  { inputHeightPx = 26 }: { inputHeightPx?: number } = {},
): NativeElement {
  return (
    <v_flex id={id} gap={2} accessibility_label={label} tooltip={label}>
      <div text_size={10} text_color={theme.muted}>
        {label}
      </div>
      <OInput
        model={state}
        boxHeightPx={inputHeightPx}
        boxPaddingXPx={6}
        boxRadiusPx={6}
        boxBorderColor={theme.input}
        boxBackground={theme.surface}
        boxTextSizePx={12}
        boxTextColor={theme.foreground}
        accessibilityLabel={label}
      />
    </v_flex>
  );
}

export function contentSearchStatus(search: ContentSearch, theme: FileTheme): NativeElement | null {
  if (search.error) return searchStatusMessage(theme, search.error);
  if (search.hits && search.hits.totalMatches === 0 && !search.searching)
    return searchStatusMessage(theme, "No results. Try another search or adjust your filters.");
  return null;
}

function searchStatusMessage(theme: FileTheme, text: string): NativeElement {
  return (
    <div
      flex_1
      flex
      items_center
      justify_center
      px={16}
      text_center
      text_size={11}
      text_color={theme.muted}
    >
      {text}
    </div>
  );
}
