import { div, svg, type NativeElement } from "gpui-kit";
import { Button, HoverCard, h_flex, v_flex } from "gpui-base";
import { appHome, setShared, shared, theme } from "herdr";
import { MOD__BOTTOM_STATUS_BAR_ID } from "../../../config/definitions/mod-ids.js";
import {
  BOTTOM_STATUS_BAR__HOVER_TOOLTIP_ID_PREFIX,
  BOTTOM_STATUS_BAR__USAGE_CLUSTER_ID,
} from "../../../config/definitions/ui-ids/bottom-status-bar-ids.js";
import {
  PRODUCT_ASSET__BOTTOM_BAR_CHART_COLUMN_SVG,
  PRODUCT_ASSET__TRIANGLE_ALERT_SVG,
} from "../../../config/definitions/product-assets.js";
import * as UI from "../../../config/ui-settings/bottom-status-bar-layout.js";
import { openAgentSettings } from "../../../composables/bottom-status-bar/open-agent-settings.js";
import { usageProviderLabel } from "../../../services/usage/usage-sources.js";
import {
  formatPoolWindowName,
  shortenGroup,
  type UsageReading,
} from "../../../services/usage/usage.js";
import {
  readSettingsText,
  writeSettingsText,
} from "../../../services/agent-settings/persistence.js";
import { themeColor } from "../../extensions/theme-color.js";
import { footerControlHover } from "./footer-segment-fit.js";
import { providerLogoIcon } from "./usage-meter.js";

export const USAGE_LINE_COPY = {
  usage: "Usage",
  used: "Used",
  remaining: "Remaining",
  refresh: "Refresh rate limits",
  configure: "Configure usage tracking",
  title: "Agent usage limits",
  description: "Connect your AI provider accounts to see their usage in real time.",
  supports: "Supports:",
  claude: "Claude",
  openai: "OpenAI",
  opencode: "OpenCode",
  connect: "Connect an account",
  hide: "Hide from status bar",
  pending: "···",
  unavailable: "--",
  separator: "·",
} as const;

export type UsageRowLevel = 0 | 1 | 2;
export type UsageRowWidths = {
  available: number;
  chipGap: number;
  unitLabelWidth: number;
  moreChipWidth: number;
  chips: Record<string, readonly [number, number, number]>;
};
export type UsageChipFacts = {
  provider: string;
  urgent: boolean;
  percentage: readonly [boolean, boolean, boolean];
};

const STALE_LABEL_SLACK_PX = 8;
const USAGE_EMPTY_HIDE_ID = "usage-empty-hide";
const USAGE_EMPTY_CONNECT_ID = "usage-empty-connect";
const USAGE_EMPTY_CARD_ID = "usage-empty-card";
const USAGE_EMPTY_DISMISSED_KEY = `${MOD__BOTTOM_STATUS_BAR_ID}.usage-empty-dismissed`;
const USAGE_EMPTY_SETTINGS_PATH = `${appHome()}/bottom-status-bar.json`;
let emptyStateDismissed = false;

void readSettingsText(USAGE_EMPTY_SETTINGS_PATH, null).then((text) => {
  emptyStateDismissed = usageEmptyDismissedFrom(text);
  if (emptyStateDismissed) setShared(USAGE_EMPTY_DISMISSED_KEY, true);
});

export function usageEmptyDismissedFrom(text: string | null | undefined): boolean {
  try {
    const parsed: unknown = JSON.parse(text ?? "null");
    return (
      typeof parsed === "object" &&
      parsed !== null &&
      "usageEmptyDismissed" in parsed &&
      parsed.usageEmptyDismissed === true
    );
  } catch {
    return false;
  }
}

export async function writeUsageEmptyDismissal(
  base: string | null | undefined,
  write: (text: string, base: string | null | undefined) => Promise<unknown>,
): Promise<boolean> {
  try {
    const parsed: unknown = base ? JSON.parse(base) : {};
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return false;
    await write(JSON.stringify({ ...parsed, usageEmptyDismissed: true }), base);
    return true;
  } catch {
    return false;
  }
}

function rowWidth(widths: UsageRowWidths, chips: readonly UsageChipFacts[], level: UsageRowLevel) {
  const items = chips.map((chip) => widths.chips[chip.provider]?.[level] ?? 0);
  if (chips.some((chip) => chip.percentage[level])) items.push(widths.unitLabelWidth);
  return (
    items.reduce((sum, width) => sum + width, 0) + widths.chipGap * Math.max(0, items.length - 1)
  );
}

export function chooseUsageRowLayout(
  widths: UsageRowWidths,
  chips: readonly UsageChipFacts[],
): { level: UsageRowLevel; collapsed: string[] } {
  const room = widths.available - STALE_LABEL_SLACK_PX;
  for (const level of [0, 1, 2] as const) {
    if (rowWidth(widths, chips, level) <= room) return { level, collapsed: [] };
  }
  const candidates = chips.map((chip) => ({
    provider: chip.provider,
    width: widths.chips[chip.provider]?.[2] ?? 0,
    urgent: chip.urgent,
    percentage: chip.percentage[2],
  }));
  const needed = rowWidth(widths, chips, 2) - room + widths.moreChipWidth + widths.chipGap;
  const dropOrder = [
    ...candidates
      .filter((chip) => !chip.urgent)
      .slice()
      .reverse(),
    ...candidates
      .filter((chip) => chip.urgent)
      .slice()
      .reverse(),
  ];
  const collapsed: string[] = [];
  let freed = 0;
  let percentages = candidates.filter((chip) => chip.percentage).length;
  for (const chip of dropOrder) {
    if (freed >= needed) break;
    if (chip.urgent && candidates.filter((candidate) => candidate.urgent).length === 1) continue;
    collapsed.push(chip.provider);
    freed += chip.width + widths.chipGap;
    if (chip.percentage && --percentages === 0 && widths.unitLabelWidth > 0)
      freed += widths.unitLabelWidth + widths.chipGap;
  }
  return { level: 2, collapsed };
}

export function usageErrorAlert(reading: UsageReading): NativeElement {
  return svg(PRODUCT_ASSET__TRIANGLE_ALERT_SVG)
    .size(UI.USAGE_ERROR_ALERT__ICON_SIZE_PX)
    .flex_none()
    .text_color(themeColor(theme().muted))
    .role("image")
    .accessibility_label(`${usageProviderLabel(reading.provider)}: ${reading.label}`);
}

export function usageOverflowChip(hidden: UsageReading[]): NativeElement {
  return h_flex()
    .h(UI.USAGE_OVERFLOW__HEIGHT_PX)
    .w(UI.USAGE_OVERFLOW__WIDTH_PX)
    .items_center()
    .justify_center()
    .px(UI.USAGE_OVERFLOW__PADDING_X_PX)
    .rounded_full()
    .border_1()
    .text_size(UI.USAGE_OVERFLOW__TEXT_SIZE_PX)
    .font_medium()
    .text_color(themeColor(theme().foreground))
    .accessibility_label(hidden.map((reading) => usageProviderLabel(reading.provider)).join(", "))
    .child(`+${hidden.length}`);
}

export function usageGroupedPools(
  reading: UsageReading,
  remaining: boolean,
  tightestOnly = false,
): NativeElement {
  const groups = new Map<string, typeof reading.buckets>();
  const selectedBuckets = tightestOnly
    ? [...reading.buckets].sort((a, b) => a.windowMinutes - b.windowMinutes).slice(0, 1)
    : reading.buckets;
  for (const bucket of selectedBuckets) {
    const group = bucket.group ?? "";
    groups.set(group, [...(groups.get(group) ?? []), bucket]);
  }
  return h_flex()
    .items_center()
    .gap(UI.USAGE_DETAIL_PART__GAP_PX)
    .children(
      [...groups].flatMap(([group, groupBuckets], groupIndex) => [
        ...(groupIndex ? [div().w(1).h(12).bg(themeColor(theme().border))] : []),
        div()
          .max_w(120)
          .truncate()
          .text_color(themeColor(theme().muted))
          .child(shortenGroup(group)),
        ...groupBuckets.flatMap((bucket, index) => [
          ...(index
            ? [div().text_color(themeColor(theme().muted)).child(USAGE_LINE_COPY.separator)]
            : []),
          div().child(
            `${remaining ? 100 - bucket.usedPercent : bucket.usedPercent}% ${formatPoolWindowName(bucket)}`,
          ),
        ]),
      ]),
    );
}

function usageEmptyHideButton(): NativeElement {
  return Button.new(`${BOTTOM_STATUS_BAR__HOVER_TOOLTIP_ID_PREFIX}${USAGE_EMPTY_HIDE_ID}`)
    .role("button")
    .accessibility_label(USAGE_LINE_COPY.hide)
    .on_click(() => {
      void readSettingsText(USAGE_EMPTY_SETTINGS_PATH, null)
        .then((base) => {
          return writeUsageEmptyDismissal(base, (text, expected) =>
            writeSettingsText(USAGE_EMPTY_SETTINGS_PATH, text, expected),
          ).then((saved) => {
            if (!saved) return;
            emptyStateDismissed = true;
            setShared(USAGE_EMPTY_DISMISSED_KEY, true);
          });
        })
        .catch(() => {});
    })
    .child(USAGE_LINE_COPY.hide);
}

function usageEmptySupportMarks(muted: ReturnType<typeof themeColor>): NativeElement {
  return h_flex()
    .items_center()
    .gap(6)
    .text_color(muted)
    .child(div().child(USAGE_LINE_COPY.supports))
    .children(
      (
        [
          ["claude", USAGE_LINE_COPY.claude],
          ["openai", USAGE_LINE_COPY.openai],
          ["opencode", USAGE_LINE_COPY.opencode],
        ] as const
      ).flatMap(([provider, label]) => [
        providerLogoIcon({ muted }, provider, 13),
        div().child(label),
      ]),
    );
}

function usageEmptyContent(t: ReturnType<typeof theme>): NativeElement {
  return v_flex()
    .w(260)
    .p(10)
    .text_size(12)
    .child(
      h_flex()
        .mb(8)
        .justify_between()
        .child(div().font_semibold().child(USAGE_LINE_COPY.title))
        .child(usageEmptyHideButton()),
    )
    .child(
      div()
        .mb(8)
        .text_color(themeColor(t.muted))
        .line_height("17.4px")
        .child(USAGE_LINE_COPY.description),
    )
    .child(usageEmptySupportMarks(themeColor(t.muted)).mb(2))
    .child(
      Button.new(`${BOTTOM_STATUS_BAR__HOVER_TOOLTIP_ID_PREFIX}${USAGE_EMPTY_CONNECT_ID}`)
        .h(28)
        .w_full()
        .role("button")
        .accessibility_label(USAGE_LINE_COPY.connect)
        .on_click(() => openAgentSettings())
        .child(USAGE_LINE_COPY.connect),
    );
}

function usageEmptyTrigger(t: ReturnType<typeof theme>): NativeElement {
  return Button.new(BOTTOM_STATUS_BAR__USAGE_CLUSTER_ID)
    .h(20)
    .px(6)
    .gap(6)
    .rounded(4)
    .text_size(12)
    .role("button")
    .accessibility_label(USAGE_LINE_COPY.configure)
    .cursor_pointer()
    .text_color(themeColor(t.muted))
    .hover(footerControlHover)
    .on_click(() => openAgentSettings())
    .child(svg(PRODUCT_ASSET__BOTTOM_BAR_CHART_COLUMN_SVG).size(14).flex_none())
    .child(USAGE_LINE_COPY.configure);
}

export function usageEmptyStateCard(): NativeElement {
  if (emptyStateDismissed || shared(USAGE_EMPTY_DISMISSED_KEY) === true) return div();
  const t = theme();
  return HoverCard.new(`${BOTTOM_STATUS_BAR__HOVER_TOOLTIP_ID_PREFIX}${USAGE_EMPTY_CARD_ID}`)
    .anchor("bottom_left")
    .open_delay(150)
    .close_delay(80)
    .trigger(usageEmptyTrigger(t))
    .content(usageEmptyContent(t).mb(8));
}
