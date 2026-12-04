import { h_flex, v_flex } from "gpui-base";
import { div, svg, type NativeElement } from "gpui-kit";
import { closeOverlay, setShared, shared, theme, updates } from "herdr";
import { openOverlay, run } from "../../../services/host-roles/core-routing.js";
import { APP_NAME } from "../../../config/definitions/app.js";
import { PRODUCT_ASSET__CIRCLE_CHECK_SVG } from "../../../config/definitions/product-assets.js";
import {
  MOD__BOTTOM_ATTENTION_ID,
  MOD__BOTTOM_STATUS_BAR_ID,
} from "../../../config/definitions/mod-ids.js";
import { BOTTOM_STATUS_BAR__CLI_UPDATES_KEY } from "../../../config/definitions/bottom-status-bar-state.js";
import {
  ATTENTION__APP_UPDATE_ID,
  ATTENTION__CLI_UPDATE_BUTTON_ID_PREFIX,
  ATTENTION__LIST_ID,
  ATTENTION__RETRY_BUTTON_ID,
  ATTENTION__UPDATE_ALL_BUTTON_ID,
  ATTENTION__UPDATE_ROW_ID_PREFIX,
} from "../../../config/definitions/ui-ids/attention-ids.js";
import * as AttentionUI from "../../../config/ui-settings/bottom-attention-layout.js";
import * as RosterUI from "../../../config/ui-settings/usage-roster-layout.js";
import { updateCli, type CliUpdate } from "../../../services/cli-updates/status-cli-updates.js";
import { usageProviderLabel } from "../../../services/usage/usage-sources.js";
import { providerLogoIcon } from "../bottom-status-bar/usage-meter.js";
import type { Cx } from "../../../services/worktrees/follow-terminal.js";
import { themeColor } from "../../extensions/theme-color.js";
import { DialogButton } from "../../native/dialog-button.js";
import { hoverTooltip } from "../../extensions/hover-tooltip.js";
import { footerPanelFrame } from "../bottom-status-bar/footer-panel.js";

export const ATTENTION_COPY = {
  clis: "CLIs",
  updates: "Updates",
  versions: "{{installed}} → {{latest}}",
  update: "Update",
  updateAll: "Update all",
  updating: "Updating…",
  queued: "Queued",
  failed: "Failed",
  tryAgain: "Try again",
  manual: "Run in a terminal:",
  copy: "Copy",
  copied: "Command copied",
  copyFailed: "Could not copy the command",
  failedTooltip: "Update failed. Click to see details.",
  app: APP_NAME,
  appReady: "Update ready",
  appReadyVersion: `${APP_NAME} v{{value0}} ready to install`,
  open: "Open",
  updatesOne: "{{count}} update",
  updatesMany: "{{count}} updates",
  updatesNeedAttentionOne: "{{count}} update needs attention",
  updatesNeedAttentionMany: "{{count}} updates need attention",
  updatesWithAttention: "{{updates}}, {{attention}}",
  needsAttentionOne: "{{count}} needs attention",
  needsAttentionMany: "{{count}} need attention",
  popoverLabel: "Agents and updates",
  dialogTitle: "Update failed",
  failedTitle: "Update failed: {{value0}}",
} as const;
const COPY = ATTENTION_COPY;

export const FAILED_KEY = `${MOD__BOTTOM_ATTENTION_ID}.failed-cli-updates`;
const isManualCommand = (value: string) =>
  /^(?:brew |npm |winget |https?:\/\/|[a-z][\w-]* update)/i.test(value);
type CliUpdateState = "queued" | "updating" | "failed" | "manual";
type CliUpdateRowOptions = {
  offer: CliUpdate;
  state: CliUpdateState | undefined;
  name: string;
  command: string | undefined;
  action: NativeElement;
  theme: ReturnType<typeof theme>;
};
type ClipboardContext = { write_to_clipboard(text: string): void; notify(): void };

function updateButtonLabel(state: CliUpdateState | undefined): string {
  if (state === "updating") return COPY.updating;
  if (state === "failed") return COPY.tryAgain;
  return COPY.update;
}

function outlineButton(t: ReturnType<typeof theme>) {
  return {
    t: { foreground: themeColor(t.foreground) },
    h: AttentionUI.CLI_UPDATES_POPOVER__BUTTON_HEIGHT_PX,
    px: AttentionUI.CLI_UPDATES_POPOVER__BUTTON_PADDING_X_PX,
    rounded: AttentionUI.CLI_UPDATES_POPOVER__BUTTON_RADIUS_PX,
    size: AttentionUI.CLI_UPDATES_POPOVER__BUTTON_TEXT_SIZE_PX,
    bg: themeColor(t.background),
    border: themeColor(t.border),
    hoverBg: themeColor(t.hover),
  };
}

export function attentionLabel(count: number, attention: number): string {
  if (attention >= count) {
    return (count === 1 ? COPY.updatesNeedAttentionOne : COPY.updatesNeedAttentionMany).replace(
      "{{count}}",
      String(count),
    );
  }
  const updateText = (count === 1 ? COPY.updatesOne : COPY.updatesMany).replace(
    "{{count}}",
    String(count),
  );
  if (!attention) return updateText;
  const suffix = (attention === 1 ? COPY.needsAttentionOne : COPY.needsAttentionMany).replace(
    "{{count}}",
    String(attention),
  );
  return COPY.updatesWithAttention
    .replace("{{updates}}", updateText)
    .replace("{{attention}}", suffix);
}

export class CliUpdatesPopover {
  private active = true;
  private errors = new Map<CliUpdate["agent"], string>();
  private states = new Map<CliUpdate["agent"], CliUpdateState>();
  private commands = new Map<CliUpdate["agent"], string>();
  private copyStatus = "";
  private running: CliUpdate["agent"] | null = null;
  private queue: CliUpdate[] = [];

  constructor(private overlay: string) {}

  private get offers(): CliUpdate[] {
    const value = shared(BOTTOM_STATUS_BAR__CLI_UPDATES_KEY);
    return Array.isArray(value) ? (value as CliUpdate[]) : [];
  }

  close(): void {
    this.active = false;
  }

  private start(offer: CliUpdate, cx: Cx): void {
    if (
      !this.active ||
      this.states.get(offer.agent) === "updating" ||
      this.states.get(offer.agent) === "queued"
    )
      return;
    if (this.running && this.running !== offer.agent) {
      this.queue.push(offer);
      this.states.set(offer.agent, "queued");
      cx.notify();
      return;
    }
    this.running = offer.agent;
    this.errors.delete(offer.agent);
    this.commands.delete(offer.agent);
    this.states.set(offer.agent, "updating");
    cx.notify();
    cx.spawn(async (jobCx) => {
      const result = await updateCli(offer);
      run(`${MOD__BOTTOM_STATUS_BAR_ID}.check-cli-updates`);
      if (!this.active) return;
      if (result && isManualCommand(result)) {
        this.commands.set(offer.agent, result);
        this.states.set(offer.agent, "manual");

        const failed = new Set((shared(FAILED_KEY) ?? []) as string[]);
        failed.delete(offer.agent);
        setShared(FAILED_KEY, [...failed]);
      } else if (result) {
        this.errors.set(offer.agent, result);
        this.states.set(offer.agent, "failed");
        const failed = new Set((shared(FAILED_KEY) ?? []) as string[]);
        failed.add(offer.agent);
        setShared(FAILED_KEY, [...failed]);
      } else {
        this.states.delete(offer.agent);
        this.errors.delete(offer.agent);
        const failed = new Set((shared(FAILED_KEY) ?? []) as string[]);
        failed.delete(offer.agent);
        setShared(FAILED_KEY, [...failed]);
      }
      this.running = null;
      jobCx.notify();
      const next = this.queue.shift();
      if (next) {
        this.states.delete(next.agent);
        this.start(next, jobCx);
      }
    });
  }

  private openFailure(offer: CliUpdate): void {
    openOverlay({
      mod: MOD__BOTTOM_ATTENTION_ID,
      kind: "dialog",
      key: "cli-update-failure",
      modal: true,
      width: 420,
      height: 180,
      props: {
        route: "cli-update-failure",
        agent: offer.agent,
        error: this.errors.get(offer.agent),
      },
    });
  }

  static failureDialog(agent: string, error: string, overlay: string): NativeElement {
    const t = theme();
    return v_flex()
      .size_full()
      .p(16)
      .gap(12)
      .role("alert_dialog")
      .accessibility_label(COPY.dialogTitle)
      .child(
        div()
          .font_medium()
          .child(COPY.failedTitle.replace("{{value0}}", usageProviderLabel(agent))),
      )
      .child(div().text_color(themeColor(t.muted)).child(error))
      .child(
        DialogButton(ATTENTION__RETRY_BUTTON_ID, COPY.tryAgain, {
          t: { foreground: themeColor(t.foreground) },
          border: themeColor(t.border),
          onActivate: () => {
            const offer = (
              shared(BOTTOM_STATUS_BAR__CLI_UPDATES_KEY) as CliUpdate[] | undefined
            )?.find((row) => row.agent === agent);
            if (offer)
              void updateCli(offer).then(() =>
                run(`${MOD__BOTTOM_STATUS_BAR_ID}.check-cli-updates`),
              );
            closeOverlay(overlay);
          },
        }),
      );
  }

  private updateAction(
    offer: CliUpdate,
    state: ReturnType<typeof this.states.get>,
    name: string,
    t: ReturnType<typeof theme>,
  ): NativeElement {
    const label = updateButtonLabel(state);
    return DialogButton(ATTENTION__CLI_UPDATE_BUTTON_ID_PREFIX + offer.agent, label, {
      ...outlineButton(t),
      name: label + " " + name,
      disabled: state === "updating" || state === "queued",
      onActivate: (_event, cx) => this.start(offer, cx as unknown as Cx),
    });
  }

  private updateOfferRow({
    offer,
    state,
    name,
    command,
    action,
    theme: t,
  }: CliUpdateRowOptions): NativeElement {
    const row = h_flex()
      .when(state !== "failed", (element) =>
        element.id(ATTENTION__UPDATE_ROW_ID_PREFIX + offer.agent),
      )
      .h(AttentionUI.CLI_UPDATES_POPOVER__ROW_HEIGHT_PX)
      .pl(AttentionUI.CLI_UPDATES_POPOVER__ROW_START_PX)
      .pr(AttentionUI.CLI_UPDATES_POPOVER__ROW_END_PX)
      .items_center()
      .gap(8)
      .child(
        providerLogoIcon(
          { muted: themeColor(t.muted) },
          offer.agent,
          AttentionUI.CLI_UPDATES_POPOVER__ICON_SIZE_PX,
        ),
      )
      .child(
        div()
          .flex_1()
          .min_w(0)
          .truncate()
          .text_size(RosterUI.USAGE_ROSTER__TITLE_SIZE_PX)
          .child(name),
      )
      .child(this.offerVersions(offer, t))
      .when(state === "failed", (element) => element.child(this.failedOfferControl(offer)))
      .when(state === "queued", (element) =>
        element.child(div().text_size(11).text_color(themeColor(t.muted)).child(COPY.queued)),
      )
      .when(!command, (element) =>
        element.child(state === "failed" ? hoverTooltip(action, COPY.failedTooltip) : action),
      );
    if (!command) return row;
    return v_flex()
      .child(row)
      .child(this.manualCommand(offer, command, t));
  }

  private offerVersions(offer: CliUpdate, t: ReturnType<typeof theme>): NativeElement {
    return div()
      .ml_auto()
      .flex_none()
      .max_w(AttentionUI.CLI_UPDATES_POPOVER__STATUS_MAX_WIDTH)
      .truncate()
      .text_size(RosterUI.USAGE_ROSTER__CAPTION_SIZE_PX)
      .text_color(themeColor(t.muted))
      .child(
        COPY.versions.replace("{{installed}}", offer.installed).replace("{{latest}}", offer.latest),
      );
  }

  private failedOfferControl(offer: CliUpdate): NativeElement {
    return hoverTooltip(
      div()
        .id(ATTENTION__UPDATE_ROW_ID_PREFIX + offer.agent)
        .role("button")
        .accessibility_label(COPY.failed)
        .cursor_pointer()
        .on_click(() => this.openFailure(offer))
        .child(COPY.failed),
      COPY.failedTooltip,
    );
  }

  private manualCommand(
    offer: CliUpdate,
    command: string,
    t: ReturnType<typeof theme>,
  ): NativeElement {
    return h_flex()
      .pl(AttentionUI.CLI_UPDATES_POPOVER__ROW_START_PX)
      .pr(AttentionUI.CLI_UPDATES_POPOVER__ROW_END_PX)
      .pb(AttentionUI.CLI_UPDATES_POPOVER__BUTTON_PADDING_X_PX)
      .items_center()
      .gap(8)
      .child(
        div()
          .flex_1()
          .min_w(0)
          .whitespace_normal()
          .text_size(RosterUI.USAGE_ROSTER__CAPTION_SIZE_PX)
          .text_color(themeColor(t.muted))
          .child(COPY.manual + " " + command),
      )
      .child(
        DialogButton(
          ATTENTION__CLI_UPDATE_BUTTON_ID_PREFIX + offer.agent,
          this.copyStatus || COPY.copy,
          {
            ...outlineButton(t),
            onActivate: (_event, cx) => this.copyManualCommand(command, cx),
          },
        ),
      );
  }

  private copyManualCommand(command: string, cx: ClipboardContext): void {
    try {
      cx.write_to_clipboard(command);
      this.copyStatus = COPY.copied;
    } catch {
      this.copyStatus = COPY.copyFailed;
    }
    cx.notify();
  }

  private renderOffer(offer: CliUpdate): NativeElement {
    const t = theme();
    const state = this.states.get(offer.agent);
    const name = usageProviderLabel(offer.agent);
    const command = this.commands.get(offer.agent);
    const action = this.updateAction(offer, state, name, t);
    return this.updateOfferRow({ offer, state, name, command, action, theme: t });
  }

  private sectionHeading(label: string, t: ReturnType<typeof theme>): NativeElement {
    return h_flex()
      .h(AttentionUI.CLI_UPDATES_POPOVER__HEADER_HEIGHT_PX)
      .items_center()
      .justify_between()
      .gap(8)
      .pl(AttentionUI.CLI_UPDATES_POPOVER__ROW_START_PX)
      .pr(AttentionUI.CLI_UPDATES_POPOVER__ROW_END_PX)
      .child(
        div()
          .font_medium()
          .text_color(themeColor(t.muted))
          .text_size(RosterUI.USAGE_ROSTER__CAPTION_SIZE_PX)
          .child(label),
      );
  }

  private renderAppUpdate(version: string, t: ReturnType<typeof theme>): NativeElement {
    const detail = COPY.appReadyVersion.replace("{{value0}}", version);
    return v_flex()
      .p(AttentionUI.CLI_UPDATES_POPOVER__PADDING_PX)
      .child(this.sectionHeading(COPY.updates, t))
      .child(
        h_flex()
          .h(AttentionUI.CLI_UPDATES_POPOVER__ROW_HEIGHT_PX)
          .items_center()
          .pl(AttentionUI.CLI_UPDATES_POPOVER__ROW_START_PX)
          .pr(AttentionUI.CLI_UPDATES_POPOVER__ROW_END_PX)
          .gap(8)
          .child(
            svg(PRODUCT_ASSET__CIRCLE_CHECK_SVG)
              .size(AttentionUI.CLI_UPDATES_POPOVER__ICON_SIZE_PX)
              .flex_none()
              .text_color(themeColor(t.done)),
          )
          .child(div().flex_1().tooltip(detail).child(COPY.app))
          .child(div().text_color(themeColor(t.muted)).child(COPY.appReady))
          .child(
            DialogButton(ATTENTION__APP_UPDATE_ID, COPY.open, {
              ...outlineButton(t),
              name: `${COPY.open}, ${COPY.app}`,
              tooltip: detail,
              onActivate: () => {
                closeOverlay(this.overlay);
                run("app.settings", { section: "updates" });
              },
            }),
          ),
      );
  }

  private dismissWhenEmpty(): NativeElement {
    void Promise.resolve().then(() => {
      if (!this.active || this.running || this.offers.length || updates().app.ready) return;
      this.close();
      closeOverlay(this.overlay);
    });
    return div();
  }

  private offerSection(
    offers: CliUpdate[],
    appReady: string,
    startable: CliUpdate[],
    t: ReturnType<typeof theme>,
  ): NativeElement {
    return v_flex()
      .p(AttentionUI.CLI_UPDATES_POPOVER__PADDING_PX)
      .when(Boolean(appReady), (section) => section.border_t(1).border_color(themeColor(t.border)))
      .child(
        this.sectionHeading(COPY.clis, t).when(startable.length > 1, (heading) =>
          heading.child(
            DialogButton(ATTENTION__UPDATE_ALL_BUTTON_ID, COPY.updateAll, {
              ...outlineButton(t),
              onActivate: (_event, cx) =>
                startable.forEach((offer) => this.start(offer, cx as unknown as Cx)),
            }),
          ),
        ),
      )
      .children(offers.map((offer) => this.renderOffer(offer)));
  }

  private attentionPanel(
    offers: CliUpdate[],
    appReady: string,
    startable: CliUpdate[],
    height: number,
    t: ReturnType<typeof theme>,
  ): NativeElement {
    const foreground = themeColor(t.foreground);
    const empty = offers.length === 0 && !appReady;
    const surface =
      t.popover === "#171717" ? AttentionUI.CLI_UPDATES_POPOVER__DARK_BACKGROUND_COLOR : t.popover;
    return v_flex()
      .id(ATTENTION__LIST_ID)
      .h(height)
      .w_full()
      .overflow_y_scrollbar()
      .p(AttentionUI.CLI_UPDATES_POPOVER__PADDING_PX)
      .bg(themeColor(surface))
      .border_1()
      .border_color(themeColor(t.border))
      .rounded_md()
      .text_color(foreground)
      .font_normal()
      .text_size(RosterUI.USAGE_ROSTER__TITLE_SIZE_PX)
      .role("list")
      .accessibility_label(COPY.popoverLabel)
      .on_key_down((event) => {
        if (event.key === "escape") closeOverlay(this.overlay);
      })
      .when(empty, (element) => element.child(this.sectionHeading(COPY.updating, t)))
      .when(Boolean(appReady), (element) => element.child(this.renderAppUpdate(appReady, t)))
      .when(offers.length > 0, (element) =>
        element.child(this.offerSection(offers, appReady, startable, t)),
      );
  }

  render(): NativeElement {
    const offers = this.offers;
    const appReady = updates().app.ready;
    const empty = offers.length === 0 && !appReady;
    if (empty && !this.running) return this.dismissWhenEmpty();
    const startable = offers.filter((offer) => !this.states.has(offer.agent));
    const contentHeight =
      AttentionUI.CLI_UPDATES_POPOVER__PADDING_PX * 2 +
      (appReady ? AttentionUI.CLI_UPDATES_POPOVER__ROW_HEIGHT_PX : 0) +
      (offers.length
        ? AttentionUI.CLI_UPDATES_POPOVER__PADDING_PX * 2 +
          AttentionUI.CLI_UPDATES_POPOVER__HEADER_HEIGHT_PX +
          offers.length * AttentionUI.CLI_UPDATES_POPOVER__ROW_HEIGHT_PX
        : 0);
    const height = Math.min(480, Math.max(64, contentHeight));
    return footerPanelFrame(
      this.overlay,
      this.attentionPanel(offers, appReady ?? "", startable, height, theme()),
    );
  }
}
