import {
  FILES__FILTERS_PANEL_ID,
  FILES__FILTERS_TOGGLE_BUTTON_ID,
  FILES__SEARCH_CLEAR_BUTTON_ID_PREFIX,
  FILES__SEARCH_EXCLUDE_FIELD_ID,
  FILES__SEARCH_INCLUDE_FIELD_ID,
} from "../../../../config/definitions/ui-ids/files-ids.js";
import { KEYBOARD__ENTER_KEY } from "../../../../config/system-settings/keyboard.js";
import {
  PRODUCT_ASSET__ELLIPSIS_FILES_SVG,
  PRODUCT_ASSET__LIST_FILTER_SVG,
  PRODUCT_ASSET__LOADER_CIRCLE_SVG,
  PRODUCT_ASSET__X_FILES_SVG,
} from "../../../../config/definitions/product-assets.js";
import { SPINNER__PERIOD_MS } from "../../../../config/ui-settings/primitives/ui-settings.js";
import { h_flex, Input, InputState, v_flex } from "gpui-base";
import { div, svg, type Color, type NativeElement } from "gpui-kit";
import { themeColor } from "../../../runtime/theme-color.js";
import type { ContentSearch } from "../../../../apis/system/files/search.js";

type FileTheme = Record<string, Color>;
type SearchToggleOptions = {
  id: string;
  enabled: boolean;
  label: string;
  icon: string;
  flip: () => void;
};

export function contentSearchInputRow(
  search: ContentSearch,
  theme: FileTheme,
  assetPath: (icon: string) => string,
  active: boolean,
  clearButtonIdentity: string,
): NativeElement {
  return h_flex()
    .w_full()
    .h(32)
    .min_h(0)
    .px(8)
    .gap(4)
    .items_center()
    .rounded(8)
    .overflow_hidden()
    .border_1()
    .border_color(search.focused ? theme.ring : theme.border)
    .bg(themeColor("#00000000"))
    .when(!active, (element) => element.hidden())
    .child(svg(PRODUCT_ASSET__LIST_FILTER_SVG).size(14).flex_none().text_color(theme.muted))
    .children(searchInputParts(search, theme, clearButtonIdentity))
    .children(searchToggles(search, theme, assetPath));
}

function searchInputParts(
  search: ContentSearch,
  theme: FileTheme,
  clearButtonIdentity: string,
): NativeElement[] {
  return [
    Input.new(search.query)
      .flex_1()
      .min_w(0)
      .text_size(12)
      .text_color(theme.foreground)
      .bg(themeColor("#00000000"))
      .accessibility_label("Search file contents"),
    ...(search.searching
      ? [
          svg(PRODUCT_ASSET__LOADER_CIRCLE_SVG)
            .size(12)
            .flex_none()
            .text_color(theme.muted)
            .spin(SPINNER__PERIOD_MS),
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
): NativeElement {
  const activate = (cx: Parameters<ContentSearch["requestRerun"]>[0]): void => {
    options.flip();
    search.requestRerun(cx);
  };
  return div()
    .id(options.id)
    .flex_none()
    .p(2)
    .rounded(4)
    .cursor_pointer()
    .tab_index(0)
    .role("button")
    .accessibility_label(options.label)
    .tooltip(options.label)
    .when(options.enabled, (element) =>
      element.bg(theme.accent).text_color(theme.accent_foreground),
    )
    .when(!options.enabled, (element) =>
      element
        .text_color(theme.muted)
        .hover((hover) => hover.bg(theme.hover).text_color(theme.foreground)),
    )
    .on_click((_event, cx) => activate(cx))
    .on_key_down((event, cx) => {
      if (event.key !== KEYBOARD__ENTER_KEY && event.key !== "space") return;
      cx.stop_propagation();
      activate(cx);
    })
    .child(svg(assetPath(options.icon)).size(14).flex_none());
}

function contentSearchClearButton(
  search: ContentSearch,
  theme: FileTheme,
  identity: string,
): NativeElement {
  const clear = (cx: Parameters<ContentSearch["clear"]>[0]): void => search.clear(cx);
  return div()
    .id(`${FILES__SEARCH_CLEAR_BUTTON_ID_PREFIX}${identity}`)
    .p(2)
    .flex_none()
    .rounded(6)
    .cursor_pointer()
    .tab_index(0)
    .role("button")
    .accessibility_label("Clear content search")
    .text_color(theme.muted)
    .hover((hover) => hover.text_color(theme.foreground))
    .on_click((_event, cx) => clear(cx))
    .on_key_down((event, cx) => {
      if (event.key !== KEYBOARD__ENTER_KEY && event.key !== "space") return;
      cx.stop_propagation();
      clear(cx);
    })
    .child(svg(PRODUCT_ASSET__X_FILES_SVG).size(12));
}

export function contentSearchFiltersRow(
  search: ContentSearch,
  theme: FileTheme,
  active: boolean,
): NativeElement {
  const include = search.include.value();
  const exclude = search.exclude.value();
  const activeCount = Number(Boolean(include.trim())) + Number(Boolean(exclude.trim()));

  return v_flex()
    .id(FILES__FILTERS_PANEL_ID)
    .w_full()
    .gap(4)
    .when(!active, (element) => element.hidden())
    .child(filterControls(search, theme, activeCount))
    .when(search.filtersOpen, (element) => element.child(searchFilterFields(search, theme)));
}

function filterControls(
  search: ContentSearch,
  theme: FileTheme,
  activeCount: number,
): NativeElement {
  const toggle = (cx: Parameters<ContentSearch["requestRerun"]>[0]): void => {
    search.filtersOpen = !search.filtersOpen;
    cx.notify();
  };
  return h_flex()
    .w_full()
    .h(24)
    .items_center()
    .justify_end()
    .gap(6)
    .when(activeCount > 0, (element) =>
      element.child(div().text_size(10).text_color(theme.muted).child(`${activeCount} active`)),
    )
    .child(
      div()
        .id(FILES__FILTERS_TOGGLE_BUTTON_ID)
        .p(2)
        .flex_none()
        .flex()
        .items_center()
        .justify_center()
        .rounded(4)
        .cursor_pointer()
        .tab_index(0)
        .role("button")
        .accessibility_label("Toggle search details")
        .tooltip("Toggle search details")
        .text_color(theme.muted)
        .hover((element) => element.bg(theme.hover).text_color(theme.foreground))
        .on_click((_event, cx) => toggle(cx))
        .on_key_down((event, cx) => {
          if (event.key !== KEYBOARD__ENTER_KEY && event.key !== "space") return;
          cx.stop_propagation();
          toggle(cx);
        })
        .child(svg(PRODUCT_ASSET__ELLIPSIS_FILES_SVG).size(14)),
    );
}

function searchFilterFields(search: ContentSearch, theme: FileTheme): NativeElement {
  return v_flex()
    .gap(6)
    .pb(2)
    .child(
      searchFilterField(FILES__SEARCH_INCLUDE_FIELD_ID, "files to include", search.include, theme),
    )
    .child(
      searchFilterField(FILES__SEARCH_EXCLUDE_FIELD_ID, "files to exclude", search.exclude, theme),
    );
}

function searchFilterField(
  id: string,
  label: string,
  state: ReturnType<typeof InputState.new>,
  theme: FileTheme,
): NativeElement {
  return v_flex()
    .id(id)
    .gap(2)
    .accessibility_label(label)
    .tooltip(label)
    .child(div().text_size(10).text_color(theme.muted).child(label))
    .child(
      Input.new(state)
        .h(26)
        .px(6)
        .rounded(6)
        .border_1()
        .border_color(theme.input)
        .bg(theme.surface)
        .text_size(12)
        .text_color(theme.foreground)
        .accessibility_label(label),
    );
}

export function contentSearchStatus(search: ContentSearch, theme: FileTheme): NativeElement | null {
  if (search.error) return searchStatusMessage(theme, search.error);
  if (search.hits && search.hits.totalMatches === 0 && !search.searching)
    return searchStatusMessage(theme, "No results. Try another search or adjust your filters.");
  return null;
}

function searchStatusMessage(theme: FileTheme, text: string): NativeElement {
  return div()
    .flex_1()
    .flex()
    .items_center()
    .justify_center()
    .px(16)
    .text_center()
    .text_size(11)
    .text_color(theme.muted)
    .child(text);
}
