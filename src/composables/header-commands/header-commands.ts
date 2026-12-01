import type { AsyncContext } from "gpui-kit";
import { nextCommand } from "herdr";
import { openNewTabInActiveSpace } from "../../services/tabs/new-tab.js";

export type HeaderCommandHandlers = {
  toggleAgentSettings(cx: AsyncContext): void;
  requestSidebarToggle(): void;
  requestPanelToggle(): void;
};

export function listenForHeaderCommands(cx: AsyncContext, handlers: HeaderCommandHandlers): void {
  cx.spawn(async (taskCx) => {
    for (;;) {
      const command = await nextCommand();
      if (command === "new-tab") {
        openNewTabInActiveSpace();
        continue;
      }
      if (command === "agent-settings") {
        handlers.toggleAgentSettings(taskCx);
        continue;
      }
      if (command === "toggle-sidebar") handlers.requestSidebarToggle();
      if (command === "toggle-panel") handlers.requestPanelToggle();
      if (command === "toggle-sidebar" || command === "toggle-panel") taskCx.notify();
    }
  });
}
