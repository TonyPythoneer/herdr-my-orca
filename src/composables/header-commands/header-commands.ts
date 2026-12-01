import type { AsyncContext } from "gpui-kit";
import { nextCommand } from "herdr";
import { openNewTabInActiveSpace } from "../../services/tabs/new-tab.js";

export type HeaderCommandHandlers = {
  toggleAgentSettings(cx: AsyncContext): void;
  requestSidebarToggle(): void;
  requestRightSidebarToggle(): void;
};

export function listenForHeaderCommands(
  cx: AsyncContext,
  handlers: HeaderCommandHandlers,
): () => void {
  let active = true;
  cx.spawn(async (taskCx) => {
    while (active) {
      const command = await nextCommand();
      if (!active) return;
      if (command === "new-tab") {
        openNewTabInActiveSpace();
        continue;
      }
      if (command === "agent-settings") {
        handlers.toggleAgentSettings(taskCx);
        continue;
      }
      if (command === "toggle-sidebar") handlers.requestSidebarToggle();
      if (command === "toggle-panel") handlers.requestRightSidebarToggle();
      if (command === "toggle-sidebar" || command === "toggle-panel") taskCx.notify();
    }
  });
  return () => {
    active = false;
  };
}
