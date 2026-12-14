import { usageEmptyDismissedState } from "@/app/stores/usage/bottom-status-bar-state";
import { appHome } from "herdr";
import { readSettingsText, writeSettingsText } from "@/app/stores/agent/settings";
import { BOTTOM_STATUS_BAR__HOVER_TOOLTIP_ID_PREFIX } from "@/settings/definitions/ui-ids/bottom-status-bar-ids";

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
export const USAGE_EMPTY_HIDE_ID = "usage-empty-hide";
export const USAGE_EMPTY_CONNECT_ID = "usage-empty-connect";
export const USAGE_EMPTY_CARD_ID = "usage-empty-card";
const USAGE_EMPTY_SETTINGS_PATH = `${appHome()}/bottom-status-bar.json`;
let emptyStateDismissed = false;

void readSettingsText(USAGE_EMPTY_SETTINGS_PATH, null).then((text) => {
  emptyStateDismissed = usageEmptyDismissedFrom(text);
  if (emptyStateDismissed) usageEmptyDismissedState.set(true);
});

export function usageEmptyHideId(): string {
  return `${BOTTOM_STATUS_BAR__HOVER_TOOLTIP_ID_PREFIX}${USAGE_EMPTY_HIDE_ID}`;
}

export function isUsageEmptyStateDismissed(): boolean {
  return emptyStateDismissed || usageEmptyDismissedState.get() === true;
}

export function dismissUsageEmptyState(): void {
  void readSettingsText(USAGE_EMPTY_SETTINGS_PATH, null)
    .then((base) => {
      return writeUsageEmptyDismissal(base, (text, expected) =>
        writeSettingsText(USAGE_EMPTY_SETTINGS_PATH, text, expected),
      ).then((saved) => {
        if (!saved) return;
        emptyStateDismissed = true;
        usageEmptyDismissedState.set(true);
      });
    })
    .catch(() => {});
}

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
