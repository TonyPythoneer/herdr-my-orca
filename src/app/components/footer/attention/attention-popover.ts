import { closeOverlay, updates } from "herdr";
import { openOverlay, run } from "@/app/apis/native/herdr/core-routing";
import {
  MOD__BOTTOM_ATTENTION_ID,
  MOD__BOTTOM_STATUS_BAR_ID,
} from "@/settings/definitions/mod-ids";
import { cliUpdatesState, failedCliUpdatesState } from "@/app/stores/usage/bottom-status-bar-state";
import { updateCli, type CliUpdate } from "@/app/services/system/cli-updates";
import type { Cx } from "@/app/apis/native/herdr/follow-terminal";
import {
  ATTENTION_COPY,
  isManualCommand,
  type CliUpdateState,
} from "@/app/components/footer/attention/attention-copy";
import CliUpdatesPopoverView from "@/app/components/footer/attention/CliUpdatesPopoverView.herdr";

export {
  ATTENTION_COPY,
  FAILED_KEY,
  attentionLabel,
  outlineButtonProps,
  updateButtonLabel,
  type CliUpdateState,
} from "@/app/components/footer/attention/attention-copy";

const COPY = ATTENTION_COPY;

export class CliUpdatesPopover {
  active = true;
  errors = new Map<CliUpdate["agent"], string>();
  states = new Map<CliUpdate["agent"], CliUpdateState>();
  commands = new Map<CliUpdate["agent"], string>();
  copyStatus = "";
  running: CliUpdate["agent"] | null = null;
  private queue: CliUpdate[] = [];

  constructor(readonly overlay: string) {}

  get offers(): CliUpdate[] {
    return cliUpdatesState.get();
  }

  close(): void {
    this.active = false;
  }

  start(offer: CliUpdate, cx: Cx): void {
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

        const failed = new Set(failedCliUpdatesState.get());
        failed.delete(offer.agent);
        failedCliUpdatesState.set([...failed]);
      } else if (result) {
        this.errors.set(offer.agent, result);
        this.states.set(offer.agent, "failed");
        const failed = new Set(failedCliUpdatesState.get());
        failed.add(offer.agent);
        failedCliUpdatesState.set([...failed]);
      } else {
        this.states.delete(offer.agent);
        this.errors.delete(offer.agent);
        const failed = new Set(failedCliUpdatesState.get());
        failed.delete(offer.agent);
        failedCliUpdatesState.set([...failed]);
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

  openFailure(offer: CliUpdate): void {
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

  copyManualCommand(
    command: string,
    cx: { write_to_clipboard(text: string): void; notify(): void },
  ): void {
    try {
      cx.write_to_clipboard(command);
      this.copyStatus = COPY.copied;
    } catch {
      this.copyStatus = COPY.copyFailed;
    }
    cx.notify();
  }

  render() {
    return CliUpdatesPopoverView({ popover: this });
  }

  scheduleDismissWhenEmpty(): void {
    void Promise.resolve().then(() => {
      if (!this.active || this.running || this.offers.length || updates().app.ready) return;
      this.close();
      closeOverlay(this.overlay);
    });
  }

  dismissApp(): void {
    closeOverlay(this.overlay);
    run("app.settings", { section: "updates" });
  }

  startable(offers: CliUpdate[]): CliUpdate[] {
    return offers.filter((offer) => !this.states.has(offer.agent));
  }
}
