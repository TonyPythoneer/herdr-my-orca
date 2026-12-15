import { closeOverlay, updates } from "herdr";
import { run } from "@/app/apis/native/herdr/core-routing";
import AppUpdatePopoverView from "@/app/components/footer/attention/AppUpdatePopoverView.herdr";

export {
  ATTENTION_COPY,
  attentionLabel,
  outlineButtonProps,
} from "@/app/components/footer/attention/attention-copy";

export class AppUpdatePopover {
  active = true;

  constructor(readonly overlay: string) {}

  close(): void {
    this.active = false;
  }

  render() {
    return AppUpdatePopoverView({ popover: this });
  }

  scheduleDismissWhenEmpty(): void {
    void Promise.resolve().then(() => {
      if (!this.active || updates().app.ready) return;
      this.close();
      closeOverlay(this.overlay);
    });
  }

  dismissApp(): void {
    closeOverlay(this.overlay);
    run("app.settings", { section: "updates" });
  }
}
