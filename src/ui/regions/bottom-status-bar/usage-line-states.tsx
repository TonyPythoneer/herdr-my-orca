import { div, type NativeElement } from "gpui-kit";
import { HoverCard } from "gpui-base";
import { appHome, setShared, shared, theme } from "herdr";
import { MOD__BOTTOM_STATUS_BAR_ID } from "@/config/definitions/mod-ids";
import {
  BOTTOM_STATUS_BAR__HOVER_TOOLTIP_ID_PREFIX,
  BOTTOM_STATUS_BAR__USAGE_CLUSTER_ID,
} from "@/config/definitions/ui-ids/bottom-status-bar-ids";
import {
  PRODUCT_ASSET__BOTTOM_BAR_CHART_COLUMN_SVG,
  PRODUCT_ASSET__TRIANGLE_ALERT_SVG,
} from "@/config/definitions/product-assets";
import * as UI from "@/config/ui-settings/bottom-status-bar-layout";
import { openAgentSettings } from "@/ui/regions/bottom-status-bar/open-agent-settings";
import { usageProviderLabel } from "@/services/usage/usage-sources";
import { formatPoolWindowName, shortenGroup, type UsageReading } from "@/stores/usage/usage";
import { readSettingsText, writeSettingsText } from "@/stores/agent/settings";
import { themeColor } from "@/ui/runtime/theme-color";
import { footerControlHover } from "@/ui/regions/bottom-status-bar/footer-segment-fit";
import { providerLogoIcon } from "@/ui/regions/bottom-status-bar/usage-meter";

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

export function usageErrorAlert(
  reading: UsageReading,
  { iconSizePx = UI.USAGE_ERROR_ALERT__ICON_SIZE_PX }: { iconSizePx?: number } = {},
): NativeElement {
  return (
    <svg
      path={PRODUCT_ASSET__TRIANGLE_ALERT_SVG}
      size={iconSizePx}
      flex_none
      text_color={themeColor(theme().muted)}
      role="image"
      accessibility_label={`${usageProviderLabel(reading.provider)}: ${reading.label}`}
    />
  );
}

type OverflowChipSizes = { heightPx?: number; widthPx?: number };

export function usageOverflowChip(
  hidden: UsageReading[],
  {
    heightPx = UI.USAGE_OVERFLOW__HEIGHT_PX,
    widthPx = UI.USAGE_OVERFLOW__WIDTH_PX,
  }: OverflowChipSizes = {},
): NativeElement {
  return (
    <h_flex
      h={heightPx}
      w={widthPx}
      items_center
      justify_center
      px={UI.USAGE_OVERFLOW__PADDING_X_PX}
      rounded_full
      border_1
      text_size={UI.USAGE_OVERFLOW__TEXT_SIZE_PX}
      font_medium
      text_color={themeColor(theme().foreground)}
      accessibility_label={hidden.map((reading) => usageProviderLabel(reading.provider)).join(", ")}
    >
      {`+${hidden.length}`}
    </h_flex>
  );
}

type GroupedPoolSizes = {
  dividerWidthPx?: number;
  dividerHeightPx?: number;
  groupLabelMaxWidthPx?: number;
};

export function usageGroupedPools(
  reading: UsageReading,
  remaining: boolean,
  tightestOnly = false,
  { dividerWidthPx = 1, dividerHeightPx = 12, groupLabelMaxWidthPx = 120 }: GroupedPoolSizes = {},
): NativeElement {
  const groups = new Map<string, typeof reading.buckets>();
  const selectedBuckets = tightestOnly
    ? [...reading.buckets].sort((a, b) => a.windowMinutes - b.windowMinutes).slice(0, 1)
    : reading.buckets;
  for (const bucket of selectedBuckets) {
    const group = bucket.group ?? "";
    groups.set(group, [...(groups.get(group) ?? []), bucket]);
  }
  return (
    <h_flex items_center gap={UI.USAGE_DETAIL_PART__GAP_PX}>
      {[...groups].flatMap(([group, groupBuckets], groupIndex) => [
        ...(groupIndex
          ? [<div w={dividerWidthPx} h={dividerHeightPx} bg={themeColor(theme().border)} />]
          : []),
        <div max_w={groupLabelMaxWidthPx} truncate text_color={themeColor(theme().muted)}>
          {shortenGroup(group)}
        </div>,
        ...groupBuckets.flatMap((bucket, index) => [
          ...(index
            ? [<div text_color={themeColor(theme().muted)}>{USAGE_LINE_COPY.separator}</div>]
            : []),
          `${remaining ? 100 - bucket.usedPercent : bucket.usedPercent}% ${formatPoolWindowName(bucket)}`,
        ]),
      ])}
    </h_flex>
  );
}

function usageEmptyHideButton(): NativeElement {
  return (
    <Button
      id={`${BOTTOM_STATUS_BAR__HOVER_TOOLTIP_ID_PREFIX}${USAGE_EMPTY_HIDE_ID}`}
      role="button"
      accessibility_label={USAGE_LINE_COPY.hide}
      on_click={() => {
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
      }}
    >
      {USAGE_LINE_COPY.hide}
    </Button>
  );
}

function usageEmptySupportMarks(muted: ReturnType<typeof themeColor>): NativeElement {
  return (
    <h_flex items_center gap={6} text_color={muted}>
      {USAGE_LINE_COPY.supports}
      {(
        [
          ["claude", USAGE_LINE_COPY.claude],
          ["openai", USAGE_LINE_COPY.openai],
          ["opencode", USAGE_LINE_COPY.opencode],
        ] as const
      ).flatMap(([provider, label]) => [providerLogoIcon({ muted }, provider, 13), label])}
    </h_flex>
  );
}

type EmptyContentSizes = { widthPx?: number; connectButtonHeightPx?: number };

function usageEmptyContent(
  t: ReturnType<typeof theme>,
  { widthPx = 260, connectButtonHeightPx = 28 }: EmptyContentSizes = {},
): NativeElement {
  return (
    <v_flex w={widthPx} p={10} text_size={12}>
      <h_flex mb={8} justify_between>
        <div font_semibold>{USAGE_LINE_COPY.title}</div>
        {usageEmptyHideButton()}
      </h_flex>
      <div mb={8} text_color={themeColor(t.muted)} line_height="17.4px">
        {USAGE_LINE_COPY.description}
      </div>
      {usageEmptySupportMarks(themeColor(t.muted)).mb(2)}
      <Button
        id={`${BOTTOM_STATUS_BAR__HOVER_TOOLTIP_ID_PREFIX}${USAGE_EMPTY_CONNECT_ID}`}
        h={connectButtonHeightPx}
        w_full
        role="button"
        accessibility_label={USAGE_LINE_COPY.connect}
        on_click={() => openAgentSettings()}
      >
        {USAGE_LINE_COPY.connect}
      </Button>
    </v_flex>
  );
}

type EmptyTriggerSizes = { buttonHeightPx?: number; iconSizePx?: number };

function usageEmptyTrigger(
  t: ReturnType<typeof theme>,
  { buttonHeightPx = 20, iconSizePx = 14 }: EmptyTriggerSizes = {},
): NativeElement {
  return (
    <Button
      id={BOTTOM_STATUS_BAR__USAGE_CLUSTER_ID}
      h={buttonHeightPx}
      px={6}
      gap={6}
      rounded={4}
      text_size={12}
      role="button"
      accessibility_label={USAGE_LINE_COPY.configure}
      cursor_pointer
      text_color={themeColor(t.muted)}
      hover={footerControlHover}
      on_click={() => openAgentSettings()}
    >
      <svg path={PRODUCT_ASSET__BOTTOM_BAR_CHART_COLUMN_SVG} size={iconSizePx} flex_none />
      {USAGE_LINE_COPY.configure}
    </Button>
  );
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
