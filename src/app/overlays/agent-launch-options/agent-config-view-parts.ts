import type { Context, Element } from "gpui-kit";
import { PRODUCT_ASSET_PREFIX__ASSETS } from "@/settings/definitions/product-assets";
import { EFFORT_LABEL, NEW_STYLE } from "@/settings/definitions/agent-launch-storage";
import {
  AGENT_LAUNCH_OPTIONS__FAST_HOVER_CARD_POPUP_ID,
  AGENT_LAUNCH_OPTIONS__FAST_HOVER_CARD_TRIGGER_ID,
  AGENT_LAUNCH_OPTIONS__EFFORT_SELECT_TRIGGER_ID,
  AGENT_LAUNCH_OPTIONS__EFFORT_ITEM_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__EFFORT_LIST_ID,
  AGENT_LAUNCH_OPTIONS__MODEL_SELECT_TRIGGER_ID,
  AGENT_LAUNCH_OPTIONS__MODEL_GROUP_ITEM_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__MODEL_GROUP_LIST_ID,
  AGENT_LAUNCH_OPTIONS__MODEL_SOURCE_ITEM_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__OUTPUT_STYLE_CREATE_NEW_ID,
  AGENT_LAUNCH_OPTIONS__OPTION_SELECT_ITEM_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__OPTION_SELECT_LIST_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__OPTION_SELECT_TRIGGER_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__OPTION_BOOLEAN_TOGGLE_ID_PREFIX,
} from "@/settings/definitions/ui-ids/agent-launch-options-ids";
import {
  AGENT_SETTINGS__FAST_HOVER_CARD_POPUP_ID,
  AGENT_SETTINGS__FAST_HOVER_CARD_TRIGGER_ID,
  AGENT_SETTINGS__EFFORT_SELECT_TRIGGER_ID,
  AGENT_SETTINGS__EFFORT_ITEM_ID_PREFIX,
  AGENT_SETTINGS__EFFORT_LIST_ID,
  AGENT_SETTINGS__MODEL_SELECT_TRIGGER_ID,
  AGENT_SETTINGS__MODEL_GROUP_ITEM_ID_PREFIX,
  AGENT_SETTINGS__MODEL_GROUP_LIST_ID,
  AGENT_SETTINGS__MODEL_SOURCE_ITEM_ID_PREFIX,
  AGENT_SETTINGS__OUTPUT_STYLE_CREATE_NEW_ID,
  AGENT_SETTINGS__OPTION_SELECT_ITEM_ID_PREFIX,
  AGENT_SETTINGS__OPTION_SELECT_LIST_ID_PREFIX,
  AGENT_SETTINGS__OPTION_SELECT_TRIGGER_ID_PREFIX,
  AGENT_SETTINGS__OPTION_BOOLEAN_TOGGLE_ID_PREFIX,
} from "@/settings/definitions/ui-ids/agent-settings-ids";
import BooleanOptionToggle from "@/app/overlays/agent-launch-options/BooleanOptionToggle.herdr";
import ModelList from "@/app/overlays/agent-launch-options/ModelList.herdr";
import {
  hoverCardIds,
  type HoverCardIds,
} from "@/app/overlays/agent-launch-options/hover-card-popup";
import { renderMenuItem } from "@/app/components/dropdown-menu";
import { selectionScrollArea } from "@/app/components/select-menu";
import OSelectMenuList from "@/app/components/OSelectMenuList.herdr";
import OSelectMenuTrigger from "@/app/components/OSelectMenuTrigger.herdr";
import type { SelectMenuTriggerProps } from "@/app/components/select-menu.types";
import { selectionMark } from "@/app/components/selection-ui";
import { dangerColor } from "@/app/overlays/agent-launch-options/theme-tokens";
import { optionEditorElements } from "@/app/overlays/agent-launch-options/option-editor";
import type { OptionSpec } from "@/app/services/agent/agent-launch";
import { spaces } from "herdr";
import type {
  AgentConfigCore,
  GroupOption,
} from "@/app/overlays/agent-launch-options/agent-config-view";
import CheckMark from "@/app/overlays/agent-launch-options/CheckMark.herdr";
import CheckboxGroup from "@/app/overlays/agent-launch-options/CheckboxGroup.herdr";
import CheckboxOptionAction from "@/app/overlays/agent-launch-options/CheckboxOptionAction.herdr";
import EffortRadioGroup from "@/app/overlays/agent-launch-options/EffortRadioGroup.herdr";
import EmptyList from "@/app/overlays/agent-launch-options/EmptyList.herdr";
import FastModeToggle from "@/app/overlays/agent-launch-options/FastModeToggle.herdr";
import FieldLabelIcon from "@/app/overlays/agent-launch-options/FieldLabelIcon.herdr";
import FieldRow from "@/app/overlays/agent-launch-options/FieldRow.herdr";
import FlexSpacer from "@/app/overlays/agent-launch-options/FlexSpacer.herdr";
import FlexText from "@/app/overlays/agent-launch-options/FlexText.herdr";
import GroupFilterHeader from "@/app/overlays/agent-launch-options/GroupFilterHeader.herdr";
import GroupFilterList from "@/app/overlays/agent-launch-options/GroupFilterList.herdr";
import GroupOptionLabel from "@/app/overlays/agent-launch-options/GroupOptionLabel.herdr";
import GroupSelect from "@/app/overlays/agent-launch-options/GroupSelect.herdr";
import LaunchAgentIcon from "@/app/overlays/agent-launch-options/LaunchAgentIcon.herdr";
import LaunchArgumentsForm from "@/app/overlays/agent-launch-options/LaunchArgumentsForm.herdr";
import ModelSelectionField from "@/app/overlays/agent-launch-options/ModelSelectionField.herdr";
import ModelSourceSelectionList from "@/app/overlays/agent-launch-options/ModelSourceSelectionList.herdr";
import OutputStyleNameInput from "@/app/overlays/agent-launch-options/OutputStyleNameInput.herdr";
import ProviderRow from "@/app/overlays/agent-launch-options/ProviderRow.herdr";
import SectionBody from "@/app/overlays/agent-launch-options/SectionBody.herdr";
import LaunchSectionHeading from "@/app/overlays/agent-launch-options/LaunchSectionHeading.herdr";
import SelectionListContainer from "@/app/overlays/agent-launch-options/SelectionListContainer.herdr";
import Separator from "@/app/overlays/agent-launch-options/Separator.herdr";
import Tip from "@/app/overlays/agent-launch-options/Tip.herdr";

export function launchSpace(p: { space?: string }): ReturnType<typeof spaces>[number] | undefined {
  return (
    spaces().find((candidate) => candidate.id === p.space) ??
    spaces().find((candidate) => candidate.active)
  );
}

export const agentConfigViewParts = {
  groupSelect(): Element {
    return GroupSelect({ view: this });
  },

  groupFilterView(): (Element | null)[] | null {
    const option = this.groupOption() as GroupOption | undefined;
    if (!option) return null;
    const rows = option.groups.map(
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
            children: [
              GroupOptionLabel({ label: g.label }),
              this.modelGroup === g.id ? CheckMark({}) : null,
            ],
          },
          0,
          { boxMarginXPx: 4 },
        ) as Element,
    );
    return [
      GroupFilterHeader({ view: this }),
      this.groupOpen
        ? GroupFilterList({
            list: this.scrollArea(
              this.settingsContext
                ? AGENT_SETTINGS__MODEL_GROUP_LIST_ID
                : AGENT_LAUNCH_OPTIONS__MODEL_GROUP_LIST_ID,
              rows,
            ),
          })
        : null,
    ];
  },

  modelList(): Element {
    return ModelList({ options: this.modelListOptions() });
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
    return Tip({ view: this, ids, optionId, label, trigger, full });
  },

  fieldLabelIcon(id: string, icon: string, label: string): Element {
    return this.tip(
      hoverCardIds("control", id, this.settingsContext !== undefined),
      id,
      label,
      FieldLabelIcon({ path: `${PRODUCT_ASSET_PREFIX__ASSETS}${icon}`, label }),
    );
  },

  agentIcon(): Element {
    return LaunchAgentIcon({ view: this });
  },

  providerRow(responsive = false): Element {
    const space = launchSpace(this.context());
    const remote = !this.settingsContext && Boolean(space?.machine);
    const label =
      this.providerId === "none"
        ? this.spec.label
        : (this.providers[this.providerId]?.name ?? "None");
    return ProviderRow({ view: this, responsive, enabled: !remote, label });
  },

  modelSourceOptionRow(
    option: { id: string; label: string; icon: Element },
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
          children: [option.icon, FlexSpacer({}), selectionMark(this.providerId === option.id)],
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

  modelSourceSelectionList(enabled: boolean): Element {
    return ModelSourceSelectionList({ view: this, enabled });
  },

  sectionHeading(title: string, first = false): Element {
    return LaunchSectionHeading({ view: this, title, first });
  },

  separator(): Element {
    return Separator({});
  },

  effortList(): Element {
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
              children: [
                FlexText({ text: EFFORT_LABEL[e] ?? e }),
                selectionMark(this.effort === e),
              ],
            },
            0,
            {},
          ) as Element,
      ),
      true,
    );
  },

  selectionListItem(id: string, horizontalMargin?: number): Element {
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
  ): Element {
    return OSelectMenuList({ listId, options, current: current as string, onPick });
  },

  renderOptionField(id: string): Element | null {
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
    if (option.type === "toggle") return this.booleanOptionToggle(id, option);
    return this.optionMenuTrigger(id, option);
  },

  optionMenuTrigger(id: string, option: OptionSpec): Element {
    const styles = option.source === "claudeOutputStyles";
    return this.selectTrigger({
      id: this.selectTriggerId(id),
      label: this.getOptionFieldLabel(option, styles),
      value: this.values[id] as string,
      open: this.open === id || (styles && this.naming),
      onToggle: (cx: Context) => {
        if (styles && this.naming) return;
        this.toggleOptionSelect(id, cx);
      },
      valueEl: styles && this.naming ? this.outputStyleNameInput() : null,
      borderColor: styles && this.nameError ? dangerColor() : null,
    });
  },

  outputStyleNameInput(): Element {
    return OutputStyleNameInput({ view: this });
  },

  renderOptionSelectionList(id: string): Element | null {
    const option = this.spec.options[id];
    if (option.type === "model") return this.modelList();
    if (option.type === "effort") return this.effortList();
    if (option.type === "toggle") return EmptyList({});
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
    );
  },

  selectFieldGroup(ids: string[]): Element[] {
    const cells = ids.map((id) => this.renderOptionField(id)).filter(Boolean) as Element[];
    return [
      FieldRow({ cells }),
      ...ids
        .filter((id) => this.open === id && this.renderOptionField(id))
        .map((id) => SelectionListContainer({ list: this.renderOptionSelectionList(id) })),
    ];
  },

  checkboxOptionAction(id: string, label: string, all: boolean): Element {
    return CheckboxOptionAction({ view: this, id, label, all });
  },

  checkboxGroup(id: string): Element {
    return CheckboxGroup({ view: this, id });
  },

  sectionBody(section: { title: string; options: string[]; gap?: number }): Element {
    if (section.title === "HARNESS CLI ARGUMENTS") return this.launchArgumentsForm();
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
        parts.push(...this.selectFieldGroup(ids));
      } else if (option.type === "provider") parts.push(this.providerRow());
      else if (option.type === "checklist") parts.push(this.checkboxGroup(id));
      else if (option.type === "editor") parts.push(...optionEditorElements(this, id));
      else parts.push(...this.selectFieldGroup([id]));
    }
    return SectionBody({ parts, gap: section.gap ?? 8 });
  },

  launchArgumentsForm(): Element {
    return LaunchArgumentsForm({ view: this });
  },

  selectionListContainer(list: Element | null): Element {
    return SelectionListContainer({ list });
  },

  modelSelectionField(): Element {
    return ModelSelectionField({ view: this });
  },

  effortRadioGroup(): Element {
    return EffortRadioGroup({ view: this });
  },

  fastModeToggle(): Element {
    return FastModeToggle({ view: this });
  },

  booleanOptionToggle(id: string, option: OptionSpec): Element {
    const on = Boolean(this.values[id]);
    return BooleanOptionToggle({
      label: option.label,
      input: {
        id: `${
          this.settingsContext
            ? AGENT_SETTINGS__OPTION_BOOLEAN_TOGGLE_ID_PREFIX
            : AGENT_LAUNCH_OPTIONS__OPTION_BOOLEAN_TOGGLE_ID_PREFIX
        }${id}`,
        on,
        enabled: id === "fast" ? this.fastAvailable() : true,
        onToggle: (cx: Context) => {
          this.values[id] = !on;
          this.persistLaunchPreset();
          cx.notify();
        },
      },
    });
  },
} satisfies ThisType<AgentConfigCore>;

export type AgentConfigViewParts = typeof agentConfigViewParts;
