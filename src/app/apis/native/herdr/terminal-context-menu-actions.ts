import { hc, panes, spaces, terminals, type PaneInfo, type TabInfo } from "herdr";
import { run } from "@/app/apis/native/herdr/core-routing";
import {
  CONTEXT_MENU__COMMAND_ID,
  CONTEXT_MENU__EXTERNAL_KEY,
} from "@/settings/ui-settings/context-menu";
import {
  CONTEXT_MENU__COPIED_CONTEXT_LINE_COUNT,
  CONTEXT_MENU__TERMINAL_BUFFER_LINE_COUNT,
} from "@/settings/system-settings/context-menu-policy";
import { buildBoundedSessionTranscript } from "@/app/apis/agents/transcript";
import type { MenuTarget, RowArgs } from "@/app/services/tabs/context-menu-types";
import {
  DEEPAI_CODE__APP_ID,
  DEEPAI_CODE__RECEIVER_LABEL,
} from "@/settings/definitions/deepai-code";
import { matchUnofficialApp } from "@/settings/definitions/unofficial-apps";

export type MenuTerminal = ReturnType<typeof terminals>[number];

function parentTerminal(
  terminal: MenuTerminal | undefined,
  all: MenuTerminal[],
): MenuTerminal | undefined {
  return terminal?.parent ? all.find((item) => item.address === terminal.parent) : undefined;
}

function paneTab(tabId: string | undefined): TabInfo | undefined {
  return spaces()
    .flatMap((space) => space.tabs ?? [])
    .find((item) => item.id === tabId);
}

function terminalFacts(id: string | undefined): {
  terminal: MenuTerminal | undefined;
  parent: MenuTerminal | undefined;
} {
  const all = terminals();
  const terminal = all.find((item) => item.address === id);
  return { terminal, parent: parentTerminal(terminal, all) };
}

function paneFacts(id: string | undefined): {
  pane: PaneInfo | undefined;
  paneCount: number;
  alone: boolean;
} {
  const pane = panes().find((item) => item.pane === id);
  const paneCount = pane ? panes().filter((item) => item.tab === pane.tab).length : 0;
  return { pane, paneCount, alone: Boolean(pane) && paneCount < 2 };
}

function activeStatus(status: string | null | undefined): boolean {
  return status === "working" || status === "blocked";
}

function isAgent(
  pane: PaneInfo | undefined,
  tab: TabInfo | undefined,
  terminal: MenuTerminal | undefined,
): boolean {
  return (
    Boolean(pane?.program?.agent) ||
    activeStatus(pane?.status) ||
    activeStatus(tab?.status) ||
    Boolean(terminal?.agent)
  );
}

export function paneMenuFacts(target: MenuTarget): {
  terminal: MenuTerminal | undefined;
  parent: MenuTerminal | undefined;
  toProgram: boolean;
  pane: PaneInfo | undefined;
  paneCount: number;
  alone: boolean;
  tab: TabInfo | undefined;
  isAgent: boolean;
} {
  const { terminal, parent } = terminalFacts(target.terminal);
  const { pane, paneCount, alone } = paneFacts(target.pane);
  const tab = paneTab(pane?.tab);
  return {
    terminal,
    parent,
    toProgram: terminal?.labels?.[CONTEXT_MENU__EXTERNAL_KEY.rightClickLabel] === "program",
    pane,
    paneCount,
    alone,
    tab,
    isAgent: isAgent(pane, tab, terminal),
  };
}

export function focusPane(pane: string | undefined): void {
  if (pane) run(CONTEXT_MENU__COMMAND_ID.paneFocus, { pane });
}

export function closeSplitPanes(tabId: string): void {
  const own = panes().filter((pane) => pane.tab === tabId);
  const keep = own.find((pane) => pane.focused) ?? own[0];
  for (const pane of own)
    if (pane !== keep) run(CONTEXT_MENU__COMMAND_ID.paneClose, { pane: pane.pane });
}

export function splitThenSwap(direction: "right" | "down", pane?: string): void {
  const target = pane ?? panes().find((item) => item.focused)?.pane;
  if (!target) return;
  focusPane(target);
  run(CONTEXT_MENU__COMMAND_ID.paneSplit, { direction, pane: target });
  run(CONTEXT_MENU__COMMAND_ID.paneSwap, { direction, pane: target });
}

export async function copyContext(terminal: string): Promise<string | null> {
  try {
    const result = await hc([
      "read",
      "--lines",
      String(CONTEXT_MENU__COPIED_CONTEXT_LINE_COUNT),
      terminal,
    ]);
    if (!result?.stdout) return null;
    return buildBoundedSessionTranscript(result.stdout) || null;
  } catch {
    return null;
  }
}

export async function readTerminalBuffer(terminal: string): Promise<string | null> {
  try {
    const result = await hc([
      "read",
      "--lines",
      String(CONTEXT_MENU__TERMINAL_BUFFER_LINE_COUNT),
      terminal,
    ]);
    return result?.code === 0 && result.stdout.trim() ? result.stdout : null;
  } catch {
    return null;
  }
}

export function writeTerminalInput(terminal: string, action: "clear" | "reset"): void {
  void hc(action === "clear" ? ["keys", terminal, "ctrl+l"] : ["send", terminal, "reset"]);
}

export function runPaneCommand(
  command: string,
  args: RowArgs | undefined,
  pane?: string,
  terminal?: string,
): void {
  if (pane || terminal) run(CONTEXT_MENU__COMMAND_ID.paneFocus, pane ? { pane } : { terminal });
  run(command, args);
}

export function splitPane(
  tabId: string | undefined,
  pane: string | undefined,
  args: RowArgs | undefined,
): void {
  if (tabId) run(CONTEXT_MENU__COMMAND_ID.tabSelect, { id: tabId });
  focusPane(pane);
  run(CONTEXT_MENU__COMMAND_ID.paneSplit, args);
}

export function swapPane(direction: string, pane?: string): void {
  focusPane(pane);
  run(CONTEXT_MENU__COMMAND_ID.paneSwap, { direction, ...(pane ? { pane } : {}) });
}

export function zoomPane(args: RowArgs | undefined, pane?: string): void {
  focusPane(pane);
  run(CONTEXT_MENU__COMMAND_ID.paneZoom, args);
}

function shellAddress(address: string): string {
  if (/^[a-zA-Z0-9_][a-zA-Z0-9_.:/-]*$/.test(address)) return address;
  return "'" + address.replaceAll("'", "'\\''") + "'";
}

export function hcSendCommand(terminal: string): string {
  return `Send: herdr-core send ${shellAddress(terminal)} "<message>"`;
}

function field(value: unknown, key: string): unknown {
  return value && typeof value === "object" && Object.hasOwn(value, key)
    ? Reflect.get(value, key)
    : undefined;
}

function option(tokens: unknown[], flags: string[]): unknown {
  for (let index = tokens.length - 1; index >= 0; index--) {
    const token = tokens[index];
    if (typeof token !== "string") continue;
    for (const flag of flags) {
      if (token === flag) return tokens[index + 1];
      if (token.startsWith(flag + "=")) return token.slice(flag.length + 1);
    }
  }
}

function cliName(tokens: unknown[]): string | undefined {
  const executable = tokens[0];
  if (typeof executable !== "string") return;
  if (executable !== "bun") return executable.split("/").at(-1);
  const script = tokens.find(
    (token, index) => index > 0 && typeof token === "string" && token.includes("/"),
  );
  return typeof script === "string" ? script.split("/").at(-1) : executable;
}

function runningArgv(terminal: MenuTerminal | undefined): unknown {
  return field(field(terminal, "foreground"), "argv") ?? field(terminal, "argv");
}

function isDeepaiCodeTerminal(terminal: MenuTerminal | undefined): boolean {
  return matchUnofficialApp(runningArgv(terminal))?.key === DEEPAI_CODE__APP_ID;
}

function terminalMetadata(terminal: MenuTerminal | undefined): string {
  if (isDeepaiCodeTerminal(terminal)) return "󰆍" + DEEPAI_CODE__RECEIVER_LABEL;
  const argv = runningArgv(terminal);
  const tokens: unknown[] = Array.isArray(argv) ? argv : [];
  const reportedCli = field(field(terminal, "status"), "app") ?? field(terminal, "app");
  const cli = reportedCli === "bun" ? cliName(tokens) : (reportedCli ?? cliName(tokens));
  const model = option(tokens, cli === "codex" ? ["--model", "-m"] : ["--model"]);
  const effort = option(tokens, ["--effort", "--thinking", "model_reasoning_effort"]);
  const provider = option(tokens, ["--provider"]);
  const modelName =
    typeof provider === "string" && typeof model === "string" && !model.startsWith(provider + "/")
      ? `${provider}/${model}`
      : model;
  return Object.entries({ "󰆍": cli, "󰚩 ": modelName, "󰉿": effort })
    .flatMap(([icon, value]) =>
      typeof value === "string" && /^[\w][\w./:+@-]*$/.test(value) ? [icon + value] : [],
    )
    .join("•");
}

export function hcSendCommands(terminal: string, replyTerminal?: string): string {
  const lines = [hcSendCommand(terminal)];
  const receiver = terminals().find((item) => item.address === terminal);
  if (replyTerminal && replyTerminal !== terminal) {
    const reply = isDeepaiCodeTerminal(receiver)
      ? "Reply (run this command yourself when done)"
      : "Reply";
    lines.push(`${reply}: herdr-core send ${shellAddress(replyTerminal)} "<reply>"`);
  } else if (isDeepaiCodeTerminal(receiver)) {
    lines.push(
      `Note: it will not reply by itself. For a reply, use "Copy HC Send + Reply Commands", or check herdr-core read ${shellAddress(terminal)}`,
    );
  }
  const metadata = terminalMetadata(receiver);
  if (metadata) lines.push(`Receiver: ${metadata}`);
  return lines.join("\n");
}
