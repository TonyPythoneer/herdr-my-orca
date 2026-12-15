import type { AsyncContext } from "gpui-kit";
import { notify } from "herdr";
import { MOD__SPLIT_MENU_ID } from "@/settings/definitions/mod-ids";
import { nextCommand, openOverlay } from "@/app/apis/native/herdr/core-routing";
import { openNewTabInActiveSpace } from "@/app/services/tabs/new-tab";
import { goToFreebuff, importFreebuffFromClipboard } from "@/app/services/usage/freebuff-import";
import { resolveFreebuffShown } from "@/app/services/usage/freebuff-palette";

export type HeaderCommandHandlers = {
  toggleAgentSettings(cx: AsyncContext): void;
  requestSidebarToggle(): void;
  requestRightSidebarToggle(): void;
  commands?: ReadonlyMap<string, () => void>;
};

const registeredCommands = new Map<string, () => void>();

export function registerHeaderCommand(command: string, handler: () => void): () => void {
  const previous = registeredCommands.get(command);
  registeredCommands.set(command, handler);
  return () => {
    if (registeredCommands.get(command) !== handler) return;
    if (previous) registeredCommands.set(command, previous);
    else registeredCommands.delete(command);
  };
}

function runFreebuffCommand(cx: AsyncContext, run: (cx: AsyncContext) => void): void {
  void resolveFreebuffShown().then((shown) => {
    if (!shown) {
      notify({
        title: "FreeBuff is unavailable",
        body: "Install FreeBuff and enable it in Agents settings, then try again.",
        level: "warning",
      });
      return;
    }
    run(cx);
  });
}

const freebuffCommands = new Map<string, (cx: AsyncContext) => void>([
  ["freebuff-go-to", (cx) => runFreebuffCommand(cx, (commandCx) => goToFreebuff(commandCx))],
  [
    "freebuff-import-from-clipboard",
    (cx) => runFreebuffCommand(cx, (commandCx) => void importFreebuffFromClipboard(commandCx)),
  ],
]);

function dispatchHeaderCommand(
  command: string,
  cx: AsyncContext,
  handlers: HeaderCommandHandlers,
): void {
  if (command === "split-menu") {
    openOverlay({ mod: MOD__SPLIT_MENU_ID });
    return;
  }
  if (command === "new-tab") {
    openNewTabInActiveSpace();
    return;
  }
  if (command === "agent-settings") {
    handlers.toggleAgentSettings(cx);
    return;
  }
  const freebuff = freebuffCommands.get(command);
  if (freebuff) {
    freebuff(cx);
    return;
  }
  const extension = handlers.commands?.get(command) ?? registeredCommands.get(command);
  if (extension) {
    extension();
    return;
  }
  if (command === "toggle-sidebar") handlers.requestSidebarToggle();
  if (command === "toggle-panel") handlers.requestRightSidebarToggle();
  if (command === "toggle-sidebar" || command === "toggle-panel") cx.notify();
}

export function listenForHeaderCommands(
  cx: AsyncContext,
  handlers: HeaderCommandHandlers,
): () => void {
  let active = true;
  cx.spawn(async (taskCx) => {
    while (active) {
      const command = await nextCommand();
      if (!active) return;
      dispatchHeaderCommand(command, taskCx, handlers);
    }
  });
  return () => {
    active = false;
  };
}
