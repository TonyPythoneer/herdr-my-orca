import { NativeElement } from "gpui-kit";
import { closeOverlay, setShared, shared, updates } from "herdr";
import { openOverlay, run } from "@/apis/native/herdr/core-routing";
import { APP_NAME } from "@/config/definitions/app";
import { PRODUCT_ASSET__CIRCLE_CHECK_SVG } from "@/config/definitions/product-assets";
import { MOD__BOTTOM_ATTENTION_ID, MOD__BOTTOM_STATUS_BAR_ID } from "@/config/definitions/mod-ids";
import { BOTTOM_STATUS_BAR__CLI_UPDATES_KEY } from "@/config/definitions/bottom-status-bar-state";
import {
  ATTENTION__APP_UPDATE_ID,
  ATTENTION__CLI_UPDATE_BUTTON_ID_PREFIX,
  ATTENTION__LIST_ID,
  ATTENTION__RETRY_BUTTON_ID,
  ATTENTION__UPDATE_ALL_BUTTON_ID,
  ATTENTION__UPDATE_ROW_ID_PREFIX,
} from "@/config/definitions/ui-ids/attention-ids";
import * as AttentionUI from "@/config/ui-settings/bottom-attention-layout";
import * as RosterUI from "@/config/ui-settings/usage-roster-layout";
import { updateCli, type CliUpdate } from "@/services/system/cli-updates";
import { usageProviderLabel } from "@/services/usage/usage-sources";
import { providerLogoIcon } from "@/ui/regions/bottom-status-bar/usage-meter";
import { Cx } from "@/apis/native/herdr/follow-terminal";
import { readTheme } from "@/ui/runtime/theme-color";
import { OButton } from "@/ui/components/button";
import { hoverTooltip } from "@/ui/components/hover-tooltip";
import { footerPanelFrame } from "@/ui/regions/bottom-status-bar/footer-panel";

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
  theme: ReturnType<typeof readTheme>;
};
type ClipboardContext = { write_to_clipboard(text: string): void; notify(): void };

function updateButtonLabel(state: CliUpdateState | undefined): string {
  if (state === "updating") return COPY.updating;
  if (state === "failed") return COPY.tryAgain;
  return COPY.update;
}

function outlineButton(t: ReturnType<typeof readTheme>) {
  return {
    boxHeightPx: AttentionUI.CLI_UPDATES_POPOVER__BUTTON_HEIGHT_PX,
    boxPaddingXPx: AttentionUI.CLI_UPDATES_POPOVER__BUTTON_PADDING_X_PX,
    boxRadiusPx: AttentionUI.CLI_UPDATES_POPOVER__BUTTON_RADIUS_PX,
    boxFontSizePx: AttentionUI.CLI_UPDATES_POPOVER__BUTTON_TEXT_SIZE_PX,
    boxBackground: t.background,
    boxBorderColor: t.border,
    boxHoverBackground: t.hover,
    boxColor: t.foreground,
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

type OfferRowParts = {
  icon: NativeElement;
  name: string;
  versions: NativeElement;
  failedControl: NativeElement | false;
  queued: NativeElement | false;
  trailing: NativeElement | false;
};

function offerQueued(t: ReturnType<typeof readTheme>): NativeElement {
  return (
    <div text_size={11} text_color={t.muted}>
      {COPY.queued}
    </div>
  );
}

function offerRow(
  id: string | undefined,
  { icon, name, versions, failedControl, queued, trailing }: OfferRowParts,
  { rowHeightPx = AttentionUI.CLI_UPDATES_POPOVER__ROW_HEIGHT_PX }: { rowHeightPx?: number } = {},
): NativeElement {
  return (
    <h_flex
      id={id}
      h={rowHeightPx}
      pl={AttentionUI.CLI_UPDATES_POPOVER__ROW_START_PX}
      pr={AttentionUI.CLI_UPDATES_POPOVER__ROW_END_PX}
      items_center
      gap={8}
    >
      {icon}
      <div flex_1 min_w={0} truncate text_size={RosterUI.USAGE_ROSTER__TITLE_SIZE_PX}>
        {name}
      </div>
      {versions}
      {failedControl}
      {queued}
      {trailing}
    </h_flex>
  );
}

function offerVersions(
  offer: CliUpdate,
  t: ReturnType<typeof readTheme>,
  {
    maxWidth = AttentionUI.CLI_UPDATES_POPOVER__STATUS_MAX_WIDTH,
  }: { maxWidth?: typeof AttentionUI.CLI_UPDATES_POPOVER__STATUS_MAX_WIDTH } = {},
): NativeElement {
  return (
    <div
      ml_auto
      flex_none
      max_w={maxWidth}
      truncate
      text_size={RosterUI.USAGE_ROSTER__CAPTION_SIZE_PX}
      text_color={t.muted}
    >
      {COPY.versions.replace("{{installed}}", offer.installed).replace("{{latest}}", offer.latest)}
    </div>
  );
}

function sectionHeading(
  label: string,
  t: ReturnType<typeof readTheme>,
  trailing: NativeElement | null = null,
  { heightPx = AttentionUI.CLI_UPDATES_POPOVER__HEADER_HEIGHT_PX }: { heightPx?: number } = {},
): NativeElement {
  return (
    <h_flex
      h={heightPx}
      items_center
      justify_between
      gap={8}
      pl={AttentionUI.CLI_UPDATES_POPOVER__ROW_START_PX}
      pr={AttentionUI.CLI_UPDATES_POPOVER__ROW_END_PX}
    >
      <div font_medium text_color={t.muted} text_size={RosterUI.USAGE_ROSTER__CAPTION_SIZE_PX}>
        {label}
      </div>
      {trailing}
    </h_flex>
  );
}

type AppUpdateSizes = { rowHeightPx?: number; iconSizePx?: number };

function appUpdateSection(
  detail: string,
  t: ReturnType<typeof readTheme>,
  openButton: NativeElement,
  {
    rowHeightPx = AttentionUI.CLI_UPDATES_POPOVER__ROW_HEIGHT_PX,
    iconSizePx = AttentionUI.CLI_UPDATES_POPOVER__ICON_SIZE_PX,
  }: AppUpdateSizes = {},
): NativeElement {
  return (
    <v_flex p={AttentionUI.CLI_UPDATES_POPOVER__PADDING_PX}>
      {sectionHeading(COPY.updates, t)}
      <h_flex
        h={rowHeightPx}
        items_center
        pl={AttentionUI.CLI_UPDATES_POPOVER__ROW_START_PX}
        pr={AttentionUI.CLI_UPDATES_POPOVER__ROW_END_PX}
        gap={8}
      >
        <svg
          path={PRODUCT_ASSET__CIRCLE_CHECK_SVG}
          size={iconSizePx}
          flex_none
          text_color={t.done}
        />
        <div flex_1 tooltip={detail}>
          {COPY.app}
        </div>
        <div text_color={t.muted}>{COPY.appReady}</div>
        {openButton}
      </h_flex>
    </v_flex>
  );
}

export function AgentsAndUpdatesUpdateFailedDialog(
  agent: string,
  error: string,
  overlay: string,
): NativeElement {
  const t = readTheme();
  return (
    <v_flex size_full p={16} gap={12} role="alert_dialog" accessibility_label={COPY.dialogTitle}>
      <div font_medium>{COPY.failedTitle.replace("{{value0}}", usageProviderLabel(agent))}</div>
      <div text_color={t.muted}>{error}</div>
      <OButton
        shape="dialog"
        id={ATTENTION__RETRY_BUTTON_ID}
        label={COPY.tryAgain}
        boxBorderColor={t.border}
        onClick={() => {
          const offer = (
            shared(BOTTOM_STATUS_BAR__CLI_UPDATES_KEY) as CliUpdate[] | undefined
          )?.find((row) => row.agent === agent);
          if (offer)
            void updateCli(offer).then(() => run(`${MOD__BOTTOM_STATUS_BAR_ID}.check-cli-updates`));
          closeOverlay(overlay);
        }}
      />
    </v_flex>
  );
}

export function AgentsAndUpdatesDropdownMenu(
  overlay: string,
  offers: readonly CliUpdate[],
  appReady: string,
  startable: readonly CliUpdate[],
  attentionPanel: (height: number) => NativeElement,
): NativeElement {
  const contentHeight =
    AttentionUI.CLI_UPDATES_POPOVER__PADDING_PX * 2 +
    (appReady ? AttentionUI.CLI_UPDATES_POPOVER__ROW_HEIGHT_PX : 0) +
    (offers.length
      ? AttentionUI.CLI_UPDATES_POPOVER__PADDING_PX * 2 +
        AttentionUI.CLI_UPDATES_POPOVER__HEADER_HEIGHT_PX +
        offers.length * AttentionUI.CLI_UPDATES_POPOVER__ROW_HEIGHT_PX
      : 0);
  const height = Math.min(480, Math.max(64, contentHeight));
  return footerPanelFrame(overlay, attentionPanel(height));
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
    return AgentsAndUpdatesUpdateFailedDialog(agent, error, overlay);
  }

  private updateAction(
    offer: CliUpdate,
    state: ReturnType<typeof this.states.get>,
    name: string,
    t: ReturnType<typeof readTheme>,
  ): NativeElement {
    const label = updateButtonLabel(state);
    return (
      <OButton
        shape="dialog"
        id={ATTENTION__CLI_UPDATE_BUTTON_ID_PREFIX + offer.agent}
        label={label}
        {...outlineButton(t)}
        accessibilityName={label + " " + name}
        disabled={state === "updating" || state === "queued"}
        onClick={(_event, cx) => this.start(offer, cx as unknown as Cx)}
      />
    );
  }

  private updateOfferRow({
    offer,
    state,
    name,
    command,
    action,
    theme: t,
  }: CliUpdateRowOptions): NativeElement {
    const row = offerRow(
      state !== "failed" ? ATTENTION__UPDATE_ROW_ID_PREFIX + offer.agent : undefined,
      {
        icon: providerLogoIcon(
          { muted: t.muted },
          offer.agent,
          AttentionUI.CLI_UPDATES_POPOVER__ICON_SIZE_PX,
        ),
        name,
        versions: offerVersions(offer, t),
        failedControl: state === "failed" && this.failedOfferControl(offer),
        queued: state === "queued" ? offerQueued(t) : false,
        trailing:
          !command && (state === "failed" ? hoverTooltip(action, COPY.failedTooltip) : action),
      },
    );
    if (!command) return row;
    return (
      <v_flex>
        {row}
        {this.manualCommand(offer, command, t)}
      </v_flex>
    );
  }

  private failedOfferControl(offer: CliUpdate): NativeElement {
    return hoverTooltip(
      <div
        id={ATTENTION__UPDATE_ROW_ID_PREFIX + offer.agent}
        role="button"
        accessibility_label={COPY.failed}
        cursor_pointer
        on_click={() => this.openFailure(offer)}
      >
        {COPY.failed}
      </div>,
      COPY.failedTooltip,
    );
  }

  private manualCommand(
    offer: CliUpdate,
    command: string,
    t: ReturnType<typeof readTheme>,
  ): NativeElement {
    return (
      <h_flex
        pl={AttentionUI.CLI_UPDATES_POPOVER__ROW_START_PX}
        pr={AttentionUI.CLI_UPDATES_POPOVER__ROW_END_PX}
        pb={AttentionUI.CLI_UPDATES_POPOVER__BUTTON_PADDING_X_PX}
        items_center
        gap={8}
      >
        <div
          flex_1
          min_w={0}
          whitespace_normal
          text_size={RosterUI.USAGE_ROSTER__CAPTION_SIZE_PX}
          text_color={t.muted}
        >
          {COPY.manual + " " + command}
        </div>
        <OButton
          shape="dialog"
          id={ATTENTION__CLI_UPDATE_BUTTON_ID_PREFIX + offer.agent}
          label={this.copyStatus || COPY.copy}
          {...outlineButton(t)}
          onClick={(_event, cx) => this.copyManualCommand(command, cx)}
        />
      </h_flex>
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
    const t = readTheme();
    const state = this.states.get(offer.agent);
    const name = usageProviderLabel(offer.agent);
    const command = this.commands.get(offer.agent);
    const action = this.updateAction(offer, state, name, t);
    return this.updateOfferRow({ offer, state, name, command, action, theme: t });
  }

  private renderAppUpdate(version: string, t: ReturnType<typeof readTheme>): NativeElement {
    const detail = COPY.appReadyVersion.replace("{{value0}}", version);
    return appUpdateSection(
      detail,
      t,
      <OButton
        shape="dialog"
        id={ATTENTION__APP_UPDATE_ID}
        label={COPY.open}
        {...outlineButton(t)}
        accessibilityName={`${COPY.open}, ${COPY.app}`}
        tooltip={detail}
        onClick={() => {
          closeOverlay(this.overlay);
          run("app.settings", { section: "updates" });
        }}
      />,
    );
  }

  private dismissWhenEmpty(): NativeElement {
    void Promise.resolve().then(() => {
      if (!this.active || this.running || this.offers.length || updates().app.ready) return;
      this.close();
      closeOverlay(this.overlay);
    });
    return <div />;
  }

  private offerSection(
    offers: CliUpdate[],
    appReady: string,
    startable: CliUpdate[],
    t: ReturnType<typeof readTheme>,
  ): NativeElement {
    const hasDivider = Boolean(appReady);
    return (
      <v_flex
        p={AttentionUI.CLI_UPDATES_POPOVER__PADDING_PX}
        border_t={hasDivider ? 1 : undefined}
        border_color={hasDivider ? t.border : undefined}
      >
        {sectionHeading(
          COPY.clis,
          t,
          startable.length > 1 ? (
            <OButton
              shape="dialog"
              id={ATTENTION__UPDATE_ALL_BUTTON_ID}
              label={COPY.updateAll}
              {...outlineButton(t)}
              onClick={(_event, cx) =>
                startable.forEach((offer) => this.start(offer, cx as unknown as Cx))
              }
            />
          ) : null,
        )}
        {offers.map((offer) => this.renderOffer(offer))}
      </v_flex>
    );
  }

  private attentionPanel(
    offers: CliUpdate[],
    appReady: string,
    startable: CliUpdate[],
    height: number,
    t: ReturnType<typeof readTheme>,
  ): NativeElement {
    const foreground = t.foreground;
    const empty = offers.length === 0 && !appReady;
    const surface =
      t.popover === "#171717" ? AttentionUI.CLI_UPDATES_POPOVER__DARK_BACKGROUND_COLOR : t.popover;
    return (
      <v_flex
        id={ATTENTION__LIST_ID}
        h={height}
        w_full
        overflow_y_scrollbar
        p={AttentionUI.CLI_UPDATES_POPOVER__PADDING_PX}
        bg={surface}
        border_1
        border_color={t.border}
        rounded_md
        text_color={foreground}
        font_normal
        text_size={RosterUI.USAGE_ROSTER__TITLE_SIZE_PX}
        role="list"
        accessibility_label={COPY.popoverLabel}
        on_key_down={(event) => {
          if (event.key === "escape") closeOverlay(this.overlay);
        }}
      >
        {empty && sectionHeading(COPY.updating, t)}
        {Boolean(appReady) && this.renderAppUpdate(appReady, t)}
        {offers.length > 0 && this.offerSection(offers, appReady, startable, t)}
      </v_flex>
    );
  }

  render(): NativeElement {
    const offers = this.offers;
    const appReady = updates().app.ready;
    const empty = offers.length === 0 && !appReady;
    if (empty && !this.running) return this.dismissWhenEmpty();
    const startable = offers.filter((offer) => !this.states.has(offer.agent));
    return AgentsAndUpdatesDropdownMenu(this.overlay, offers, appReady ?? "", startable, (height) =>
      this.attentionPanel(offers, appReady ?? "", startable, height, readTheme()),
    );
  }
}
