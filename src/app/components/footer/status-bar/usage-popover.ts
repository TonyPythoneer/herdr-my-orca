import { closeOverlay, settings } from "herdr";
import UsagePopoverView from "@/app/components/footer/status-bar/UsagePopoverView.herdr";
import {
  rosterWidth,
  viewportSize,
  type WindowSize,
} from "@/app/components/footer/status-bar/usage-roster-geometry";
import { openOverlay } from "@/app/apis/native/herdr/core-routing";
import {
  usageDensityState,
  usageDetailOverlayState,
  usageDisplayState,
  usageSnapshotState,
  usageVisibilityState,
} from "@/app/stores/usage/bottom-status-bar-state";
import {
  BOTTOM_STATUS_BAR__HEIGHT_PX,
  USAGE_POPOVER__MARGIN_PX,
} from "@/settings/ui-settings/bottom-status-bar-layout";
import { MOD__BOTTOM_STATUS_BAR_ID } from "@/settings/definitions/mod-ids";
import { PROVIDER_USAGE_DETAIL__WIDTH_PX } from "@/settings/ui-settings/provider-usage-detail-layout";
import * as RosterUI from "@/settings/ui-settings/usage-roster-layout";
import {
  USAGE__PROVIDER_AGENT_KEYS,
  USAGE__AGENT_SWITCH_POLL_INTERVAL_MS,
} from "@/settings/system-settings/usage-policy";
import { isAgentEnabled } from "@/app/stores/agent/switches";
import { openAgentSettings } from "@/app/components/footer/status-bar/open-agent-settings";
import { ResetCountdownClock } from "@/app/components/footer/status-bar/reset-countdown-clock";
import { formatResetDuration } from "@/app/models/usage";
import { usageProviderLabel } from "@/app/services/usage/usage-sources";
import type { UsageBucket, UsageReading, UsageRowState } from "@/app/stores/usage/usage";
import type { Cx } from "@/app/apis/native/herdr/follow-terminal";
import type { Context } from "gpui-kit";
import { USAGE_LINE_COPY } from "@/app/components/footer/status-bar/usage-line-states";
import { USAGE_ROSTER_COPY as copy } from "@/app/components/footer/status-bar/usage-roster-copy";

const SIGNED_OUT =
  /not signed in|not logged in|logged out|authentication required|sign in required|log in required|please sign in|please log in|please reauthenticate/i;
const ROW_STATE_LABEL: Partial<Record<UsageRowState, string>> = {
  loading: copy.loading,
  unavailable: copy.unavailable,
  empty: copy.notChecked,
};

export type RosterBounds = WindowSize & { x: number; y: number };
export type DetailPosition = { x: number; bottom: number; width: number; maxHeight: number };
export type DetailOverlay = { id: string; provider: string };
export type RefreshAction = { active: boolean; request(cx: Cx): void };
export type UsageRowModel = {
  reading: UsageReading;
  name: string;
  remaining: boolean;
  compact: boolean;
  headline?: UsageBucket;
  topScoped?: UsageBucket;
  urgentScoped?: UsageBucket;
  state: { label: string; signIn: boolean } | null;
  plan: string;
  reset: { text: string; at: string | number | null | undefined };
  narrow: boolean;
};
export type UsageRoute = "usage-roster" | "provider-detail" | "codex-reset-confirm";

function detailRightEdge(
  bounds: RosterBounds | null,
  trigger: RosterBounds | undefined,
  margin: number,
  defaultWidth: number,
): number {
  if (bounds) return bounds.x + bounds.width;
  if (trigger) return trigger.x + trigger.width + RosterUI.USAGE_ROSTER__INSET_X_PX;
  return margin + defaultWidth;
}

function detailAvailableWidth({
  fitsRight,
  fitsLeft,
  rightSpace,
  leftSpace,
  viewportWidth,
  margin,
}: {
  fitsRight: boolean;
  fitsLeft: boolean;
  rightSpace: number;
  leftSpace: number;
  viewportWidth: number;
  margin: number;
}): number {
  if (fitsRight) return rightSpace;
  if (fitsLeft) return leftSpace;
  return viewportWidth - 2 * margin;
}

function detailBottom({
  above,
  bounds,
  trigger,
  bottom,
  margin,
  rosterBottom,
}: {
  above: boolean;
  bounds: RosterBounds | null;
  trigger: RosterBounds | undefined;
  bottom: number;
  margin: number;
  rosterBottom: number;
}): number {
  if (!above) return rosterBottom;
  return Math.max(margin + 1, bounds?.y ?? trigger?.y ?? bottom);
}

function detailX({
  fitsRight,
  fitsLeft,
  right,
  left,
  width,
  margin,
  viewportWidth,
}: {
  fitsRight: boolean;
  fitsLeft: boolean;
  right: number;
  left: number;
  width: number;
  margin: number;
  viewportWidth: number;
}): number {
  if (fitsRight) return right;
  if (fitsLeft) return left - width;
  return Math.max(margin, Math.min(left, viewportWidth - margin - width));
}

export class UsagePopover {
  active = true;
  rosterBounds: RosterBounds | null = null;
  private detailOverlayId: string | null = null;
  private measurementWidth: number | null = null;
  private readonly detailSizes = new Map<string, WindowSize>();
  pendingDetail: { provider: string; position: DetailPosition } | null = null;

  private readonly countdown = new ResetCountdownClock();

  constructor(
    readonly overlay: string,
    readonly route: UsageRoute = "usage-roster",
    readonly dismiss: (cx: Cx) => void = () => closeOverlay(overlay),
  ) {}

  get readings(): UsageReading[] {
    const value = usageSnapshotState.get();
    return Array.isArray(value) ? (value as UsageReading[]) : [];
  }

  render(refresh?: RefreshAction) {
    return UsagePopoverView({ popover: this, refresh });
  }

  close(): void {
    this.active = false;
    this.countdown.stop();
    if (this.route === "provider-detail" && this.detailOverlay()?.id === this.overlay) {
      usageDetailOverlayState.set(null);
    }
    this.closeDetail();
  }

  loadCredits(cx: Cx): void {
    this.countdown.start(
      cx,
      () => this.visibleReadings().flatMap((r) => r.buckets.map((b) => b.resetTime)),
      () => cx.notify(),
    );
    let previous = this.readings;
    cx.spawn(async (jobCx) => {
      while (this.active) {
        await jobCx.sleep(USAGE__AGENT_SWITCH_POLL_INTERVAL_MS);
        if (!this.active) return;
        const current = this.readings;
        if (current !== previous) {
          previous = current;
          jobCx.notify();
        }
      }
    });
  }

  primary(bucket: UsageBucket): boolean {
    const scoped = `${bucket.group ?? ""} ${bucket.name ?? ""} ${bucket.label ?? ""} ${bucket.window ?? ""}`;
    return (
      !/fable|model|mcp/i.test(scoped) &&
      (bucket.kind === "session" ||
        bucket.kind === "weekly" ||
        bucket.kind === "monthly" ||
        bucket.windowMinutes > 0)
    );
  }

  rowState(reading: UsageReading): { label: string; signIn: boolean } | null {
    if (reading.rowState === "usage" || reading.buckets.length > 0) return null;
    const text = reading.statusLabel || reading.label || reading.text || "";
    const signIn =
      reading.rowState === "sign-in" ||
      reading.recovery === "missing-credentials" ||
      SIGNED_OUT.test(text);
    const label =
      reading.statusLabel ||
      (reading.rowState && ROW_STATE_LABEL[reading.rowState]) ||
      text ||
      copy.usageUnavailable;
    return { label, signIn };
  }

  settingsAgent(provider: string): string | undefined {
    const agents = USAGE__PROVIDER_AGENT_KEYS[provider] ?? ["omp"];
    return (
      agents.find((agent) => isAgentEnabled(agent)) ?? (agents.includes("omp") ? "omp" : agents[0])
    );
  }

  resetCaption(buckets: UsageBucket[]): {
    text: string;
    at: string | number | null | undefined;
  } {
    const now = Date.now();
    const resets = buckets.map((bucket) => Date.parse(bucket.resetTime ?? ""));
    const pending = resets.filter((at) => at > now);
    const at = pending.length ? Math.min(...pending) : resets.find(Number.isFinite);
    if (at === undefined) return { text: "", at: null };
    const duration = formatResetDuration(at);
    return { text: duration === "now" ? copy.resetsNow : `${copy.resetting} ${duration}`, at };
  }

  rowModel(reading: UsageReading, width: number): UsageRowModel {
    const primary = reading.buckets.filter((bucket) => this.primary(bucket));
    const scoped = reading.buckets.filter((bucket) => !this.primary(bucket));
    const headline = [...primary].sort((a, b) => b.usedPercent - a.usedPercent)[0];
    const topScoped = [...scoped].sort((a, b) => b.usedPercent - a.usedPercent)[0];
    const urgentScoped =
      headline &&
      headline.usedPercent < RosterUI.USAGE_ROSTER__URGENT_PERCENT &&
      topScoped &&
      topScoped.usedPercent >= RosterUI.USAGE_ROSTER__URGENT_PERCENT
        ? topScoped
        : undefined;
    const compact = usageDensityState.get() === "compact";
    return {
      reading,
      name:
        reading.provider === "claude"
          ? USAGE_LINE_COPY.claude
          : usageProviderLabel(reading.provider),
      remaining: usageDisplayState.get() === "left",
      compact,
      headline,
      topScoped,
      urgentScoped,
      state: this.rowState(reading),
      plan: reading.planLabel ? " · " + reading.planLabel : "",
      reset: this.resetCaption(compact && headline ? [headline] : reading.buckets),
      narrow: width < RosterUI.USAGE_ROSTER__COMPACT_RESET_MIN_WIDTH_PX,
    };
  }

  activateRow(model: UsageRowModel, cx: Cx): void {
    if (model.state?.signIn) {
      this.dismiss(cx);
      openAgentSettings(this.settingsAgent(model.reading.provider));
      return;
    }
    this.showProvider(model.reading.provider, cx);
  }

  leaveProviderTrigger(provider: string, hovered: boolean): void {
    if (!hovered && this.pendingDetail?.provider === provider) this.pendingDetail = null;
  }

  detailOverlay(): DetailOverlay | null {
    return usageDetailOverlayState.get();
  }

  closeDetail(): boolean {
    const pending = this.pendingDetail !== null;
    this.pendingDetail = null;
    const id = this.detailOverlayId;
    this.detailOverlayId = null;
    if (!id || this.detailOverlay()?.id !== id) return pending;
    usageDetailOverlayState.set(null);
    closeOverlay(id);
    return true;
  }

  detailPosition(trigger?: RosterBounds): DetailPosition {
    const viewport = viewportSize();
    const margin = USAGE_POPOVER__MARGIN_PX;
    const bottom = viewport.height - BOTTOM_STATUS_BAR__HEIGHT_PX - margin;
    const defaultWidth = rosterWidth(viewport.width);
    const bounds = this.rosterBounds;
    const right = detailRightEdge(bounds, trigger, margin, defaultWidth);
    const left = bounds?.x ?? right - defaultWidth;
    const rightSpace = viewport.width - margin - right;
    const leftSpace = left - margin;
    const fitsRight = rightSpace >= RosterUI.USAGE_ROSTER__MIN_SIDE_PANEL_WIDTH_PX;
    const fitsLeft = leftSpace >= RosterUI.USAGE_ROSTER__MIN_SIDE_PANEL_WIDTH_PX;
    const above = !fitsRight && !fitsLeft;
    const availableWidth = detailAvailableWidth({
      fitsRight,
      fitsLeft,
      rightSpace,
      leftSpace,
      viewportWidth: viewport.width,
      margin,
    });
    const width = Math.max(1, Math.min(PROVIDER_USAGE_DETAIL__WIDTH_PX, availableWidth));
    const rosterBottom = bounds ? bounds.y + bounds.height : bottom;
    const maxBottom = detailBottom({ above, bounds, trigger, bottom, margin, rosterBottom });
    const maxHeight = Math.max(
      1,
      Math.min(RosterUI.USAGE_ROSTER__SUBMENU_HEIGHT_PX, maxBottom - margin),
    );
    const x = detailX({
      fitsRight,
      fitsLeft,
      right,
      left,
      width,
      margin,
      viewportWidth: viewport.width,
    });
    return { x, bottom: maxBottom, width, maxHeight };
  }

  currentMeasurementWidth(): number {
    return this.measurementWidth ?? this.detailPosition().width;
  }

  showProvider(provider: string, cx: Cx, trigger?: RosterBounds): void {
    if (!this.active || (this.detailOverlayId && this.detailOverlay()?.provider === provider))
      return;
    const position = this.detailPosition(trigger);
    const measured = this.detailSizes.get(provider);
    if (measured?.width === position.width) {
      this.openDetail(provider, position, measured.height);
      return;
    }
    this.pendingDetail = { provider, position };
    const currentWidth = this.currentMeasurementWidth();
    if (position.width === currentWidth) return;
    this.measurementWidth = position.width;
    cx.notify();
  }

  openDetail(provider: string, position: DetailPosition, measured: number): void {
    this.closeDetail();
    const { x, bottom, width, maxHeight } = position;
    const height = Math.min(maxHeight, measured);
    const id = openOverlay({
      mod: MOD__BOTTOM_STATUS_BAR_ID,
      kind: "popup",
      frame: "none",
      width,
      height,
      at: { x, y: bottom - height },
      props: { route: "provider-detail", provider, height },
    });
    this.detailOverlayId = id;
    usageDetailOverlayState.set({ id, provider });
  }

  recordDetailSize(provider: string, width: number, height: number): void {
    if (!this.active || height <= 0) return;
    const measured = Math.ceil(height / (Number(settings()?.zoom) || 1));
    this.detailSizes.set(provider, { width, height: measured });
    const pending = this.pendingDetail;
    if (pending?.provider === provider && pending.position.width === width) {
      this.openDetail(provider, pending.position, measured);
    }
  }

  visibleReadings(): UsageReading[] {
    const visibility = usageVisibilityState.get();
    return this.readings.filter((reading) => visibility[reading.provider] !== false);
  }

  orderedReadings(): UsageReading[] {
    return this.visibleReadings().sort((left, right) => {
      const usage = (reading: UsageReading): number =>
        Math.max(
          -1,
          ...reading.buckets
            .filter((bucket) => this.primary(bucket))
            .map((bucket) => bucket.usedPercent),
        );
      return usage(right) - usage(left);
    });
  }

  handleRosterKey(key: string, cx: Context): void {
    if (key !== "arrowleft" && key !== "escape") return;
    if (this.closeDetail()) cx.stop_propagation();
    else if (key === "escape") this.dismiss(cx);
  }
}
