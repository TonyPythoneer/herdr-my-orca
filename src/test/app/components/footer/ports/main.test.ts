import { PORTS__SCAN_SHARED_KEY } from "@/settings/system-settings/ports";
import { APP_PREFIX } from "@/settings/definitions/app";
import {
  BOTTOM_PORTS__PORTS_LIST_ID,
  BOTTOM_PORTS__PORTS_POPOVER_ID,
} from "@/settings/definitions/ui-ids/bottom-ports-ids";
import { afterEach, it, test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { duplicateRecordedIds } from "@/test/app/components/recorded-ids";
import type { AsyncContext, Context } from "@/test/stubs/gpui-kit";
import type { OverlaySpec } from "@/test/stubs/herdr";
import PortsButton from "@/app/components/footer/ports/PortsButton.herdr";
import PortsPanel from "@/app/components/footer/ports/PortsPanel.herdr";
import PortsTrigger from "@/app/components/footer/ports/PortsTrigger.herdr";
import { canStopPort, type Port } from "@/app/services/workspace/ports";
import { fillPortsCopy, PORTS_COPY } from "@/app/components/footer/ports/ports-copy";

const copyCases = [
  ["title", "Ports"],
  ["close", "Close"],
  ["unnamedWorkspace", "Workspace"],
  ["accessibleCount", "Ports, {{count}} workspace ports"],
  ["accessibleCountOne", "Ports, {{count}} workspace port"],
  ["tooltipCount", "Ports — {{count}} workspace ports"],
  ["tooltipCountOne", "Ports — {{count}} workspace port"],
  ["tooltipExternal", "Ports — {{count}} workspace ports · {{externalCount}} external"],
  ["tooltipExternalOne", "Ports — {{count}} workspace port · {{externalCount}} external"],
  ["panelCount", "{{value0}} workspace · {{value1}} external"],
  ["externalPorts", "External Ports"],
  ["scanning", "Scanning for workspace ports..."],
  ["noWorkspacePorts", "No workspace ports detected"],
  ["noExternalPorts", "No external ports detected"],
  ["scanUnavailable", "Port scan unavailable on {{value0}}: {{value1}}"],
  ["unknownProcess", "Unknown process"],
  ["openInBrowser", "Open in Browser"],
  ["copy", "Copy {{value0}}"],
  ["goToWorktree", "Go to Worktree"],
  ["stopProcess", "Stop Process"],
] as const;

test.each(copyCases)("ports copy %s matches Orca", (key, expected) => {
  assert.equal(PORTS_COPY[key], expected);
});

test.each([
  [PORTS_COPY.accessibleCountOne, { count: 1 }, "Ports, 1 workspace port"],
  [PORTS_COPY.tooltipCount, { count: 5 }, "Ports — 5 workspace ports"],
  [
    PORTS_COPY.tooltipExternalOne,
    { count: 1, externalCount: 2 },
    "Ports — 1 workspace port · 2 external",
  ],
  [PORTS_COPY.copy, { value0: "localhost:5173" }, "Copy localhost:5173"],
] as const)("ports copy substitution %s", (template, values, expected) => {
  assert.equal(fillPortsCopy(template, values), expected);
});

type Call = [string, unknown[]];
type Node = { name: string; args: unknown[]; calls: Call[] };
type Host = typeof globalThis & {
  __herdrChecking?: () => boolean;
  __herdrExec?: (command: string, args?: string[]) => Promise<{ code: number; stdout?: string }>;
  __herdrShared?: (key: string) => unknown;
  __herdrSetShared?: (key: string, value: unknown) => void;
  __herdrProps?: () => unknown;
  __herdrSpaces?: () => unknown[];
  __herdrPanes?: () => Array<{ tab?: string | null; cwd?: string | null }>;
  __herdrOpenOverlay?: (spec: OverlaySpec) => string;
  __herdrCloseOverlay?: (id?: string) => void;
  __herdrNotify?: (message: unknown) => void;
  __herdrRun?: (...args: unknown[]) => void;
  __herdrWindow?: () => { platform: "linux" | "macos" | "windows" } | null;
  __herdrSettings?: () => Record<string, unknown> | null;
  __herdrTheme?: () => Record<string, string> | null | undefined;
  __herdrNextCommand?: () => Promise<string>;
};

const { elements, host } = vi.hoisted(() => {
  const host: Host = globalThis;
  const elements: { created: Node[]; copied: string[] } = { created: [], copied: [] };
  return { elements, host };
});

function isNode(value: unknown): value is Node {
  return typeof value === "object" && value !== null && "calls" in value;
}

function asNode(value: unknown): Node {
  if (isNode(value)) return value;
  throw new TypeError("expected a builder node");
}

function isCallback(value: unknown): value is (...args: unknown[]) => unknown {
  return typeof value === "function";
}

function builder(name: string, ...args: unknown[]): Node {
  const node: Node = { name, args, calls: [] };
  const proxy = new Proxy(node, {
    get(target, key: string | symbol) {
      if (typeof key === "symbol" || key === "toJSON") return undefined;
      if (key in target) return Reflect.get(target, key);
      return (...values: unknown[]) => {
        if (key === "when") {
          if (values[0] && isCallback(values[1])) values[1](proxy);
        } else if (key === "hover") {
          if (isCallback(values[0])) values[0](builder("hover"));
        } else {
          target.calls.push([key, values]);
        }
        return proxy;
      };
    },
  });
  elements.created.push(proxy);
  return proxy;
}

vi.mock("@/test/stubs/gpui-kit.ts", () => ({
  View: class {},
  div: () => builder("div"),
  PathBuilder: { fill: () => ({ add_polygon: (points: unknown) => ({ build: () => points }) }) },
  svg: (path: string) => builder("svg", path),
}));
vi.mock("@/test/stubs/gpui-base.ts", () => ({
  Button: { new: (id: string) => builder("Button", id).id(id) },
  HoverCard: { new: (id: string) => builder("HoverCard", id) },
  h_flex: () => builder("h_flex"),
  v_flex: () => builder("v_flex"),
}));
vi.mock("@/test/stubs/herdr.ts", () => ({
  checking: () => host.__herdrChecking?.() ?? true,
  closeOverlay: (id?: string) => host.__herdrCloseOverlay?.(id) ?? null,
  exec: (command: string, args: string[] = []) =>
    host.__herdrExec?.(command, args) ?? Promise.resolve({ code: 0, stdout: "" }),
  nextCommand: () => host.__herdrNextCommand?.() ?? new Promise<string>(() => {}),
  notify: (message: unknown) => host.__herdrNotify?.(message) ?? "notification-test",
  openOverlay: (spec: OverlaySpec) => host.__herdrOpenOverlay?.(spec) ?? "overlay-test",
  panes: () => host.__herdrPanes?.() ?? [],
  props: () => host.__herdrProps?.(),
  run: (...args: unknown[]) => host.__herdrRun?.(...args) ?? null,
  setShared: (key: string, value: unknown) => host.__herdrSetShared?.(key, value) ?? null,
  layout: () => null,
  settings: () => (host.__herdrSettings ? host.__herdrSettings() : {}),
  shared: (key: string) =>
    key === "projects.catalog.v1"
      ? [{ folder: "/repo/alpha", machine: null }]
      : host.__herdrShared?.(key),
  spaces: () => host.__herdrSpaces?.() ?? [],
  theme: () =>
    host.__herdrTheme
      ? host.__herdrTheme()
      : {
          surface: "#111111",
          border: "#222222",
          hover: "#333333",
          muted: "#444444",
          foreground: "#555555",
          raised: "#666666",
          dim: "#777777",
          popover: "#888888",
          background: "#999999",
        },
  window: () => (host.__herdrWindow ? host.__herdrWindow() : { platform: "linux" }),
}));
vi.mock("@/app/apis/system/clipboard.ts", () => ({
  copyText: (value: string) => elements.copied.push(value),
}));
vi.mock("@/app/components/button.tsx", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/app/components/button")>()),
  OButton: ({
    id,
    label,
    icon,
    onClick: onActivate,
  }: {
    id: string;
    label: string;
    icon: unknown;
    onActivate: (...args: unknown[]) => void;
  }) => {
    const node = builder("button");
    node.calls.push(
      ["id", [id]],
      ["accessibility_label", [label]],
      ["on_click", [onActivate]],
      ["child", [icon]],
    );
    return node;
  },
}));

function allNodes(root: object): Node[] {
  const found: Node[] = [];
  const seen = new Set<object>();
  const visit = (node: unknown) => {
    if (!isNode(node) || seen.has(node)) return;
    seen.add(node);
    found.push(node);
    for (const [name, args] of node.calls) {
      if (name === "child") visit(args[0]);
      if (name === "children" && Array.isArray(args[0])) args[0].forEach(visit);
      if (name === "trigger" || name === "content") visit(args[0]);
    }
  };
  visit(root);
  return found;
}

function callsOf(node: object): Call[] {
  return asNode(node).calls;
}

function callback(node: object, name: string): ((...args: unknown[]) => unknown) | undefined {
  const value = callsOf(node).find(([method]) => method === name)?.[1][0];
  return isCallback(value) ? value : undefined;
}

function nodeById(root: object, id: string): Node | undefined {
  return allNodes(root).find((node) =>
    node.calls.some(([name, args]) => name === "id" && args[0] === id),
  );
}

function textIn(root: object): string[] {
  const values: string[] = [];
  for (const node of allNodes(root)) {
    if (node.name === "svg") values.push(String(node.args[0]));
    for (const [name, args] of node.calls)
      if (name === "child" && typeof args[0] === "string") values.push(args[0]);
  }
  return values;
}

const calls: unknown[][] = [];
const notices: unknown[] = [];
const overlays: OverlaySpec[] = [];
const closedOverlays: (string | undefined)[] = [];
const sharedWrites: [string, unknown][] = [];
const commands: [string, string[]][] = [];
const focusState = { focused: false };
const emptyContext = {} as Context;
const ports = () => new PortsButton();

const renderPanel = (instance: ReturnType<typeof ports>) =>
  PortsPanel({ model: instance.panelModel() });

const renderButton = (instance: ReturnType<typeof ports>) =>
  PortsTrigger({ model: instance.triggerModel() });

function context(): AsyncContext {
  return {
    notify: () => {
      calls.push(["notify"]);
    },
    stop_propagation: () => calls.push(["stop_propagation"]),
    timer: {
      every: (ms: number, handler: (cx: AsyncContext) => void) => {
        calls.push(["every", ms, handler]);
      },
    },
    focus_handle: () => ({
      focus: () => calls.push(["focus"]),
      is_focused: () => focusState.focused,
      release: () => true,
    }),
    spawn: (job: (cx: AsyncContext) => unknown) => {
      calls.push(["spawn"]);
      void job(context());
    },
  } as AsyncContext;
}

function port(overrides: Partial<Port> = {}): Port {
  return {
    id: "localhost:5173:42",
    pid: 42,
    processName: "node",
    bindHost: "*",
    connectHost: "localhost",
    port: 5173,
    protocol: "http",
    kind: "workspace",
    owner: { spaceId: "space-a", displayName: "Alpha" },
    ...overrides,
  };
}

afterEach(() => {
  for (const key of [
    "__herdrChecking",
    "__herdrExec",
    "__herdrShared",
    "__herdrSetShared",
    "__herdrProps",
    "__herdrSpaces",
    "__herdrPanes",
    "__herdrOpenOverlay",
    "__herdrCloseOverlay",
    "__herdrNotify",
    "__herdrRun",
    "__herdrWindow",
    "__herdrSettings",
    "__herdrTheme",
    "__herdrNextCommand",
    "__clipboard_write_text",
  ] as const)
    Reflect.deleteProperty(host, key);
  Reflect.deleteProperty(globalThis, "window");
  Reflect.deleteProperty(globalThis, "localStorage");
  elements.created.length = 0;
  elements.copied.length = 0;
  focusState.focused = false;
  calls.length = 0;
  notices.length = 0;
  overlays.length = 0;
  closedOverlays.length = 0;
  sharedWrites.length = 0;
  commands.length = 0;
});

function configureHost(): void {
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { paint_path: () => builder("path") },
  });
  host.__herdrChecking = () => true;
  host.__herdrProps = () => ({ panel: true, overlay: "overlay-a", anchor: { x: 12, bottom: 700 } });
  host.__herdrShared = () => undefined;
  host.__herdrSetShared = (key, value) => sharedWrites.push([key, value]);
  host.__herdrExec = async (command, args = []) => {
    commands.push([command, args]);
    return { code: 0, stdout: "" };
  };
  host.__herdrSpaces = () => [
    { id: "space-a", name: "Alpha", folder: "/repo/alpha", machine: null, tabs: [] },
  ];
  host.__herdrPanes = () => [];
  host.__herdrOpenOverlay = (spec) => {
    overlays.push(spec);
    return "overlay-next";
  };
  host.__herdrCloseOverlay = (id) => closedOverlays.push(id);
  host.__herdrNotify = (value) => notices.push(value);
  host.__herdrRun = (...args) => calls.push(args);
  host.__herdrWindow = () => ({ platform: "linux" });
  host.__herdrSettings = () => ({ font_family: "Mono" });
}

function configureFreshOwner(spaceId = "space-a"): void {
  host.__herdrSpaces = () => [
    { id: spaceId, name: "Alpha", folder: "/repo/alpha", machine: null, tabs: [] },
  ];
  let listening = true;
  host.__herdrExec = async (command, args = []) => {
    commands.push([command, args]);
    if (command === "/bin/kill") {
      listening = false;
      return { code: 0, stdout: "" };
    }
    if (command === "lsof" && args.includes("-Fpcn"))
      return { code: 0, stdout: listening ? "p42\ncnode\nn*:5173\n" : "" };
    if (command === "lsof" && args.includes("-d"))
      return { code: 0, stdout: "p42\nn/repo/alpha\n" };
    return { code: 0, stdout: "" };
  };
}

function clickPortAction(
  instance: ReturnType<typeof ports>,
  target: Port,
  action: "open" | "copy",
  cx = emptyContext,
): void {
  instance.scanned = [target];
  instance.hoveredPortId = target.id;
  const panel = renderPanel(instance);
  assert.deepEqual(duplicateRecordedIds(panel), []);
  assert.deepEqual(duplicateRecordedIds(panel), []);
  const prefix = action === "open" ? "open-port-button" : "copy-port-address-button";
  callback(nodeById(panel, `bottom-ports--${prefix}-${target.id}`)!, "on_click")?.({}, cx);
}

it("uses a fresh cache during checking and drops stale or unreadable timestamps", () => {
  configureHost();
  const current = port();
  const instance = ports();
  host.__herdrShared = () => ({ at: Date.now() - 100, ports: [current] });
  instance.init(undefined, context());
  assert.deepEqual(instance.ports, [current]);
  assert.equal(commands.length, 0);

  for (const cache of [
    { at: Date.now() - 31_000, ports: [current] },
    { at: "now", ports: [current] },
    null,
  ]) {
    host.__herdrShared = () => cache;
    const next = ports();
    next.init(undefined, context());
    assert.deepEqual(next.ports, []);
  }
});

it("hands a fresh cache with malformed port entries to the first render unchanged", () => {
  configureHost();
  const current = port();
  const malformed = [
    { ...current, id: 1 },
    { ...current, port: "5173" },
    { ...current, pid: "42" },
    { ...current, processName: 3 },
    { ...current, bindHost: 1 },
    { ...current, connectHost: 1 },
    { ...current, kind: "bogus" },
    { ...current, protocol: "ftp" },
    { ...current, owner: "Alpha" },
    { ...current, owner: { spaceId: "space-a" } },
    null,
  ];
  for (const entry of malformed) {
    host.__herdrShared = () => ({ at: Date.now(), ports: [entry] });
    const next = ports();
    next.init(undefined, context());
    assert.deepEqual(next.ports, [entry]);
    assert.equal(next.ports[0], entry);
  }
  const unattributed = port({ pid: null, processName: null, owner: undefined });
  host.__herdrShared = () => ({ at: Date.now(), ports: [unattributed] });
  const kept = ports();
  kept.init(undefined, context());
  assert.deepEqual(kept.ports, [unattributed]);
});

it("initializes panel views without timers or command listeners and the status button with both", async () => {
  configureHost();
  const panel = ports();
  panel.init(undefined, context());
  assert.equal(
    calls.some(([kind]) => kind === "every"),
    false,
  );
  assert.equal(
    calls.some(([kind]) => kind === "spawn"),
    false,
  );

  calls.length = 0;
  host.__herdrProps = () => ({ panel: false });
  host.__herdrChecking = () => false;
  const button = ports();
  button.init(undefined, context());
  assert.ok(calls.some(([kind, duration]) => kind === "every" && duration === 30_000));
  assert.ok(calls.some(([kind]) => kind === "spawn"));
  const tick = calls.find(([kind]) => kind === "every")?.[2];
  if (isCallback(tick)) tick(context());
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(button.isPanel(), false);
});

it("accepts missing props and runs its init refresh before returning for a non-checking panel", async () => {
  configureHost();
  host.__herdrProps = () => null;
  assert.equal(ports().isPanel(), false);
  host.__herdrChecking = () => false;
  host.__herdrProps = () => ({ panel: true });
  const instance = ports();
  instance.init(undefined, context());
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(commands.length, 1);
  assert.equal(
    calls.some(([kind]) => kind === "every"),
    false,
  );
});

it("handles open, refresh and unknown commands from Herdr's view command stream", async () => {
  configureHost();
  host.__herdrChecking = () => false;
  host.__herdrProps = () => ({ panel: false });
  let index = 0;
  const queue = ["unknown", "open", "refresh"];
  host.__herdrNextCommand = async () => queue[index++] ?? new Promise<string>(() => {});
  const instance = ports();
  instance.init(undefined, context());
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(overlays.length, 1);
  assert.equal(commands.length, 2);
});

it("refreshes once while a scan is in flight and skips the cwd query when no process is listening", async () => {
  configureHost();
  let finish!: (value: { code: number; stdout: string }) => void;
  host.__herdrExec = async (command, args = []) => {
    commands.push([command, args]);
    return new Promise((resolve) => {
      finish = resolve;
    });
  };
  const instance = ports();
  const cx = context();
  const pending = instance.refresh(cx);
  await instance.refresh(cx);
  assert.equal(commands.length, 1);
  finish({ code: 0, stdout: "" });
  await pending;
  assert.deepEqual(instance.ports, []);
  assert.equal(instance.scanning, false);
  assert.equal(commands.length, 1);
  assert.equal(sharedWrites.length, 1);
});

it("queries cwd for listening PIDs, assigns workspace ports, and writes cache only when the signature changes", async () => {
  configureHost();
  const outputByArgs = new Map<string, string>([
    ["-O -nP -iTCP -sTCP:LISTEN -Fpcn", "p42\ncnode\nn*:5173\np99\ncvite\nn127.0.0.1:8080"],
    ["-O -a -p 42,99 -d cwd -Fn", "p42\nn/repo/alpha\np99\n/tmp/external"],
  ]);
  host.__herdrExec = async (command, args = []) => {
    commands.push([command, args]);
    return { code: 0, stdout: outputByArgs.get(args.join(" ")) ?? "" };
  };
  const instance = ports();
  await instance.refresh(context());
  assert.equal(commands.length, 2);
  assert.equal(instance.ports[0].kind, "workspace");
  assert.equal(instance.ports[1].kind, "external");
  assert.equal(sharedWrites.length, 1);
  await instance.refresh(context());
  assert.equal(sharedWrites.length, 1);
  assert.equal(calls.filter(([kind]) => kind === "notify").length, 4);
});

it("shows scan failures, clears the scanning flag and notifies after the rejected host command", async () => {
  configureHost();
  host.__herdrExec = async () => {
    throw new Error("lsof unavailable");
  };
  const instance = ports();
  await instance.refresh(context());
  assert.equal(instance.scanning, false);
  assert.equal(instance.scanError, "lsof unavailable");
  assert.equal(calls.filter(([kind]) => kind === "notify").length, 2);
});

it("keeps the last good ports visible and suppresses failure copy after a failed refresh", async () => {
  configureHost();
  configureFreshOwner();
  const instance = ports();
  await instance.refresh(context());
  assert.equal(instance.ports.length, 1);
  host.__herdrExec = async () => {
    throw new Error("lsof unavailable");
  };
  await instance.refresh(context());
  const panel = textIn(renderPanel(instance)).join(" ");
  assert.equal(instance.ports.length, 1);
  assert.match(panel, /5173/);
  assert.doesNotMatch(panel, /Port scan unavailable/);
});

it("renders accessible status and workspace/external sections with row actions", async () => {
  configureHost();
  const instance = ports();
  instance.scanned = [
    port(),
    port({
      id: "localhost:3000:43",
      pid: 43,
      processName: "vite",
      port: 3000,
      owner: { spaceId: "space-b", displayName: "Beta" },
    }),
    port({
      id: "remote:8080:99",
      pid: null,
      processName: null,
      port: 8080,
      connectHost: "remote",
      kind: "external",
      owner: undefined,
    }),
  ];
  instance.externalOpen = true;
  instance.hoveredPortId = instance.scanned[0].id;
  const panel = renderPanel(instance);
  const text = textIn(panel).join(" ");
  assert.match(text, /Alpha/);
  assert.match(text, /Beta/);
  assert.match(text, /5173/);
  assert.match(text, /External Ports/);
  assert.match(text, /Unknown process/);
  assert.ok(nodeById(panel, "ports--port-list-item-localhost:5173:42"));
  assert.ok(nodeById(panel, "bottom-ports--open-port-button-localhost:5173:42"));
  assert.ok(nodeById(panel, "bottom-ports--copy-port-address-button-localhost:5173:42"));
  assert.ok(nodeById(panel, "bottom-ports--stop-port-process-button-localhost:5173:42"));
  assert.ok(nodeById(panel, "ports--port-list-item-remote:8080:99"));
  const secondGroupAction = nodeById(panel, "bottom-ports--go-to-worktree-button-space-b");
  callback(secondGroupAction!, "on_click")?.();
  assert.deepEqual(calls.slice(-2), [["space.select", { id: "space-b" }], ["focus"]]);
  callback(nodeById(panel, "bottom-ports--open-port-button-localhost:5173:42")!, "on_click")?.();
  callback(
    nodeById(panel, "bottom-ports--copy-port-address-button-localhost:5173:42")!,
    "on_click",
  )?.({}, emptyContext);
  callback(
    nodeById(panel, "bottom-ports--stop-port-process-button-localhost:5173:42")!,
    "on_click",
  )?.({}, context());
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(elements.copied, ["localhost:5173"]);
  const priorNotifyCount = calls.filter(([kind]) => kind === "notify").length;
  const hover = callback(nodeById(panel, "ports--port-list-item-localhost:5173:42")!, "on_hover");
  instance.hoveredPortId = null;
  hover?.(true, context());
  assert.equal(instance.hoveredPortId, "localhost:5173:42");
  hover?.(false, context());
  assert.equal(instance.hoveredPortId, null);
  assert.equal(calls.filter(([kind]) => kind === "notify").length - priorNotifyCount, 2);
  callback(nodeById(panel, "ports--external-ports-collapsible-trigger")!, "on_click")?.(
    {},
    context(),
  );
  assert.equal(instance.externalOpen, false);
  assert.equal(overlays.length, 0);
  callback(nodeById(panel, "bottom-ports--close-button")!, "on_click")?.();
  assert.ok(closedOverlays.includes("overlay-a"));
});

it("shows the empty external section and preserves non-hex theme border colors", () => {
  configureHost();
  host.__herdrTheme = () => ({
    surface: "#111111",
    border: "var(--border)",
    hover: "#333333",
    muted: "#444444",
    foreground: "#555555",
    raised: "#666666",
    dim: "#777777",
    popover: "#888888",
    background: "#999999",
  });
  const instance = ports();
  instance.scanned = [port()];
  instance.externalOpen = true;
  const panel = renderPanel(instance);
  assert.match(textIn(panel).join(" "), /No external ports detected/);
  assert.ok(
    elements.created.some((node) =>
      node.calls.some(([name, args]) => name === "border_color" && args[0] === "var(--border)"),
    ),
  );
});

it("gives the scrolling port list a stable id so GPUI keeps its scroll offset", () => {
  configureHost();
  host.__herdrProps = () => ({ panel: true });
  const instance = ports();
  instance.scanned = [port()];
  const list = nodeById(renderPanel(instance), "bottom-ports--ports-list")!;
  assert.ok(callsOf(list).some(([name]) => name === "overflow_y_scrollbar"));
  assert.ok(callsOf(list).some(([name, args]) => name === "h" && args[0] === 114));
});

it("sizes the list for external rows over an empty workspace", () => {
  configureHost();
  host.__herdrProps = () => ({ panel: true });
  const instance = ports();
  instance.scanned = [port({ kind: "external", owner: undefined })];
  instance.externalOpen = true;
  const panel = renderPanel(instance);
  const list = nodeById(panel, "bottom-ports--ports-list")!;
  assert.ok(callsOf(list).some(([name, args]) => name === "h" && args[0] === 123));
  assert.match(textIn(panel).join(" "), /No workspace ports detected/);
});

it("keeps the ports button at the shared control height", () => {
  configureHost();
  host.__herdrProps = () => ({ panel: false });
  const instance = ports();
  instance.scanned = [port()];
  const button = nodeById(renderButton(instance), "bottom-ports--ports-button")!;
  assert.ok(callsOf(button).some(([name, args]) => name === "h" && args[0] === 18));
  assert.ok(callsOf(button).some(([name]) => name === "items_center"));
});

it("makes the external ports disclosure keyboard accessible", () => {
  configureHost();
  host.__herdrProps = () => ({ panel: true });
  const instance = ports();
  instance.scanned = [port()];
  const trigger = nodeById(renderPanel(instance), "ports--external-ports-collapsible-trigger")!;
  assert.ok(
    callsOf(trigger).some(
      ([name, args]) => name === "accessibility_label" && args[0] === "External Ports",
    ),
  );
  assert.ok(callsOf(trigger).some(([name, args]) => name === "tab_index" && args[0] === 0));
  callback(trigger, "on_key_down")?.({ key: "space" }, context());
  assert.equal(instance.externalOpen, true);
  assert.deepEqual(calls.at(-1), ["stop_propagation"]);
  callback(trigger, "on_key_down")?.({ key: "enter" }, context());
  assert.equal(instance.externalOpen, false);
});

it("renders scan errors, active scans and a settled empty result", () => {
  configureHost();
  const instance = ports();
  instance.scanning = true;
  assert.match(textIn(renderPanel(instance)).join(" "), /Scanning for workspace ports/);
  instance.scanning = false;
  instance.scanned = [];
  assert.match(textIn(renderPanel(instance)).join(" "), /No workspace ports detected/);
  instance.scanError = "permission denied";
  assert.match(
    textIn(renderPanel(instance)).join(" "),
    /Port scan unavailable on Local: permission denied/,
  );
  instance.scanned = [port()];
  const lastGood = textIn(renderPanel(instance)).join(" ");
  assert.match(lastGood, /5173/);
  assert.doesNotMatch(lastGood, /Port scan unavailable/);
  host.__herdrProps = () => ({ panel: true });
  assert.ok(instance.render(emptyContext));
  host.__herdrProps = () => ({ panel: false });
  assert.ok(instance.render(emptyContext));
});

it("opens the measured panel through the shared footer placement and stores its new id", () => {
  configureHost();
  host.__herdrShared = (key) =>
    key === `${APP_PREFIX}-status-ports.overlay` ? "overlay-old" : undefined;
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { viewport_size: () => ({ width: 1000, height: 700 }) },
  });
  const instance = ports();
  instance.scanned = [port()];
  instance.openPanel();
  assert.deepEqual(closedOverlays, ["overlay-old"]);

  assert.deepEqual(overlays[0], {
    mod: "orca-status-ports",
    kind: "popup",
    frame: "none",
    key: "ports-panel",
    width: 384,
    height: 700 - 24 - 8 - 8,
    at: { x: 608, y: 8 },
    props: { panel: true, externalOpen: true, panelWidth: 384, panelHeight: 700 - 24 - 8 - 8 },
  });
  assert.deepEqual(sharedWrites.at(-1), [`${APP_PREFIX}-status-ports.overlay`, "overlay-next"]);
});

it("clamps the shared panel inside a narrow viewport", () => {
  configureHost();
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { viewport_size: () => ({ width: 300, height: 500 }) },
  });
  const instance = ports();
  instance.scanned = [port()];
  instance.openPanel();
  const spec = overlays.at(-1) as { width: number; height: number; at: { x: number; y: number } };
  assert.equal(spec.width, 284);
  assert.deepEqual(spec.at, { x: 8, y: 8 });
  assert.equal(spec.height, 500 - 24 - 8 - 8);
});

it("opens the panel from its status button callback with fallback viewport dimensions", () => {
  configureHost();
  host.__herdrProps = () => ({ panel: false });
  const instance = ports();
  instance.scanned = [port({ kind: "external", owner: undefined })];
  const button = renderButton(instance);
  const id = nodeById(button, "bottom-ports--ports-button");
  const tooltip = allNodes(button).find((node) => node.name === "HoverCard");
  assert.equal(tooltip?.args[0], "bottom-ports--ports-tooltip");
  const trackedTrigger = tooltip.calls.find(([name]) => name === "trigger")?.[1][0];
  assert.ok(isNode(trackedTrigger));
  assert.equal(trackedTrigger.calls.find(([name]) => name === "child")?.[1][0], id);
  assert.equal(typeof callback(trackedTrigger, "on_mouse_move"), "function");
  assert.equal(tooltip.calls.find(([name]) => name === "anchor")?.[1][0], "bottom_center");
  assert.ok(textIn(tooltip).includes("Ports — 0 workspace ports · 1 external"));
  assert.ok(allNodes(tooltip).some((node) => node.name === "path"));
  const onClick = callback(id!, "on_click");
  assert.equal(typeof onClick, "function");
  onClick?.();
  assert.equal(overlays.length, 1);
});

it("highlights the status button while its ports panel is mounted", () => {
  configureHost();
  const sharedValues = new Map<string, unknown>();
  host.__herdrShared = (key) => sharedValues.get(key);
  host.__herdrSetShared = (key, value) => sharedValues.set(key, value);
  const status = ports();
  const triggerColors = () =>
    callsOf(nodeById(renderButton(status), "bottom-ports--ports-button")!).filter(
      ([name]) => name === "bg" || name === "text_color",
    );

  assert.deepEqual(triggerColors(), [["text_color", ["#444444"]]]);
  const panel = ports();
  panel.init(undefined, context());
  assert.deepEqual(triggerColors(), [
    ["bg", ["#555555"]],
    ["text_color", ["#999999"]],
  ]);
  panel.close();
  assert.deepEqual(triggerColors(), [["text_color", ["#444444"]]]);
});

it("keeps an edge-shifted tooltip arrow aimed at the Ports icon", () => {
  configureHost();
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      viewport_size: () => ({ width: 300, height: 500 }),
      paint_path: (points: unknown) => builder("path", points),
    },
  });
  const instance = ports();
  const before = allNodes(renderButton(instance));
  const trigger = before.find((node) => callback(node, "on_mouse_move"));
  const labelBox = before.find((node) => callback(node, "on_size_change"));
  const icon = before.find((node) => callback(node, "on_window_mouse_move"));
  assert.ok(trigger && labelBox && icon);
  assert.ok(textIn(icon).some((text) => text.includes("plug--right-sidebar-placeholders.svg")));
  callback(trigger, "on_mouse_move")?.({ bounds: { x: 260, width: 40 } }, context());
  callback(labelBox, "on_size_change")?.({ width: 200 }, context());
  const moveIcon = callback(icon, "on_window_mouse_move");
  const arrowPoints = () =>
    allNodes(renderButton(instance)).find((node) => node.name === "path")?.args[0];
  moveIcon?.({ bounds: { x: 264, width: 12 } }, context());
  assert.deepEqual(arrowPoints(), [
    ["86.5%", "0%"],
    ["91.5%", "0%"],
    ["89%", "100%"],
  ]);
  moveIcon?.({ bounds: { x: 274, width: 20 } }, context());
  assert.deepEqual(arrowPoints(), [
    ["91%", "0%"],
    ["96%", "0%"],
    ["96%", "100%"],
  ]);
});

it("aligns the panel to its trigger and limits its width to the viewport", () => {
  configureHost();
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      viewport_size: () => ({ width: 300, height: 500 }),
      paint_path: () => builder("path"),
    },
  });
  const instance = ports();
  const button = nodeById(renderButton(instance), "bottom-ports--ports-button");
  const mouseDown = callsOf(button!).find(([name]) => name === "on_mouse_down")?.[1][1];
  assert.equal(typeof mouseDown, "function");
  (mouseDown as (event: unknown) => void)({
    position: { x: 250, y: 450 },
    bounds: { x: 230, y: 440, width: 50, height: 24 },
  });
  callback(button!, "on_click")?.();
  const spec = overlays[0] as { width: number; height: number; at: { x: number; y: number } };
  assert.equal(spec.width, 284);
  assert.deepEqual(spec.at, { x: 8, y: 8 });
  assert.equal(spec.height, 500 - 24 - 8 - 8);
});

it("renders cached and newly scanned rows with keyboard focus support and returns focus after Escape", async () => {
  configureHost();
  host.__herdrProps = () => ({ panel: false });
  const trigger = ports();
  trigger.init(undefined, context());
  host.__herdrProps = () => ({ panel: true, overlay: "overlay-a" });
  const panel = ports();
  host.__herdrShared = (key) =>
    key === PORTS__SCAN_SHARED_KEY
      ? { at: Date.now(), ports: [port({ id: "cached" })] }
      : undefined;
  panel.init(undefined, context());
  const renderContext = {
    ...context(),
    focus_handle: () => {
      throw new Error("cx.focus_handle() cannot run during render");
    },
  };
  const cachedRow = nodeById(panel.render(renderContext), "ports--port-list-item-cached");
  assert.ok(cachedRow);
  assert.ok(callsOf(cachedRow).some(([name]) => name === "track_focus"));
  configureFreshOwner();
  await panel.refresh(context());
  assert.equal(
    nodeById(panel.render(renderContext), "bottom-ports--open-port-button-localhost:5173:42"),
    undefined,
  );
  focusState.focused = true;
  const tree = panel.render(renderContext);
  assert.ok(nodeById(tree, "bottom-ports--open-port-button-localhost:5173:42"));
  callback(nodeById(tree, "bottom-ports--ports-popover")!, "on_key_down")?.(
    { key: "escape" },
    context(),
  );
  assert.deepEqual(calls.slice(-2), [["focus"], ["stop_propagation"]]);
  assert.deepEqual(closedOverlays.at(-1), "overlay-a");
});

it("toggles external ports in place without reopening the panel, and navigates to a worktree", () => {
  configureHost();
  host.__herdrProps = () => ({ panel: true });
  const instance = ports();
  instance.scanned = [port()];
  instance.toggleExternal();
  assert.equal(instance.externalOpen, true);
  assert.equal(overlays.length, 0);
  instance.toggleExternal();
  assert.equal(instance.externalOpen, false);
  assert.equal(overlays.length, 0);
  instance.goToSpace("space-a");
  assert.deepEqual(calls.slice(-2), [["space.select", { id: "space-a" }], ["focus"]]);
});

it("closes the panel overlay even when none is set, and picks the platform browser command", async () => {
  configureHost();
  host.__herdrProps = () => ({ panel: true });
  const instance = ports();
  instance.closePanel();
  assert.deepEqual(closedOverlays, [undefined]);
  host.__herdrProps = () => ({ overlay: "overlay-a" });
  instance.closePanel();
  assert.deepEqual(closedOverlays, [undefined, "overlay-a"]);
  host.__herdrWindow = () => ({ platform: "macos" });
  clickPortAction(instance, port(), "open");
  host.__herdrWindow = () => ({ platform: "linux" });
  clickPortAction(instance, port({ protocol: "https", port: 8443 }), "open");
  await Promise.resolve();
  assert.deepEqual(commands, [
    ["open", ["http://localhost:5173"]],
    ["xdg-open", ["https://localhost:8443"]],
  ]);
});

it("opens a port through the native event context without launching a shell command", () => {
  configureHost();
  const opened: string[] = [];
  const cx = Object.assign(context(), { open_url: (url: string) => opened.push(url) });
  clickPortAction(ports(), port({ protocol: "https", port: 8443 }), "open", cx);
  assert.deepEqual(opened, ["https://localhost:8443"]);
  assert.deepEqual(commands, []);
});

it("reports failed browser launches and copies formatted addresses with a success notice", async () => {
  configureHost();
  host.__herdrWindow = () => ({ platform: "macos" });
  host.__herdrExec = async (command, args = []) => {
    commands.push([command, args]);
    if (command === "open") throw new Error("browser unavailable");
    return { code: 0, stdout: "" };
  };
  const instance = ports();
  clickPortAction(instance, port(), "open");
  clickPortAction(instance, port({ connectHost: "2001:db8::1" }), "copy");
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(elements.copied, ["[2001:db8::1]:5173"]);
  assert.match(JSON.stringify(notices), /Failed to open browser/);
  assert.match(JSON.stringify(notices), /Copied \[2001:db8::1\]:5173/);
});

it("stops only eligible workspace processes and reports success or failure", async () => {
  configureHost();
  const instance = ports();
  const workspace = port();
  const electron = port({ id: "electron", processName: "Electron" });
  const external = port({ id: "external", kind: "external", owner: undefined });
  const noPid = port({ id: "no-pid", pid: null });
  assert.equal(canStopPort(workspace), true);
  assert.equal(canStopPort(electron), false);
  assert.equal(canStopPort(external), false);
  assert.equal(canStopPort(noPid), false);
  instance.stop(external, context());
  assert.equal(commands.length, 0);
  configureFreshOwner("space-b");
  instance.stop(workspace, context());
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(
    commands.some(([command]) => command === "/bin/kill"),
    false,
  );
  assert.match(JSON.stringify(notices), /no longer owns this workspace port/);
  configureFreshOwner();
  instance.stop(workspace, context());
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.ok(commands.some(([command, args]) => command === "/bin/kill" && args[1] === "42"));
  assert.match(JSON.stringify(notices), /Listener stopped on :5173/);

  configureFreshOwner();
  const freshScan = host.__herdrExec!;
  host.__herdrExec = async (command, args = []) =>
    command === "/bin/kill"
      ? Promise.reject(new Error("permission denied"))
      : freshScan(command, args);
  instance.stop(workspace, context());
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.match(JSON.stringify(notices), /Could not stop :5173/);
});

it("distinguishes a refused stop signal from a listener still present after signaling", async () => {
  configureHost();
  const instance = ports();
  configureFreshOwner();
  const freshScan = host.__herdrExec!;
  host.__herdrExec = async (command, args = []) =>
    command === "/bin/kill" ? { code: 1, stderr: "permission denied" } : freshScan(command, args);
  instance.stop(port(), context());
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(notices.at(-1), {
    title: "Could not stop :5173",
    body: "permission denied",
    level: "error",
  });

  configureFreshOwner();
  const persistentListener = host.__herdrExec!;
  host.__herdrExec = async (command, args = []) =>
    command === "/bin/kill"
      ? { code: 0, stdout: "" }
      : args.includes("-Fpcn")
        ? { code: 0, stdout: "p42\ncnode\nn*:5173\n" }
        : persistentListener(command, args);
  instance.stop(port(), context());
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(notices.at(-1), {
    title: "Stop signal sent to :5173",
    body: "The process is still listening.",
    level: "warning",
  });
});

it("renders a never-initialized instance as an unset list, not as a scan in progress", () => {
  configureHost();
  const fresh = ports();
  assert.equal(fresh.scanned, undefined);
  assert.match(textIn(renderPanel(fresh)).join(" "), /No workspace ports detected/);
});

it("treats an infinite cache timestamp as legacy did: +Infinity is fresh, -Infinity is not", () => {
  configureHost();
  const current = port();
  host.__herdrShared = () => ({ at: Infinity, ports: [current] });
  const past = ports();
  past.init(undefined, context());
  assert.deepEqual(past.ports, [current]);
  host.__herdrShared = () => ({ at: -Infinity, ports: [current] });
  const future = ports();
  future.init(undefined, context());
  assert.deepEqual(future.ports, []);
});

it("hands a fresh cache with a non-list port field to the first render as stored", () => {
  configureHost();
  host.__herdrShared = () => ({ at: Date.now(), ports: "bad" });
  const instance = ports();
  instance.init(undefined, context());
  assert.equal(instance.ports, "bad");
  const button = renderButton(instance);
  assert.ok(textIn(button).includes("Ports — 0 workspace ports · 3 external"));
});

it("treats a fresh cache with no port list as an unset list, not as a scan in progress", () => {
  configureHost();
  host.__herdrShared = () => ({ at: Date.now() });
  const instance = ports();
  instance.init(undefined, context());
  assert.deepEqual(instance.ports, []);
  assert.match(textIn(renderPanel(instance)).join(" "), /No workspace ports detected/);
});

it("reads the panel and external flags only when they are literally true", () => {
  configureHost();
  host.__herdrProps = () => ({ panel: "true", externalOpen: "true" });
  const closed = ports();
  closed.init(undefined, context());
  assert.equal(closed.isPanel(), false);
  assert.equal(closed.externalOpen, false);
  closed.toggleExternal(context());
  closed.render(emptyContext);
  assert.equal(closed.externalOpen, true);
  host.__herdrProps = () => ({ panel: true, externalOpen: true });
  const open = ports();
  open.init(undefined, context());
  assert.equal(open.externalOpen, true);
});

it("throws when the window cannot report its viewport", () => {
  configureHost();
  const instance = ports();
  instance.scanned = [port()];
  Object.defineProperty(globalThis, "window", { configurable: true, value: { viewport_size: 5 } });
  assert.throws(() => instance.openPanel(), TypeError);
  assert.equal(overlays.length, 0);
});

it("closes a previous overlay only when its stored id is truthy", () => {
  configureHost();
  const instance = ports();
  instance.scanned = [port()];
  host.__herdrShared = () => "";
  instance.openPanel();
  assert.deepEqual(closedOverlays, []);
  host.__herdrShared = () => 7;
  instance.openPanel();
  assert.deepEqual(closedOverlays, [7]);
});

it("lays the rendered panel inside its footer frame at the props' width and height", () => {
  configureHost();
  host.__herdrProps = () => ({
    panel: true,
    overlay: "overlay-a",
    panelWidth: 350,
    panelHeight: 600,
  });
  const instance = ports();
  instance.scanned = [port()];
  const panel = nodeById(renderPanel(instance), BOTTOM_PORTS__PORTS_POPOVER_ID);
  assert.ok(panel);
  assert.ok(callsOf(panel!).some(([name, args]) => name === "w" && args[0] === 350));

  assert.ok(
    elements.created.some((node) =>
      node.calls.some(([name, args]) => name === "h" && args[0] === 600),
    ),
  );
  const list = nodeById(panel!, BOTTOM_PORTS__PORTS_LIST_ID)!;
  assert.ok(callsOf(list).some(([name]) => name === "overflow_y_scrollbar"));
  assert.ok(callsOf(list).some(([name, args]) => name === "h" && args[0] === 114));
});

it("throws when the host window is missing, as the legacy platform read did", () => {
  configureHost();
  host.__herdrWindow = () => null;
  const instance = ports();
  assert.throws(() => clickPortAction(instance, port(), "open"), TypeError);
  assert.deepEqual(commands, []);
});

it("reads the font family as the host reports it and defaults only when it is absent", () => {
  configureHost();
  const instance = ports();
  host.__herdrSettings = () => ({ font_family: 5 });
  assert.equal(instance.mono(), 5);
  host.__herdrSettings = () => ({ font_family: "" });
  assert.equal(instance.mono(), "");
  host.__herdrSettings = () => ({});
  assert.equal(instance.mono(), "JetBrains Mono");
  host.__herdrSettings = () => null;
  assert.equal(instance.mono(), "JetBrains Mono");
});

it("fails on a missing theme and writes an empty separator colour for a missing border token", () => {
  configureHost();
  host.__herdrTheme = () => null;
  const instance = ports();
  instance.scanned = [port()];
  instance.externalOpen = true;
  assert.throws(() => renderPanel(instance), TypeError);
  host.__herdrTheme = () => ({
    surface: "#111111",
    hover: "#333333",
    muted: "#444444",
    foreground: "#555555",
    raised: "#666666",
    dim: "#777777",
    popover: "#888888",
    background: "#999999",
  });
  renderPanel(instance);
  assert.ok(
    elements.created.some((node) =>
      node.calls.some(([name, args]) => name === "border_color" && args[0] === ""),
    ),
  );
});

it("records scan errors with the legacy message fallbacks", async () => {
  configureHost();
  const cases: [unknown, string][] = [
    [new Error("lsof unavailable"), "lsof unavailable"],
    [{ message: "custom" }, "custom"],
    [{}, "[object Object]"],
    ["plain", "plain"],
    [undefined, "port scan failed"],
    [null, "port scan failed"],
  ];
  for (const [error, expected] of cases) {
    host.__herdrExec = async () => {
      throw error;
    };
    const instance = ports();
    await instance.refresh(context());
    assert.equal(instance.scanError, expected);
  }
});

it("turns rejected browser and stop commands into notices with the legacy message fallbacks", async () => {
  configureHost();
  host.__herdrWindow = () => ({ platform: "macos" });
  const instance = ports();
  host.__herdrExec = async () => {
    throw { message: "no browser" };
  };
  clickPortAction(instance, port(), "open");
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(notices.at(-1), {
    title: "Failed to open browser",
    body: "no browser",
    level: "error",
  });
  host.__herdrExec = async () => {
    throw undefined;
  };
  clickPortAction(instance, port(), "open");
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(notices.at(-1), {
    title: "Failed to open browser",
    body: "undefined",
    level: "error",
  });
  configureFreshOwner();
  const freshScan = host.__herdrExec!;
  host.__herdrExec = async (command, args = []) => {
    if (command === "/bin/kill") throw { message: "denied" };
    return freshScan(command, args);
  };
  instance.stop(port(), context());
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(notices.at(-1), {
    title: "Could not stop :5173",
    body: "denied",
    level: "error",
  });
  configureFreshOwner();
  const freshScanAgain = host.__herdrExec!;
  host.__herdrExec = async (command, args = []) => {
    if (command === "/bin/kill") throw "stop refused";
    return freshScanAgain(command, args);
  };
  instance.stop(port(), context());
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(notices.at(-1), {
    title: "Could not stop :5173",
    body: "stop refused",
    level: "error",
  });
});

it("renders the singular port count, the scanning spinner and the unnamed workspace fallback", () => {
  configureHost();
  const instance = ports();
  instance.scanned = [port({ owner: { spaceId: "space-a", displayName: "" } })];
  const button = renderButton(instance);
  assert.ok(
    callsOf(nodeById(button, "bottom-ports--ports-button")!).some(
      ([name, args]) => name === "accessibility_label" && args[0] === "Ports, 1 workspace port",
    ),
  );
  assert.ok(textIn(button).includes("Ports — 1 workspace port"));
  instance.scanned = [port(), port({ id: "remote:8080:99", kind: "external", owner: undefined })];
  const crowded = renderButton(instance);
  assert.ok(textIn(crowded).includes("Ports — 1 workspace port · 1 external"));
  instance.scanning = true;
  assert.ok(textIn(renderButton(instance)).some((value) => value.includes("loader-circle")));
  instance.scanning = false;
  instance.scanned = [port({ owner: { spaceId: "space-a", displayName: "" } })];
  assert.ok(textIn(renderPanel(instance)).includes("Workspace"));
});

it("tracks the hovered row only when it changes, names an unnamed process by PID, and offers Stop only for workspace ports", () => {
  configureHost();
  const instance = ports();
  const workspace = port();
  const external = port({
    id: "remote:8080:99",
    pid: 99,
    processName: null,
    port: 8080,
    connectHost: "remote",
    kind: "external",
    owner: undefined,
  });
  instance.scanned = [workspace, external];
  instance.externalOpen = true;
  instance.hoveredPortId = external.id;
  const panel = renderPanel(instance);
  assert.ok(textIn(panel).includes("PID 99"));
  assert.equal(nodeById(panel, "bottom-ports--stop-port-process-button-remote:8080:99"), undefined);
  const hover = (id: string) =>
    callback(nodeById(panel, `ports--port-list-item-${id}`)!, "on_hover");
  hover(workspace.id)?.(true, context());
  assert.equal(instance.hoveredPortId, workspace.id);
  hover(external.id)?.(false, context());
  assert.equal(instance.hoveredPortId, workspace.id);
  hover(workspace.id)?.(false, context());
  assert.equal(instance.hoveredPortId, null);
});
