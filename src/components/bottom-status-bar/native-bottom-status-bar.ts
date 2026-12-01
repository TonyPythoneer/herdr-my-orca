import {
  BOTTOM_STATUS_BAR__APP_UPDATE_READY_SEGMENT_ID,
  BOTTOM_STATUS_BAR__CORE_UPDATE_FAILED_SEGMENT_ID,
  BOTTOM_STATUS_BAR__CORE_UPDATING_SEGMENT_ID,
  BOTTOM_STATUS_BAR__FLOATING_WORKSPACE_TRIGGER_ID,
  BOTTOM_STATUS_BAR__HOSTS_SEGMENT_ID,
  BOTTOM_STATUS_BAR__REFRESH_USAGE_BUTTON_ID,
} from "../../config/definitions/ui-ids/bottom-status-bar-ids.js";
import { View, div, image, svg, type Color, type NativeElement } from "gpui-kit";
import { h_flex } from "gpui-base";
import {
  appHome,
  exec,
  home,
  keys,
  knownAgents,
  machines,
  nextCommand,
  readTextFile,
  run,
  shared,
  theme,
  updates,
  watchFolder,
} from "herdr";
import { themeColor } from "../../primitives/theme-color.js";
import { SPINNER__PERIOD_MS } from "../../config/ui-settings/primitives/ui-settings.js";
import { gatewayReadings } from "../../services/usage/gateway-usage.js";
import { probeLocal } from "../../services/usage/local-usage.js";
import { WorktreeFollow } from "../../composables/bottom-status-bar/worktree-follow.js";
import {
  STATUS_BAR__FALLBACK_REFRESH_INTERVAL_MS,
  STATUS_BAR__MIN_REFRESH_INTERVAL_MS,
} from "../../config/system-settings/status-bar.js";
import {
  formatBucketChipLabel,
  getTightestUsageBucket,
  probeAllProviders,
  type UsageBucket,
  type UsageReading,
} from "../../services/usage/usage.js";

type Mark = { path: string; image?: boolean };

const MARKS: Partial<Record<string, Mark>> = {
  antigravity: { path: "antigravity.png", image: true },
  commandcode: { path: "command-code.svg" },
  "github-copilot": { path: "copilot.svg" },
  claude: { path: "claude.svg" },
  anthropic: { path: "claude.svg" },
  codex: { path: "codex.svg" },
  openai: { path: "codex.svg" },
  opencode: { path: "opencode.svg" },
  cursor: { path: "cursor.png", image: true },
  omp: { path: "omp.svg", image: true },
};

const ORDER = [
  "antigravity",
  "claude",
  "anthropic",
  "codex",
  "openai",
  "opencode",
  "commandcode",
  "github-copilot",
  "cursor",
];

const rank = (provider: string): number => {
  const i = ORDER.indexOf(provider);
  return i === -1 ? ORDER.length : i;
};

const HOUR_S = 3600;
const DAY_S = 86400;

const resetIn = (iso: string | null | undefined): string => {
  if (!iso) return "";
  const timestamp = Date.parse(iso);
  if (!Number.isFinite(timestamp)) return "";
  const s = Math.max(0, Math.round((timestamp - Date.now()) / 1000));
  if (s < HOUR_S) return `${Math.floor(s / 60)}m`;
  if (s < DAY_S) return `${Math.floor(s / HOUR_S)}h ${Math.floor((s % HOUR_S) / 60)}m`;
  return `${Math.floor(s / DAY_S)}d ${Math.floor((s % DAY_S) / HOUR_S)}h`;
};

const letterFor = (provider: string): string => (provider.trim()[0] ?? "?").toUpperCase();

const WATCHED_DIRS = (h: string): string[] => [
  `${h}/.cache/herdr-usage`,
  `${h}/.codex/sessions`,
  `${h}/.local/share/opencode`,
];

const SHARED_ASSET_PATHS: Record<string, string> = {
  "mods/orca-status-bar/codex.svg": "mods/orca-assets/codex--orca-status-bar.svg",
};

function sharedAsset(path: string): string {
  return SHARED_ASSET_PATHS[path] ?? `mods/orca-assets/${path.slice(path.lastIndexOf("/") + 1)}`;
}

function hostSummary(): { connected: number; known: boolean } {
  const hosts = (machines() ?? []).filter((machine) => machine.name !== null);
  return {
    connected: hosts.filter((machine) => machine.layout === "ready").length,
    known: hosts.length > 0 && !hosts.some((machine) => machine.layout === "loading"),
  };
}

export type Cx = {
  notify(): void;
  sleep(ms: number): Promise<void>;
  spawn(job: (cx: Cx) => unknown): unknown;
  timer: { every(ms: number, fn: (cx: Cx) => unknown): unknown };
};

type StatusTheme = Record<
  "surface" | "border" | "raised" | "hover" | "foreground" | "muted" | "blocked" | "done",
  Color
>;

type SegmentOptions = { muted?: boolean; on?: () => void; iconColor?: Color; spin?: boolean };

type Part = [string | null, string];

function statusTheme(): StatusTheme {
  const t = theme();
  return {
    surface: themeColor(t.surface),
    border: themeColor(t.border),
    raised: themeColor(t.raised),
    hover: themeColor(t.hover),
    foreground: themeColor(t.foreground),
    muted: themeColor(t.muted),
    blocked: themeColor(t.blocked),
    done: themeColor(t.done),
  };
}

function segment(
  t: StatusTheme,
  id: string,
  iconName: string,
  label: string,
  opts: SegmentOptions = {},
): NativeElement {
  return h_flex()
    .id(id)
    .gap(5)
    .px(3)
    .py(2)
    .rounded(3)
    .items_center()
    .text_size(9)
    .text_color(opts.muted ? t.muted : t.foreground)
    .when(Boolean(opts.on), (el) =>
      el
        .role("button")
        .accessibility_label(label)
        .tooltip(label)
        .cursor_pointer()
        .hover((s) => s.bg("#404040b3").text_color(t.foreground))
        .on_click(() => opts.on?.()),
    )
    .child(
      svg(
        iconName === "refresh-cw"
          ? "mods/orca-assets/refresh-cw.svg"
          : sharedAsset(`mods/orca-status-bar/${iconName}.svg`),
      )
        .size(10)
        .flex_none()
        .text_color(opts.iconColor ?? t.muted)
        .when(Boolean(opts.spin), (el) => el.spin(SPINNER__PERIOD_MS)),
    )
    .child(label);
}

function floatToggle(t: StatusTheme): NativeElement {
  const floatOpen = shared("orca-float-workspace.open") === true;
  const floatAttention = !floatOpen && shared("orca-float-workspace.attention") === true;
  const floatLabel = floatOpen ? "Minimize Floating Workspace" : "Show Floating Workspace";
  const floatChord =
    (keys() ?? []).find((k) => k.action === "orca-float-workspace.toggle")?.keys ?? "";
  return div()
    .id(BOTTOM_STATUS_BAR__FLOATING_WORKSPACE_TRIGGER_ID)
    .relative()
    .size(17)
    .flex_none()
    .flex()
    .items_center()
    .justify_center()
    .rounded(3)
    .border_1()
    .border_color(t.border)
    .bg(t.raised)
    .text_color(t.foreground)
    .cursor_pointer()
    .hover((s) => s.bg(t.hover).text_color(t.foreground))
    .role("button")
    .accessibility_label(floatAttention ? `${floatLabel}, new activity` : floatLabel)
    .tooltip(floatChord ? `${floatLabel} (${floatChord})` : floatLabel)
    .on_click(() => run("orca-float-workspace.toggle"))
    .child(svg("mods/orca-assets/panels-top-left.svg").size(14).flex_none())
    .when(floatAttention, (el) =>
      el.child(
        div()
          .absolute()
          .top(2)
          .right(2)
          .size(5)
          .rounded_full()
          .flex_none()
          .bg("#f59e0b")
          .border_1()
          .border_color(t.raised),
      ),
    );
}

function mark(t: StatusTheme, provider: string, size: number): NativeElement {
  const m = MARKS[provider];
  if (m?.image)
    return image(sharedAsset(`mods/orca-status-bar/${m.path}`))
      .w(size)
      .h(size)
      .flex_none()
      .rounded(2);
  if (m)
    return svg(sharedAsset(`mods/orca-status-bar/${m.path}`))
      .size(size)
      .flex_none();
  return div()
    .size(size)
    .flex_none()
    .flex()
    .items_center()
    .justify_center()
    .text_size(9)
    .text_color(t.muted)
    .child(letterFor(provider));
}

const usageBar = (t: StatusTheme, usedPercent: number): NativeElement =>
  h_flex()
    .w(80)
    .h(5)
    .flex_none()
    .gap(2)
    .children(
      [0, 1, 2, 3, 4].map((i) =>
        div()
          .flex_1()
          .h(5)
          .rounded(2)
          .bg(t.raised)
          .child(
            div()
              .h(5)
              .rounded(2)
              .bg(t.foreground)
              .w(`${Math.min(100, Math.max(0, (usedPercent - i * 20) * 5))}%`),
          ),
      ),
    );

function detailPart([pct, rest]: Part): NativeElement {
  const badge: NativeElement[] =
    pct === null
      ? []
      : [
          div()
            .px(5)
            .py(1)
            .line_height(1.3)
            .rounded_full()
            .bg("#ffffff")
            .text_color("#000000")
            .child(pct),
        ];
  return h_flex().gap(4).items_center().children(badge).child(div().child(rest));
}

function detailParts(reading: UsageReading): Part[] {
  if (reading.text) return [[null, `${reading.text} ${resetIn(reading.resetTime)}`]];
  return reading.buckets.map((b: UsageBucket): Part => [
    `${b.usedPercent}%`,
    b.idleText ??
      (b.label === "5h" || b.label === "wk" ? resetIn(b.resetTime) : (b.label as string)),
  ]);
}

function detailChip(t: StatusTheme, reading: UsageReading): NativeElement {
  const first = reading.buckets[0];
  const parts = detailParts(reading);
  return h_flex()
    .gap(7)
    .items_center()
    .child(mark(t, reading.provider, 11))
    .children(first ? [usageBar(t, first.usedPercent)] : [])
    .child(
      h_flex()
        .gap(5)
        .items_center()
        .text_color(t.foreground)
        .children(
          parts.flatMap((x, i) =>
            i ? [div().text_color(t.muted).child("·"), detailPart(x)] : [detailPart(x)],
          ),
        ),
    );
}

function chip(t: StatusTheme, reading: UsageReading): NativeElement {
  if (reading.detail) {
    const view = detailChip(t, reading);
    return reading.tooltip ? view.tooltip(reading.tooltip) : view;
  }
  const tightest = reading.status === "ok" ? getTightestUsageBucket(reading.buckets) : null;
  if (tightest) {
    return h_flex()
      .gap(5)
      .items_center()
      .child(mark(t, reading.provider, 11))
      .child(
        div()
          .text_color(t.foreground)
          .child(`${tightest.usedPercent}% ${formatBucketChipLabel(tightest)}`),
      );
  }
  return h_flex()
    .gap(3)
    .items_center()
    .text_color(t.muted)
    .child(mark(t, reading.provider, 11))
    .child(svg("mods/orca-assets/triangle-alert.svg").size(9).flex_none().text_color(t.muted))
    .child(div().text_size(11).child(reading.label));
}

export default class OrcaStatus extends View {
  readings: UsageReading[] | null = null;
  gatewayUsage: UsageReading[] = [];
  isRefreshing = false;
  lastRefresh = 0;
  gatewayRefreshing = false;
  worktreeFollow = new WorktreeFollow();

  init(_props: unknown, cx: Cx): void {
    this.readings = null;
    this.gatewayUsage = [];
    this.refreshGatewayUsage(cx);
    cx.timer.every(15000, (tickCx) => this.refreshGatewayUsage(tickCx));
    this.isRefreshing = false;
    this.lastRefresh = 0;
    this.refreshUsage(cx);
    this.watch(cx);
    this.worktreeFollow.start(cx);
    cx.spawn(async (jobCx) => {
      for (;;) {
        if ((await nextCommand()) === "refresh") this.refreshUsage(jobCx, true);
      }
    });
    cx.timer.every(STATUS_BAR__FALLBACK_REFRESH_INTERVAL_MS, (tickCx) => this.refreshUsage(tickCx));
  }

  watch(cx: Cx): void {
    for (const dir of WATCHED_DIRS(home())) {
      cx.spawn(async (jobCx) => {
        try {
          for (;;) {
            await watchFolder(dir);
            this.refreshUsage(jobCx);
          }
        } catch {}
      });
    }
  }

  refreshGatewayUsage(cx: Cx): void {
    if (this.gatewayRefreshing) return;
    this.gatewayRefreshing = true;
    cx.spawn(async (jobCx) => {
      try {
        const root = `${appHome()}/litellm-gateway/events.jsonl`;
        const texts = await Promise.all(
          [root + ".1", root].map((path) => readTextFile(path).catch(() => null)),
        );
        if (texts.every((text) => text === null)) return;
        this.gatewayUsage = gatewayReadings(texts);
      } catch {
      } finally {
        this.gatewayRefreshing = false;
        jobCx.notify();
      }
    });
  }

  refreshUsage(cx: Cx, force = false): void {
    if (this.isRefreshing) return;
    if (!force && Date.now() - this.lastRefresh < STATUS_BAR__MIN_REFRESH_INTERVAL_MS) return;
    this.isRefreshing = true;
    this.lastRefresh = Date.now();
    cx.notify();

    cx.spawn(async (jobCx) => {
      try {
        const { providers } = await probeAllProviders({ exec, home: home() });
        const installed = await knownAgents()
          .then((a) => new Set(a.filter((x) => x.installed).map((x) => x.run[0])))
          .catch(() => null);
        this.readings = [...(await probeLocal(exec, installed)), ...providers];
      } catch {
      } finally {
        this.isRefreshing = false;
        jobCx.notify();
      }
    });
  }

  render(): NativeElement {
    const t = statusTheme();
    const readings = this.readings;
    const drawn = [...(readings ?? []), ...(this.gatewayUsage ?? [])]
      .filter(
        (r) =>
          r.text ||
          (r.status === "error" && r.provider !== "antigravity") ||
          (r.status === "ok" && r.buckets.length > 0),
      )
      .sort((a, b) => rank(a.provider) - rank(b.provider));

    return h_flex()
      .w_full()
      .h(20)
      .min_h(20)
      .flex_none()
      .pl(0)
      .pr(10)
      .gap(13)
      .items_center()
      .bg(t.surface)
      .border_t(1)
      .border_color(t.border)
      .text_size(10)
      .text_color(t.foreground)
      .child(this.usageCluster(t, readings, drawn))
      .child(this.maintenanceGroup(t));
  }

  usageCluster(
    t: StatusTheme,
    readings: UsageReading[] | null,
    drawn: UsageReading[],
  ): NativeElement {
    return h_flex()
      .flex_1()
      .min_w(0)
      .items_center()
      .gap(10)
      .child(
        h_flex()
          .gap(10)
          .items_center()
          .px(3)
          .py(2)
          .rounded(3)
          .text_size(9)
          .role("button")
          .cursor_pointer()
          .hover((s) => s.bg("#404040b3"))
          .when(drawn.length > 0 || readings === null, (el) =>
            el.child(div().text_color(t.muted).child("Used")),
          )
          .when(readings === null, (el) =>
            el.children(
              ["antigravity", "omp"].map((p) =>
                h_flex()
                  .gap(5)
                  .items_center()
                  .text_color(t.muted)
                  .child(mark(t, p, 11))
                  .child(div().child("···")),
              ),
            ),
          )
          .children(drawn.map((reading) => chip(t, reading))),
      )
      .child(this.refreshUsageButton(t));
  }

  refreshUsageButton(t: StatusTheme): NativeElement {
    return h_flex()
      .id(BOTTOM_STATUS_BAR__REFRESH_USAGE_BUTTON_ID)
      .px(2.5)
      .py(2)
      .rounded(3)
      .items_center()
      .justify_center()
      .role("button")
      .accessibility_label("Refresh rate limits")
      .tooltip("Refresh usage data")
      .cursor_pointer()
      .hover((s) => s.bg("#404040b3"))
      .on_click((_event, clickCx) => this.refreshUsage(clickCx, true))
      .child(
        svg("mods/orca-assets/refresh-cw.svg")
          .size(9)
          .flex_none()
          .text_color(t.muted)
          .when(this.isRefreshing, (el) => el.spin(SPINNER__PERIOD_MS).text_color(t.foreground)),
      );
  }

  maintenanceGroup(t: StatusTheme): NativeElement {
    const up = updates();
    const openSettings = (section: string) => () => run("app.settings", { section });
    const hosts = hostSummary();

    return h_flex()
      .gap(10)
      .items_center()
      .when(up.core.updating, (el) =>
        el.child(
          segment(t, BOTTOM_STATUS_BAR__CORE_UPDATING_SEGMENT_ID, "refresh-cw", "Updating", {
            spin: true,
            on: openSettings("updates"),
          }),
        ),
      )
      .when(!up.core.updating && Boolean(up.core.error), (el) =>
        el.child(
          segment(
            t,
            BOTTOM_STATUS_BAR__CORE_UPDATE_FAILED_SEGMENT_ID,
            "alert-circle",
            "1 server update failed",
            {
              iconColor: t.blocked,
              on: openSettings("updates"),
            },
          ),
        ),
      )
      .when(Boolean(up.app.ready), (el) =>
        el.child(
          segment(
            t,
            BOTTOM_STATUS_BAR__APP_UPDATE_READY_SEGMENT_ID,
            "circle-check",
            "Update ready",
            {
              iconColor: t.done,
              on: openSettings("updates"),
            },
          ),
        ),
      )
      .when(hosts.known, (el) =>
        el.child(
          segment(
            t,
            BOTTOM_STATUS_BAR__HOSTS_SEGMENT_ID,
            "server",
            `${hosts.connected} host${hosts.connected === 1 ? "" : "s"}`,
            {
              muted: true,
              on: openSettings("machines"),
            },
          ),
        ),
      )
      .child(floatToggle(t));
  }
}
