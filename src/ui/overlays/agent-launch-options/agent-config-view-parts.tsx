import { OInput } from "@/ui/components/input";
import {
  PRODUCT_ASSET_PREFIX__ASSETS,
  PRODUCT_ASSET__BOT_SVG,
} from "@/config/definitions/product-assets";
import { KEYBOARD__ESCAPE_KEY } from "@/config/system-settings/keyboard";
import {
  AGENT_LOGO_ICON_FILES,
  EFFORT_LABEL,
  NEW_STYLE,
} from "@/config/definitions/agent-launch-storage";
import {
  AGENT_LAUNCH_OPTIONS__HOVER_CARD_CLOSE_DELAY_MS,
  AGENT_LAUNCH_OPTIONS__HOVER_CARD_OPEN_DELAY_MS,
} from "@/config/ui-settings/agent-launch-options";
import {
  AGENT_LAUNCH_OPTIONS__FAST_HOVER_CARD_POPUP_ID,
  AGENT_LAUNCH_OPTIONS__FAST_HOVER_CARD_TRIGGER_ID,
  AGENT_LAUNCH_OPTIONS__EFFORT_SELECT_TRIGGER_ID,
  AGENT_LAUNCH_OPTIONS__EFFORT_ITEM_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__EFFORT_LIST_ID,
  AGENT_LAUNCH_OPTIONS__MODEL_SELECT_TRIGGER_ID,
  AGENT_LAUNCH_OPTIONS__MODEL_GROUP_SELECT_TRIGGER_ID,
  AGENT_LAUNCH_OPTIONS__MODEL_GROUP_ITEM_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__MODEL_GROUP_LIST_ID,
  AGENT_LAUNCH_OPTIONS__MODEL_SOURCE_ITEM_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__MODEL_SOURCE_LIST_ID,
  AGENT_LAUNCH_OPTIONS__OUTPUT_STYLE_CREATE_NEW_ID,
  AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_CLEAR_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_ITEM_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_LIST_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_SELECT_ALL_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__OPTION_SELECT_ITEM_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__OPTION_SELECT_LIST_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__OPTION_SELECT_TRIGGER_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__ADVANCED_ARGUMENTS_TOGGLE_ID,
  AGENT_LAUNCH_OPTIONS__FAST_MODE_TOGGLE_ID,
  AGENT_LAUNCH_OPTIONS__OPTION_BOOLEAN_TOGGLE_ID_PREFIX,
} from "@/config/definitions/ui-ids/agent-launch-options-ids";
import {
  AGENT_SETTINGS__FAST_HOVER_CARD_POPUP_ID,
  AGENT_SETTINGS__FAST_HOVER_CARD_TRIGGER_ID,
  AGENT_SETTINGS__EFFORT_SELECT_TRIGGER_ID,
  AGENT_SETTINGS__EFFORT_ITEM_ID_PREFIX,
  AGENT_SETTINGS__EFFORT_LIST_ID,
  AGENT_SETTINGS__MODEL_SELECT_TRIGGER_ID,
  AGENT_SETTINGS__MODEL_GROUP_SELECT_TRIGGER_ID,
  AGENT_SETTINGS__MODEL_GROUP_ITEM_ID_PREFIX,
  AGENT_SETTINGS__MODEL_GROUP_LIST_ID,
  AGENT_SETTINGS__MODEL_SOURCE_ITEM_ID_PREFIX,
  AGENT_SETTINGS__MODEL_SOURCE_LIST_ID,
  AGENT_SETTINGS__OUTPUT_STYLE_CREATE_NEW_ID,
  AGENT_SETTINGS__OPTION_CHECKBOX_CLEAR_ID_PREFIX,
  AGENT_SETTINGS__OPTION_CHECKBOX_ITEM_ID_PREFIX,
  AGENT_SETTINGS__OPTION_CHECKBOX_LIST_ID_PREFIX,
  AGENT_SETTINGS__OPTION_CHECKBOX_SELECT_ALL_ID_PREFIX,
  AGENT_SETTINGS__OPTION_SELECT_ITEM_ID_PREFIX,
  AGENT_SETTINGS__OPTION_SELECT_LIST_ID_PREFIX,
  AGENT_SETTINGS__OPTION_SELECT_TRIGGER_ID_PREFIX,
  AGENT_SETTINGS__ADVANCED_ARGUMENTS_TOGGLE_ID,
  AGENT_SETTINGS__FAST_MODE_TOGGLE_ID,
  AGENT_SETTINGS__OPTION_BOOLEAN_TOGGLE_ID_PREFIX,
} from "@/config/definitions/ui-ids/agent-settings-ids";
import {
  booleanOptionToggle,
  fastModeButton,
} from "@/ui/overlays/agent-launch-options/option-toggles";
import { modelList } from "@/ui/overlays/agent-launch-options/model-list";
import {
  hoverCardPopup,
  hoverCardIds,
  type HoverCardIds,
} from "@/ui/overlays/agent-launch-options/hover-card-popup";
import { providerIcon } from "@/ui/overlays/agent-launch-options/provider-list";
import { renderMenuItem } from "@/ui/components/dropdown-menu";
import {
  OSelectMenuList,
  OSelectMenuTrigger,
  selectionScrollArea,
  type SelectMenuTriggerProps,
} from "@/ui/components/select-menu";
import { LIST_ITEM } from "@/ui/components/list-viewport";
import { selectionMark } from "@/ui/components/selection-ui";
import { dangerColor, type ThemeTokens } from "@/ui/overlays/agent-launch-options/theme-tokens";
import { optionEditorElements } from "@/ui/overlays/agent-launch-options/option-editor";
import type { OptionSpec } from "@/services/agent/agent-launch";
import type { Context, Element, NativeElement } from "gpui-kit";
import { spaces } from "herdr";
import type {
  AgentConfigCore,
  GroupOption,
} from "@/ui/overlays/agent-launch-options/agent-config-view";

function gridColumn(element: NativeElement, span: number, minWidth = 0): NativeElement {
  return element.flex_basis(0).flex_grow(span).flex_shrink(1).min_w(minWidth);
}

export const launchSpace = (p: { space?: string }): ReturnType<typeof spaces>[number] | undefined =>
  spaces().find((candidate) => candidate.id === p.space) ??
  spaces().find((candidate) => candidate.active);

export const agentConfigViewParts = {
  groupSelect(t: ThemeTokens): Element {
    const option = this.groupOption() as GroupOption;
    return (
      <h_flex
        id={
          this.settingsContext
            ? AGENT_SETTINGS__MODEL_GROUP_SELECT_TRIGGER_ID
            : AGENT_LAUNCH_OPTIONS__MODEL_GROUP_SELECT_TRIGGER_ID
        }
        w={80}
        h={LIST_ITEM.height}
        px={8}
        gap={6}
        items_center
        justify_between
        rounded={LIST_ITEM.radius}
        border_1
        border_color={this.groupOpen ? t.ring : t.input}
        bg={t.raised}
        cursor_pointer
        on_click={(_e, cx) => {
          this.groupOpen = !this.groupOpen;
          cx.notify();
        }}
      >
        <div text_size={11} text_color={t.foreground}>
          {option.groups.find((g) => g.id === this.modelGroup)?.label ??
            (this.modelGroup as string)}
        </div>
        <div text_size={10} text_color={t.muted}>
          ▾
        </div>
      </h_flex>
    );
  },

  groupFilterView(t: ThemeTokens): (Element | null)[] | null {
    const option = this.groupOption() as GroupOption | undefined;
    if (!option) return null;
    return [
      <h_flex mx={6} mb={2} h={LIST_ITEM.height} px={4} gap={8} items_center>
        <div flex_1 text_size={11} text_color={t.muted}>
          SHOW
        </div>
        {this.groupSelect(t)}
      </h_flex>,
      this.groupOpen ? (
        <v_flex mx={6} mb={2} py={2} rounded={6} border_1 border_color={t.border} bg={t.popover}>
          {this.scrollArea(
            this.settingsContext
              ? AGENT_SETTINGS__MODEL_GROUP_LIST_ID
              : AGENT_LAUNCH_OPTIONS__MODEL_GROUP_LIST_ID,
            option.groups.map(
              (g) =>
                renderMenuItem(
                  {
                    id: `${this.settingsContext ? AGENT_SETTINGS__MODEL_GROUP_ITEM_ID_PREFIX : AGENT_LAUNCH_OPTIONS__MODEL_GROUP_ITEM_ID_PREFIX}${g.id}`,
                    label: g.label,
                    onSelect: (_e, cx) => {
                      this.modelGroup = g.id;
                      this.groupOpen = false;
                      this.persistModelGroupSelection();
                      cx.notify();
                    },
                    children: (
                      <>
                        <div flex_1 text_size={12} text_color={t.foreground}>
                          {g.label}
                        </div>
                        {this.modelGroup === g.id && <div text_color={t.accent}>✓</div>}
                      </>
                    ),
                  },
                  0,
                  { boxMarginXPx: 4 },
                ) as Element,
            ),
          )}
        </v_flex>
      ) : null,
    ];
  },

  modelList(t: ThemeTokens): Element {
    return modelList(this.modelListOptions(t));
  },

  fastHoverCardIds(): HoverCardIds {
    return this.settingsContext
      ? {
          trigger: AGENT_SETTINGS__FAST_HOVER_CARD_TRIGGER_ID,
          popup: AGENT_SETTINGS__FAST_HOVER_CARD_POPUP_ID,
        }
      : {
          trigger: AGENT_LAUNCH_OPTIONS__FAST_HOVER_CARD_TRIGGER_ID,
          popup: AGENT_LAUNCH_OPTIONS__FAST_HOVER_CARD_POPUP_ID,
        };
  },

  tip(ids: HoverCardIds, optionId: string, label: string, trigger: Element, full = false): Element {
    const lit = (
      <div
        id={ids.trigger}
        w_full={full}
        flex_none={full}
        on_hover={(hovered, cx) => {
          if (hovered) this.hotTip = optionId;
          else if (this.hotTip === optionId) this.hotTip = null;
          cx.notify();
        }}
      >
        {trigger}
      </div>
    );
    return (
      <HoverCard
        id={ids.popup}
        anchor="top_center"
        open_delay={AGENT_LAUNCH_OPTIONS__HOVER_CARD_OPEN_DELAY_MS}
        close_delay={AGENT_LAUNCH_OPTIONS__HOVER_CARD_CLOSE_DELAY_MS}
        trigger={lit}
        content={this.hotTip === optionId ? hoverCardPopup(label) : <div />}
      />
    );
  },

  fieldLabelIcon(id: string, icon: string, label: string, t: ThemeTokens): Element {
    return this.tip(
      hoverCardIds("control", id, this.settingsContext !== undefined),
      id,
      label,
      <div size={18} flex_none flex items_center justify_center accessibility_label={label}>
        <svg
          path={`${PRODUCT_ASSET_PREFIX__ASSETS}${icon}`}
          size={12}
          flex_none
          text_color={t.foreground}
        />
      </div>,
    );
  },

  agentIcon(t: ThemeTokens): Element {
    const p = this.context();
    const file = AGENT_LOGO_ICON_FILES[this.key];
    if (file)
      return (
        <svg path={`${PRODUCT_ASSET_PREFIX__ASSETS}${file}`} size={18} text_color={t.foreground} />
      );
    const path = String(p.icon ?? "");
    if (path) return <svg path={path} size={18} text_color={t.foreground} />;
    return <svg path={PRODUCT_ASSET__BOT_SVG} size={18} text_color={t.muted} />;
  },

  providerRow(t: ThemeTokens, responsive = false): Element {
    const space = launchSpace(this.context());
    const remote = !this.settingsContext && Boolean(space?.machine);
    const enabled = !remote;
    const label =
      this.providerId === "none"
        ? this.spec.label
        : (this.providers[this.providerId]?.name ?? "None");
    return (
      <v_flex
        gap={2}
        w={responsive ? undefined : 48}
        w_full={responsive}
        min_w={responsive ? 0 : undefined}
        opacity={enabled ? undefined : 0.5}
        role="group"
        accessibility_label={`Model source: ${label}`}
      >
        {this.fieldLabelIcon("source-head", "hard-drive.svg", `Model source: ${label}`, t)}
        {this.selectionListContainer(this.modelSourceSelectionList(t, enabled), t)}
      </v_flex>
    );
  },

  modelSourceOptionRow(
    option: { id: string; label: string; icon: Element },
    t: ThemeTokens,
    enabled: boolean,
  ): Element {
    const prefix = this.settingsContext
      ? AGENT_SETTINGS__MODEL_SOURCE_ITEM_ID_PREFIX
      : AGENT_LAUNCH_OPTIONS__MODEL_SOURCE_ITEM_ID_PREFIX;
    return this.tip(
      hoverCardIds("source", option.id, this.settingsContext !== undefined),
      `${prefix}${option.id}`,
      option.label,
      renderMenuItem(
        {
          id: `${prefix}${option.id}`,
          label: option.label,
          accessibilityName: option.label,
          onSelect: enabled ? (_e, cx) => this.setProvider(option.id, cx) : undefined,
          disabled: !enabled,
          children: (
            <>
              {option.icon}
              <div flex_1 />
              {selectionMark(this.providerId === option.id, t)}
            </>
          ),
        },
        0,
        {
          boxMarginXPx: 0,
          boxWidthFull: true,
          boxPaddingLeftPx: 8,
          boxPaddingRightPx: 2,
          boxGapPx: 4,
          boxJustifyStart: true,
          boxOpacity: enabled ? undefined : 0.5,
        },
      ) as Element,
      true,
    );
  },

  modelSourceSelectionList(t: ThemeTokens, enabled: boolean): Element {
    const rows = [
      {
        id: "none",
        label: this.spec.label,
        icon: (
          <div size={24} flex_none flex items_center justify_center rounded={6} bg={t.raised}>
            {this.agentIcon(t)}
          </div>
        ),
      },
      ...Object.entries(this.providers ?? {}).map(([id, record]) => ({
        id,
        label: record?.name ?? id,
        icon: providerIcon(record, t, this.litellmEnabled),
      })),
    ];
    return (
      <v_flex gap={2}>
        {this.scrollArea(
          this.settingsContext
            ? AGENT_SETTINGS__MODEL_SOURCE_LIST_ID
            : AGENT_LAUNCH_OPTIONS__MODEL_SOURCE_LIST_ID,
          rows.map((option) => this.modelSourceOptionRow(option, t, enabled)),
          true,
        )}
      </v_flex>
    );
  },

  sectionHeading(title: string, t: ThemeTokens, first = false): Element {
    const advanced = title === "HARNESS CLI ADVANCED ARGUMENTS";
    const advancedToggleId = this.settingsContext
      ? AGENT_SETTINGS__ADVANCED_ARGUMENTS_TOGGLE_ID
      : AGENT_LAUNCH_OPTIONS__ADVANCED_ARGUMENTS_TOGGLE_ID;
    return (
      <h_flex
        mx={8}
        mt={first ? 6 : 12}
        mb={8}
        items_center
        gap={6}
        text_size={10}
        font_medium
        text_color={t.dim}
        id={advanced ? advancedToggleId : undefined}
        role={advanced ? "button" : undefined}
        accessibility_label={
          advanced ? `${title}, ${this.collapsedAdvanced ? "collapsed" : "expanded"}` : undefined
        }
        cursor_pointer={advanced}
        on_click={advanced ? (_e, cx) => this.toggleAdvancedArguments(cx) : undefined}
      >
        <div flex_1>{title}</div>
        {advanced && (
          <div flex_none text_size={12}>
            {this.collapsedAdvanced ? "›" : "⌄"}
          </div>
        )}
      </h_flex>
    );
  },

  separator(t: ThemeTokens): Element {
    return <div h={1} mx={6} mt={14} bg={t.border} />;
  },

  effortList(t: ThemeTokens): Element {
    return this.scrollArea(
      this.settingsContext ? AGENT_SETTINGS__EFFORT_LIST_ID : AGENT_LAUNCH_OPTIONS__EFFORT_LIST_ID,
      (this.current()?.efforts ?? []).map(
        (e) =>
          renderMenuItem(
            {
              id: `${this.settingsContext ? AGENT_SETTINGS__EFFORT_ITEM_ID_PREFIX : AGENT_LAUNCH_OPTIONS__EFFORT_ITEM_ID_PREFIX}${e}`,
              label: EFFORT_LABEL[e] ?? e,
              onSelect: (_e, cx) => {
                this.effort = e;
                this.open = null;
                this.persistModelSelectionAndVisibility();
                cx.notify();
              },
              children: (
                <>
                  <div flex_1>{EFFORT_LABEL[e] ?? e}</div>
                  {selectionMark(this.effort === e, t)}
                </>
              ),
            },
            0,
            {},
          ) as Element,
      ),
      true,
    );
  },

  selectionListItem(id: string, t: ThemeTokens, horizontalMargin?: number): Element {
    return renderMenuItem({ id, label: "", children: undefined }, 0, {
      boxMarginXPx: horizontalMargin,
    }) as Element;
  },

  scrollArea(id: string, rows: Element[], fixedHeight = false): Element {
    return selectionScrollArea(id, rows, fixedHeight);
  },

  selectTrigger(options: SelectMenuTriggerProps): Element {
    return OSelectMenuTrigger(options);
  },

  selectTriggerId(id: string): string {
    const settingsSurface = this.settingsContext !== undefined;
    if (id === "model")
      return settingsSurface
        ? AGENT_SETTINGS__MODEL_SELECT_TRIGGER_ID
        : AGENT_LAUNCH_OPTIONS__MODEL_SELECT_TRIGGER_ID;
    if (id === "effort")
      return settingsSurface
        ? AGENT_SETTINGS__EFFORT_SELECT_TRIGGER_ID
        : AGENT_LAUNCH_OPTIONS__EFFORT_SELECT_TRIGGER_ID;
    return `${settingsSurface ? AGENT_SETTINGS__OPTION_SELECT_TRIGGER_ID_PREFIX : AGENT_LAUNCH_OPTIONS__OPTION_SELECT_TRIGGER_ID_PREFIX}${id}`;
  },

  selectList(
    listId: string,
    options: { id: string; label: string; value: string }[],
    current: unknown,
    onPick: (name: string, cx: Context) => void,
    t: ThemeTokens,
  ): Element {
    return OSelectMenuList({ listId, options, current: current as string, onPick });
  },

  renderOptionField(id: string, t: ThemeTokens): Element | null {
    const option = this.spec.options[id];
    if (option.type === "model") {
      return this.selectTrigger({
        id: this.selectTriggerId(id),
        label: option.label,
        value: this.current()?.label ?? "…",
        open: this.open === "model",
        onToggle: (cx) => this.toggleOptionSelect("model", cx),
      });
    }
    if (option.type === "effort") {
      if ((this.current()?.efforts ?? []).length === 0) return null;
      return this.selectTrigger({
        id: this.selectTriggerId(id),
        label: option.label,
        value: EFFORT_LABEL[this.effort as string] ?? this.effort ?? "…",
        open: this.open === "effort",
        onToggle: (cx) => this.toggleOptionSelect("effort", cx),
      });
    }
    if (option.type === "toggle") return this.booleanOptionToggle(id, option, t);
    return this.optionMenuTrigger(id, option, t);
  },

  optionMenuTrigger(id: string, option: OptionSpec, t: ThemeTokens): Element {
    const styles = option.source === "claudeOutputStyles";
    return this.selectTrigger({
      id: this.selectTriggerId(id),
      label: this.getOptionFieldLabel(option, styles),
      value: this.values[id] as string,
      open: this.open === id || (styles && this.naming),
      onToggle: (cx) => {
        if (styles && this.naming) return;
        this.toggleOptionSelect(id, cx);
      },
      valueEl: styles && this.naming ? this.outputStyleNameInput() : null,
      borderColor: styles && this.nameError ? dangerColor() : null,
    });
  },

  outputStyleNameInput(): Element {
    return (
      <div
        flex_1
        min_w={0}
        on_key_down={(e, cx) => {
          if (e.key === KEYBOARD__ESCAPE_KEY) {
            this.cancelOutputStyleCreation(cx);
            cx.stop_propagation();
          }
        }}
      >
        <OInput model={this.styleInput} />
      </div>
    );
  },

  renderOptionSelectionList(id: string, t: ThemeTokens): Element | null {
    const option = this.spec.options[id];
    if (option.type === "model") return this.modelList(t);
    if (option.type === "effort") return this.effortList(t);
    if (option.type === "toggle") return <v_flex />;
    const choices =
      option.source === "claudeOutputStyles"
        ? [...this.styles, NEW_STYLE]
        : (option.choices as string[]);
    const settingsSurface = this.settingsContext !== undefined;
    const itemIdPrefix = settingsSurface
      ? AGENT_SETTINGS__OPTION_SELECT_ITEM_ID_PREFIX
      : AGENT_LAUNCH_OPTIONS__OPTION_SELECT_ITEM_ID_PREFIX;
    const items = choices.map((value) => {
      let itemId = `${itemIdPrefix}${id}-${value}`;
      if (value === NEW_STYLE)
        itemId = settingsSurface
          ? AGENT_SETTINGS__OUTPUT_STYLE_CREATE_NEW_ID
          : AGENT_LAUNCH_OPTIONS__OUTPUT_STYLE_CREATE_NEW_ID;
      return { id: itemId, label: value, value };
    });
    return this.selectList(
      `${settingsSurface ? AGENT_SETTINGS__OPTION_SELECT_LIST_ID_PREFIX : AGENT_LAUNCH_OPTIONS__OPTION_SELECT_LIST_ID_PREFIX}${id}`,
      items,
      this.values[id],
      (name, cx) => this.selectOptionChoice(id, name, cx),
      t,
    );
  },

  selectFieldGroup(ids: string[], t: ThemeTokens): Element[] {
    const box = (list: Element | null) => (
      <v_flex mx={6} py={4} rounded={8} border_1 border_color={t.border} bg={t.popover}>
        {list as Element}
      </v_flex>
    );
    const cells = ids.map((id) => this.renderOptionField(id, t)).filter(Boolean) as Element[];
    return [
      <h_flex mx={6} gap={8}>
        {cells}
      </h_flex>,
      ...ids
        .filter((id) => this.open === id && this.renderOptionField(id, t))
        .map((id) => box(this.renderOptionSelectionList(id, t))),
    ];
  },

  checkboxOptionAction(id: string, label: string, all: boolean, t: ThemeTokens): Element {
    let actionId: string;
    if (all) {
      actionId = this.settingsContext
        ? `${AGENT_SETTINGS__OPTION_CHECKBOX_SELECT_ALL_ID_PREFIX}${id}`
        : `${AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_SELECT_ALL_ID_PREFIX}${id}`;
    } else {
      actionId = this.settingsContext
        ? `${AGENT_SETTINGS__OPTION_CHECKBOX_CLEAR_ID_PREFIX}${id}`
        : `${AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_CLEAR_ID_PREFIX}${id}`;
    }
    return (
      <div
        id={actionId}
        cursor_pointer
        text_size={10}
        text_color={t.accent}
        hover={(s) => s.opacity(0.7)}
        on_click={(_e, cx) => this.setAllCheckboxOptions(id, all, cx)}
      >
        {label}
      </div>
    );
  },

  checkboxGroup(id: string, t: ThemeTokens): Element {
    const option = this.spec.options[id];
    const on = new Set(this.values[id] as string[]);
    const settingsSurface = this.settingsContext !== undefined;
    return (
      <v_flex
        mx={6}
        py={6}
        px={10}
        gap={4}
        rounded={7}
        border_1
        border_color={t.input}
        bg={t.raised}
      >
        <h_flex gap={8} items_center>
          <div flex_1 text_size={9} text_color={t.dim}>
            {option.label}
          </div>
          {option.bulk && this.checkboxOptionAction(id, "all", true, t)}
          {option.bulk && this.checkboxOptionAction(id, "clear", false, t)}
        </h_flex>
        {this.scrollArea(
          `${settingsSurface ? AGENT_SETTINGS__OPTION_CHECKBOX_LIST_ID_PREFIX : AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_LIST_ID_PREFIX}${id}`,
          option.items!.map((item) => {
            const checked = on.has(item.id);
            return renderMenuItem(
              {
                id: `${settingsSurface ? AGENT_SETTINGS__OPTION_CHECKBOX_ITEM_ID_PREFIX : AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_ITEM_ID_PREFIX}${id}-${item.id}`,
                label: item.label ?? item.id,
                onSelect: (_e, cx) => this.toggleCheckboxOption(id, item.id, cx),
                children: (
                  <>
                    <div
                      size={14}
                      flex_none
                      flex
                      items_center
                      justify_center
                      rounded={3}
                      border_1
                      border_color={checked ? t.accent : t.muted}
                      text_size={10}
                      text_color={t.accent}
                    >
                      {checked ? "✓" : ""}
                    </div>
                    {item.label ?? item.id}
                  </>
                ),
              },
              0,
              { boxMarginXPx: 0, boxFlexNone: true },
            ) as Element;
          }),
        )}
      </v_flex>
    );
  },

  sectionBody(
    section: { title: string; options: string[]; gap?: number },
    t: ThemeTokens,
  ): Element {
    if (section.title === "HARNESS CLI ARGUMENTS") return this.launchArgumentsForm(t);
    const rows = this.spec.ui?.rows ?? [];
    const done = new Set();
    const parts = [];
    for (const id of section.options) {
      if (done.has(id)) continue;
      const option = this.spec.options[id];
      const row = rows.find((ids) => ids.includes(id));
      if (row) {
        const ids = row.filter((rowId) => section.options.includes(rowId));
        ids.forEach((rowId) => done.add(rowId));
        parts.push(...this.selectFieldGroup(ids, t));
      } else if (option.type === "provider") parts.push(this.providerRow(t));
      else if (option.type === "checklist") parts.push(this.checkboxGroup(id, t));
      else if (option.type === "editor") parts.push(...optionEditorElements(this, id, t));
      else parts.push(...this.selectFieldGroup([id], t));
    }
    return (
      <v_flex w_full gap={section.gap ?? 8}>
        {parts}
      </v_flex>
    );
  },

  launchArgumentsForm(t: ThemeTokens): Element {
    return (
      <h_flex w_full min_w={0} mx={6} gap={10} items_start>
        {gridColumn(this.providerRow(t, true), 2, 48)}
        {gridColumn(this.modelSelectionField(t), 6)}
        {gridColumn(this.effortRadioGroup(t), 3, 78)}
        {this.spec.options.fast && gridColumn(this.fastModeToggle(t), 1, 30)}
      </h_flex>
    );
  },

  selectionListContainer(list: Element | null, t: ThemeTokens): Element {
    return (
      <v_flex mx={6} py={4} rounded={8} border_1 border_color={t.border} bg={t.popover}>
        {list as Element}
      </v_flex>
    );
  },

  modelSelectionField(t: ThemeTokens): Element {
    return (
      <v_flex gap={2} min_w={0}>
        {this.fieldLabelIcon("model-head", "bot.svg", "Model", t)}
        {this.selectionListContainer(this.modelList(t), t)}
      </v_flex>
    );
  },

  effortRadioGroup(t: ThemeTokens): Element {
    const efforts = this.current()?.efforts ?? [];
    return (
      <v_flex gap={2}>
        {this.fieldLabelIcon("effort-head", "sliders-horizontal.svg", "Effort", t)}
        {efforts.length ? (
          this.selectionListContainer(this.effortList(t), t)
        ) : (
          <div px={4} py={2} rounded={4} bg={t.raised} text_size={10} text_color={t.muted}>
            —
          </div>
        )}
      </v_flex>
    );
  },

  fastModeToggle(t: ThemeTokens): Element {
    const on = Boolean(this.values.fast);
    const enabled = this.fastAvailable();
    const button = fastModeButton({
      id: this.settingsContext
        ? AGENT_SETTINGS__FAST_MODE_TOGGLE_ID
        : AGENT_LAUNCH_OPTIONS__FAST_MODE_TOGGLE_ID,
      on,
      enabled,
      t,
      onToggle: (cx) => {
        this.values.fast = !on;
        this.persistLaunchPreset();
        cx.notify();
      },
    });
    return (
      <v_flex gap={2} flex_none>
        <div h={18} />
        {this.tip(
          this.fastHoverCardIds(),
          "fast",
          enabled ? "Fast mode" : "Fast mode is unavailable for this model",
          button,
        )}
      </v_flex>
    );
  },

  booleanOptionToggle(id: string, option: OptionSpec, t: ThemeTokens): Element {
    const on = Boolean(this.values[id]);
    return booleanOptionToggle(option.label, {
      id: `${
        this.settingsContext
          ? AGENT_SETTINGS__OPTION_BOOLEAN_TOGGLE_ID_PREFIX
          : AGENT_LAUNCH_OPTIONS__OPTION_BOOLEAN_TOGGLE_ID_PREFIX
      }${id}`,
      on,
      enabled: id === "fast" ? this.fastAvailable() : true,
      t,
      onToggle: (cx) => {
        this.values[id] = !on;
        this.persistLaunchPreset();
        cx.notify();
      },
    });
  },
} satisfies ThisType<AgentConfigCore>;

export type AgentConfigViewParts = typeof agentConfigViewParts;
