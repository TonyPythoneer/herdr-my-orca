import { div, svg, type Color, type Context, type NativeElement } from "gpui-kit";
import { h_flex, v_flex, Popover } from "gpui-base";
import { props, setShared, shared, theme } from "herdr";
import {
  PRODUCT_ASSET__BOTTOM_BAR_CHEVRON_DOWN_SVG,
  PRODUCT_ASSET__REFRESH_CW_SVG,
} from "../../../config/definitions/product-assets.js";
import {
  USAGE_STATS__DEFAULT_RANGE,
  USAGE_STATS__OVERLAY_KEY,
  USAGE_STATS__RANGE_LABELS,
  USAGE_STATS__RANGES,
  type UsageStatsRange,
} from "../../../config/definitions/usage-stats-storage.js";
import {
  USAGE_STATS__BREAKDOWN_DAY_TAB_ID,
  USAGE_STATS__BREAKDOWN_MODEL_TAB_ID,
  USAGE_STATS__DIALOG_ID,
  USAGE_STATS__PROVIDER_MENU_ID,
  USAGE_STATS__PROVIDER_OPTION_ID_PREFIX,
  USAGE_STATS__PROVIDER_TRIGGER_ID,
  USAGE_STATS__RANGE_MENU_ID,
  USAGE_STATS__RANGE_OPTION_ID_PREFIX,
  USAGE_STATS__RANGE_TRIGGER_ID,
  USAGE_STATS__REFRESH_BUTTON_ID,
  USAGE_STATS__SCROLL_ID,
} from "../../../config/definitions/ui-ids/usage-stats-ids.js";
import {
  USAGE_STATS__DOT_PX,
  USAGE_STATS__HEADER_HEIGHT_PX,
  USAGE_STATS__HERO_PX,
  USAGE_STATS__ICON_PX,
  USAGE_STATS__MENU_WIDTH_PX,
  USAGE_STATS__PADDING_X_PX,
  USAGE_STATS__PROVIDER_COLORS,
  USAGE_STATS__RADIUS_PX,
  USAGE_STATS__ROW_HEIGHT_PX,
  USAGE_STATS__SECTION_GAP_PX,
  USAGE_STATS__SHARE_BAR_HEIGHT_PX,
  USAGE_STATS__SHARE_BAR_MAX_WIDTH_PX,
  USAGE_STATS__SUMMARY_WIDTH_PX,
  USAGE_STATS__TEXT_PX,
  USAGE_STATS__TITLE_PX,
  USAGE_STATS__TYPE_ALPHAS,
  USAGE_STATS__TYPE_BAR_GAP_PX,
  USAGE_STATS__TYPE_BAR_HEIGHT_PX,
  USAGE_STATS__TYPE_BAR_MIN_SEGMENT_PX,
  USAGE_STATS__TYPE_BAR_RADIUS_PX,
  USAGE_STATS__TYPE_LEGEND_GAP_PX,
  USAGE_STATS__TYPE_LEGEND_SWATCH_PX,
  USAGE_STATS__VALUE_PX,
} from "../../../config/ui-settings/usage-stats-layout.js";
import {
  emptyUsageCache,
  formatCompactTokens,
  formatShare,
  summarizeUsage,
  type UsageSummary,
} from "../../../services/usage/usage-stats.js";
import { readUsageCache, type StoredUsage } from "../../../services/usage/usage-stats-scan.js";
import {
  enabledUsageAgents,
  refreshUsage,
  type UsageAgent,
} from "../../../composables/bottom-navigation/usage-stats-refresh.js";
import { sharedEnabledAgents } from "../../../composables/bottom-status-bar/agent-switches.js";
import { fadeColor, themeColor } from "../../extensions/theme-color.js";
import { IconButton } from "../../extensions/icon-button.js";
import { logoIcon } from "../logo-icon.js";
import { usageChart, type ChartTheme } from "./usage-stats-chart.js";

const ALL_PROVIDERS = "all";
type Breakdown = "model" | "day";
type Menu = "range" | "provider";
type DropdownIds = readonly [string, string];
type StatsTheme = ChartTheme & {
  background: Color;
  surface: Color;
  raised: Color;
  hover: Color;
  selected: Color;
};

function usageStatsOptionId(menu: Menu, value: string): string {
  if (menu === "range") return `${USAGE_STATS__RANGE_OPTION_ID_PREFIX}${value}`;
  return `${USAGE_STATS__PROVIDER_OPTION_ID_PREFIX}${value}`;
}

const overlayId = (): string => String((props() as { overlay?: string } | null)?.overlay ?? "");

export class UsageStatsDialog {
  private stored: StoredUsage = { cache: emptyUsageCache(), text: null };
  private agents: UsageAgent[] = [];
  private loaded = false;
  private scanning = false;
  private closed = false;
  private range: UsageStatsRange = USAGE_STATS__DEFAULT_RANGE;
  private provider = ALL_PROVIDERS;
  private breakdown: Breakdown = "model";
  private menu: Menu | null = null;
  private hoverIndex: number | null = null;
  private memo: { key: string; summary: UsageSummary } | null = null;

  init(cx: Context): void {
    setShared(USAGE_STATS__OVERLAY_KEY, overlayId());
    cx.spawn(async (jobCx: Context) => this.load(jobCx));
  }

  close(): void {
    this.closed = true;
    if (shared(USAGE_STATS__OVERLAY_KEY) === overlayId()) setShared(USAGE_STATS__OVERLAY_KEY, null);
  }

  private async load(cx: Context): Promise<void> {
    const [stored, agents] = await Promise.all([
      readUsageCache(),
      enabledUsageAgents().catch(() => [] as UsageAgent[]),
    ]);
    this.stored = stored;
    this.agents = agents;
    this.loaded = true;
    this.memo = null;
    if (!this.closed) cx.notify();
    await this.refresh(cx);
  }

  private async refresh(cx: Context): Promise<void> {
    if (this.scanning || !this.loaded) return;
    this.scanning = true;
    if (!this.closed) cx.notify();
    try {
      this.stored = await refreshUsage(this.stored).catch(() => this.stored);
      this.memo = null;
    } finally {
      this.scanning = false;
      if (!this.closed) cx.notify();
    }
  }

  private enabled(): UsageAgent[] {
    const live = sharedEnabledAgents();
    return live ? this.agents.filter((agent) => live.has(agent.key)) : this.agents;
  }

  private shownAgents(): UsageAgent[] {
    const enabled = this.enabled();
    const picked = enabled.filter((agent) => agent.key === this.provider);
    return picked.length ? picked : enabled;
  }

  private summary(): UsageSummary {
    const agents = this.shownAgents().map((agent) => agent.key);
    const now = Date.now();
    const key = `${this.range}|${agents.join(",")}|${Math.floor(now / 3_600_000)}`;
    if (this.memo?.key !== key)
      this.memo = { key, summary: summarizeUsage(this.stored.cache, agents, this.range, now) };
    return this.memo.summary;
  }

  render(): NativeElement {
    const t = readTheme();
    const summary = this.summary();
    return v_flex()
      .id(USAGE_STATS__DIALOG_ID)
      .size_full()
      .bg(t.background)
      .text_color(t.foreground)
      .text_size(USAGE_STATS__TEXT_PX)
      .child(this.header(t))
      .child(
        v_flex()
          .id(USAGE_STATS__SCROLL_ID)
          .flex_1()
          .min_h(0)
          .overflow_y_scroll()
          .px(USAGE_STATS__PADDING_X_PX * 2)
          .pt(8)
          .pb(USAGE_STATS__SECTION_GAP_PX)
          .gap(USAGE_STATS__SECTION_GAP_PX)
          .child(div().text_color(t.muted).child(this.subtitle()))
          .when(this.enabled().length > 0, (el) =>
            el
              .child(this.overview(summary, t))
              .child(totalsSection(summary, t))
              .child(typesSection(summary, t))
              .child(this.breakdownSection(summary, t)),
          ),
      );
  }

  private subtitle(): string {
    if (!this.loaded) return "Reading saved usage…";
    if (!this.enabled().length)
      return "No enabled agent keeps token logs on this device. Enable Claude Code, Codex, OpenCode, Pi or OMP in Agents.";
    const names = this.shownAgents().map((agent) => agent.name);
    const list =
      names.length > 1
        ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`
        : names[0];
    return `Tokens include ${list} sessions on this device.${this.scanning ? " Checking for new usage…" : ""}`;
  }

  private header(t: StatsTheme): NativeElement {
    const providerLabel =
      this.enabled().find((agent) => agent.key === this.provider)?.name ?? "All providers";
    return h_flex()
      .h(USAGE_STATS__HEADER_HEIGHT_PX)
      .flex_none()
      .px(USAGE_STATS__PADDING_X_PX)
      .items_center()
      .gap(12)
      .text_size(USAGE_STATS__TITLE_PX)
      .child(div().text_color(t.muted).child("Usage"))
      .child(div().text_color(t.dim).child("/"))
      .child(
        this.dropdown(
          "provider",
          [USAGE_STATS__PROVIDER_MENU_ID, USAGE_STATS__PROVIDER_TRIGGER_ID],
          providerLabel,
          [
            [ALL_PROVIDERS, "All providers"],
            ...this.enabled().map((a): [string, string] => [a.key, a.name]),
          ],
          t,
        ),
      )
      .child(div().flex_1())
      .child(
        this.dropdown(
          "range",
          [USAGE_STATS__RANGE_MENU_ID, USAGE_STATS__RANGE_TRIGGER_ID],
          USAGE_STATS__RANGE_LABELS[this.range],
          USAGE_STATS__RANGES.map((range): [string, string] => [
            range,
            USAGE_STATS__RANGE_LABELS[range],
          ]),
          t,
        ),
      )
      .child(this.refreshButton(t));
  }

  private refreshButton(t: StatsTheme): NativeElement {
    return IconButton(
      USAGE_STATS__REFRESH_BUTTON_ID,
      "Check for new usage",
      svg(PRODUCT_ASSET__REFRESH_CW_SVG).size(USAGE_STATS__ICON_PX),
      {
        t,
        size: 28,
        tooltip: "Check for new usage",
        disabled: this.scanning,
        onActivate: (_event, cx) => {
          cx.spawn(async (jobCx: Context) => this.refresh(jobCx));
        },
      },
    );
  }

  private choose(menu: Menu, value: string, cx: Context): void {
    if (menu === "range") {
      const range = USAGE_STATS__RANGES.find((candidate) => candidate === value);
      if (range) this.range = range;
    } else {
      this.provider = value;
    }
    this.menu = null;
    this.hoverIndex = null;
    cx.notify();
  }

  private dropdown(
    menu: Menu,
    [popoverId, triggerId]: DropdownIds,
    label: string,
    options: readonly (readonly [string, string])[],
    t: StatsTheme,
  ): NativeElement {
    const current = menu === "range" ? this.range : this.provider;
    const open = this.menu === menu;
    const trigger = h_flex()
      .id(triggerId)
      .accessibility_label(label)
      .h(32)
      .px(10)
      .gap(6)
      .items_center()
      .rounded(USAGE_STATS__RADIUS_PX)
      .cursor_pointer()
      .when(open, (el) => el.bg(t.raised))
      .hover((s) => s.bg(t.hover))
      .child(label)
      .child(svg(PRODUCT_ASSET__BOTTOM_BAR_CHEVRON_DOWN_SVG).size(12).text_color(t.muted));
    return Popover.new(popoverId)
      .open(open)
      .anchor(menu === "range" ? "top_right" : "top_left")
      .on_open_change((next: boolean, cx: Context) => {
        this.menu = next ? menu : null;
        cx.notify();
      })
      .trigger(trigger)
      .content(
        v_flex()
          .w(USAGE_STATS__MENU_WIDTH_PX)
          .p(4)
          .gap(1)
          .rounded(USAGE_STATS__RADIUS_PX + 4)
          .border_1()
          .border_color(t.border)
          .bg(t.popover)
          .text_size(USAGE_STATS__TEXT_PX + 1)
          .children(
            options.map(([value, text]) =>
              div()
                .id(usageStatsOptionId(menu, value))
                .accessibility_label(text)
                .px(10)
                .py(6)
                .rounded(USAGE_STATS__RADIUS_PX)
                .cursor_pointer()
                .when(value === current, (el) => el.bg(t.selected))
                .hover((s) => s.bg(t.hover))
                .on_click((_event, cx: Context) => this.choose(menu, value, cx))
                .child(text),
            ),
          ),
      );
  }

  private overview(summary: UsageSummary, t: StatsTheme): NativeElement {
    const agents = new Map(this.enabled().map((agent) => [agent.key, agent]));
    return h_flex()
      .items_start()
      .gap(USAGE_STATS__SECTION_GAP_PX * 2)
      .child(summaryColumn(summary, agents, t))
      .child(
        v_flex()
          .flex_1()
          .min_w(0)
          .gap(16)
          .child(
            sectionTitle(summary.hourly ? "Hourly processed tokens" : "Daily processed tokens"),
          )
          .child(this.chart(summary, agents, t)),
      );
  }

  private chart(
    summary: UsageSummary,
    agents: ReadonlyMap<string, UsageAgent>,
    t: StatsTheme,
  ): NativeElement {
    return usageChart({
      buckets: summary.buckets,
      series: summary.providers.map((provider) => ({
        agent: provider.agent,
        color: providerColor(provider.agent, t),
        values: summary.buckets.map((bucket) => bucket.byAgent[provider.agent] ?? 0),
      })),
      hover: {
        index: this.hoverIndex,
        set: (index, cx) => {
          this.hoverIndex = index;
          cx.notify();
        },
      },
      tooltipRows: (bucket) =>
        summary.providers.map((provider) => ({
          agent: provider.agent,
          label: agents.get(provider.agent)?.name ?? provider.agent,
          icon: agentIcon(agents.get(provider.agent), provider.agent, t),
          value: bucket.byAgent[provider.agent] ?? 0,
        })),
      t,
    });
  }

  private breakdownSection(summary: UsageSummary, t: StatsTheme): NativeElement {
    const tab = (id: string, value: Breakdown, label: string) =>
      div()
        .id(id)
        .accessibility_label(`Breakdown by ${label.toLowerCase()}`)
        .px(14)
        .py(5)
        .rounded(USAGE_STATS__RADIUS_PX)
        .cursor_pointer()
        .text_color(this.breakdown === value ? t.foreground : t.muted)
        .when(this.breakdown === value, (el) => el.bg(t.raised))
        .on_click((_event, cx: Context) => {
          this.breakdown = value;
          cx.notify();
        })
        .child(label);
    const agents = new Map(this.enabled().map((agent) => [agent.key, agent]));
    return v_flex()
      .gap(12)
      .child(
        h_flex()
          .items_center()
          .justify_between()
          .child(div().text_size(USAGE_STATS__TITLE_PX).font_semibold().child("Breakdown"))
          .child(
            h_flex()
              .p(3)
              .gap(2)
              .rounded(USAGE_STATS__RADIUS_PX + 3)
              .bg(t.surface)
              .child(tab(USAGE_STATS__BREAKDOWN_MODEL_TAB_ID, "model", "Model"))
              .child(
                tab(USAGE_STATS__BREAKDOWN_DAY_TAB_ID, "day", summary.hourly ? "Hour" : "Day"),
              ),
          ),
      )
      .child(
        this.breakdown === "model"
          ? modelTable(summary, agents, t)
          : dayTable(summary, agents, summary.hourly ? "Hour" : "Day", t),
      );
  }
}

const readTheme = (): StatsTheme => theme() as StatsTheme;

function providerColor(agent: string, t: StatsTheme): Color {
  const value = USAGE_STATS__PROVIDER_COLORS[agent] ?? "muted";
  return value.startsWith("#") ? (value as Color) : themeColor((t as Record<string, Color>)[value]);
}

function agentIcon(agent: UsageAgent | undefined, key: string, t: StatsTheme): NativeElement {
  return logoIcon(
    { icon: agent?.icon, tint: agent?.tint, name: agent?.name ?? key },
    USAGE_STATS__ICON_PX,
    t,
  );
}

const dot = (color: Color): NativeElement =>
  div().size(USAGE_STATS__DOT_PX).flex_none().rounded_full().bg(color);

function providerRow(
  provider: UsageSummary["providers"][number],
  agent: UsageAgent | undefined,
  t: StatsTheme,
): NativeElement {
  return v_flex()
    .gap(4)
    .child(
      h_flex()
        .items_center()
        .gap(10)
        .child(dot(providerColor(provider.agent, t)))
        .child(agentIcon(agent, provider.agent, t))
        .child(
          div()
            .text_size(USAGE_STATS__TITLE_PX)
            .child(agent?.name ?? provider.agent),
        )
        .child(div().text_color(t.muted).child(`${provider.sessions} sessions`))
        .child(div().flex_1())
        .child(div().text_size(USAGE_STATS__TITLE_PX).child(formatCompactTokens(provider.tokens))),
    )
    .child(
      div()
        .text_color(t.muted)
        .child(`${formatShare(provider.share)} of tokens`),
    );
}

function summaryColumn(
  summary: UsageSummary,
  agents: ReadonlyMap<string, UsageAgent>,
  t: StatsTheme,
): NativeElement {
  return v_flex()
    .w(USAGE_STATS__SUMMARY_WIDTH_PX)
    .flex_none()
    .gap(22)
    .child(
      v_flex()
        .gap(4)
        .child(
          div()
            .text_size(USAGE_STATS__HERO_PX)
            .font_semibold()
            .child(formatCompactTokens(summary.total)),
        )
        .child(div().text_color(t.muted).child(`${summary.sessions} sessions`)),
    )
    .children(
      summary.providers.map((provider) => providerRow(provider, agents.get(provider.agent), t)),
    );
}

function sectionTitle(text: string): NativeElement {
  return div().text_size(USAGE_STATS__TITLE_PX).font_semibold().child(text);
}

function totalsSection(summary: UsageSummary, t: StatsTheme): NativeElement {
  const cell = (label: string, value: number) =>
    v_flex()
      .flex_1()
      .gap(6)
      .child(div().text_color(t.muted).child(label))
      .child(div().text_size(USAGE_STATS__VALUE_PX).child(formatCompactTokens(value)));
  return v_flex()
    .gap(16)
    .child(sectionTitle("Totals"))
    .child(
      h_flex()
        .child(cell("Processed tokens", summary.total))
        .child(cell("Cached input", summary.totals.cacheRead))
        .child(cell("Uncached input", summary.totals.input))
        .child(cell("Output", summary.totals.output)),
    );
}

type TypePart = { label: string; value: number; color: Color };

function typeSegment(part: TypePart, first: boolean, last: boolean): NativeElement {
  const cap = USAGE_STATS__TYPE_BAR_HEIGHT_PX / 2;
  return div()
    .h_full()
    .min_w(USAGE_STATS__TYPE_BAR_MIN_SEGMENT_PX)
    .flex_basis(0)
    .flex_grow(part.value)
    .bg(part.color)
    .rounded_l(first ? cap : USAGE_STATS__TYPE_BAR_RADIUS_PX)
    .rounded_r(last ? cap : USAGE_STATS__TYPE_BAR_RADIUS_PX);
}

function typesSection(summary: UsageSummary, t: StatsTheme): NativeElement {
  const { input, cacheRead, cacheWrite, output } = summary.totals;
  const parts: TypePart[] = (
    [
      ["Input", input],
      ["Cache read", cacheRead],
      ["Cache write", cacheWrite],
      ["Output", output],
    ] as const
  ).map(([label, value], i) => ({
    label,
    value,
    color: fadeColor(themeColor(t.foreground), USAGE_STATS__TYPE_ALPHAS[i] ?? 1),
  }));

  const shown = parts.filter((part) => part.value > 0);
  return v_flex()
    .gap(16)
    .items_start()
    .child(sectionTitle("Tokens by type"))
    .child(
      v_flex()
        .gap(14)
        .child(
          h_flex()
            .w_full()
            .h(USAGE_STATS__TYPE_BAR_HEIGHT_PX)
            .gap(USAGE_STATS__TYPE_BAR_GAP_PX)
            .children(shown.map((part, i) => typeSegment(part, i === 0, i === shown.length - 1))),
        )
        .child(
          h_flex()
            .gap(USAGE_STATS__TYPE_LEGEND_GAP_PX)
            .flex_wrap()
            .children(
              parts.map((part) =>
                h_flex()
                  .gap(8)
                  .items_center()
                  .child(div().size(USAGE_STATS__TYPE_LEGEND_SWATCH_PX).rounded(2).bg(part.color))
                  .child(div().text_color(t.muted).child(part.label))
                  .child(div().child(formatCompactTokens(part.value))),
              ),
            ),
        ),
    );
}

const tableRow = (t: StatsTheme): NativeElement =>
  h_flex().h(USAGE_STATS__ROW_HEIGHT_PX).items_center().border_b_1().border_color(t.border);

function modelTable(
  summary: UsageSummary,
  agents: ReadonlyMap<string, UsageAgent>,
  t: StatsTheme,
): NativeElement {
  const top = summary.models[0]?.share ?? 0;
  const header = tableRow(t)
    .text_color(t.muted)
    .child(div().w(40).child("#"))
    .child(div().flex_1().child("Model"))
    .child(div().w(90).flex().justify_end().child("Share"))
    .child(div().w(90).flex().justify_end().child("Tokens"));
  if (!summary.models.length)
    return v_flex()
      .child(header)
      .child(div().py(16).text_color(t.muted).child("No usage in this period."));
  return v_flex()
    .child(header)
    .children(
      summary.models.map((model, i) =>
        tableRow(t)
          .h(USAGE_STATS__ROW_HEIGHT_PX + 8)
          .child(
            div()
              .w(40)
              .text_color(t.muted)
              .child(String(i + 1)),
          )
          .child(
            v_flex()
              .flex_1()
              .min_w(0)
              .gap(6)
              .child(
                h_flex()
                  .gap(10)
                  .items_center()
                  .child(agentIcon(agents.get(model.agent), model.agent, t))
                  .child(div().truncate().child(model.model)),
              )
              .child(
                div()
                  .h(USAGE_STATS__SHARE_BAR_HEIGHT_PX)
                  .w(
                    Math.max(
                      4,
                      top > 0 ? (model.share / top) * USAGE_STATS__SHARE_BAR_MAX_WIDTH_PX : 0,
                    ),
                  )
                  .rounded_full()
                  .bg(providerColor(model.agent, t)),
              ),
          )
          .child(div().w(90).flex().justify_end().child(formatShare(model.share)))
          .child(div().w(90).flex().justify_end().child(formatCompactTokens(model.tokens))),
      ),
    );
}

function dayTable(
  summary: UsageSummary,
  agents: ReadonlyMap<string, UsageAgent>,
  unit: string,
  t: StatsTheme,
): NativeElement {
  const column = (child: string): NativeElement => div().w(120).flex().justify_end().child(child);
  return v_flex()
    .child(
      tableRow(t)
        .text_color(t.muted)
        .child(div().flex_1().child(unit))
        .children(summary.providers.map((p) => column(agents.get(p.agent)?.name ?? p.agent)))
        .child(column("Total tokens")),
    )
    .children(
      [...summary.buckets].reverse().map((bucket) =>
        tableRow(t)
          .child(div().flex_1().child(bucket.label))
          .children(
            summary.providers.map((p) => column(formatCompactTokens(bucket.byAgent[p.agent] ?? 0))),
          )
          .child(column(formatCompactTokens(bucket.total))),
      ),
    );
}
