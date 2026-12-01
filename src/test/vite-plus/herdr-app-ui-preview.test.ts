import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, it, vi } from "vite-plus/test";
import { APP_DEFAULT, validateAppConfig } from "../../config/definitions/app.js";
import { ORCA_LAYOUT } from "../../config/layouts/orca.js";
import { THEMES } from "../../config/themes/index.js";
import type { AgentSettingsViewOwner } from "../../components/agent-settings/agent-settings-types.js";
import { gatewayCardView, settingsPageView } from "../../components/agent-settings/page-view.js";
import { providersPageView } from "../../components/agent-settings/provider-view.js";
import AgentManager from "../../components/agent-settings/native-agent-settings.js";
import { SettingsToggleSwitch } from "../../primitives/settings-toggle-switch.js";
import { ToggleSwitch } from "../../primitives/toggle-switch.js";
import type { PartsTheme } from "../../components/agent-settings/parts.js";
import Tabs from "../../components/header/native-tab-bar.js";
import { buildIndex } from "../../vite-plus/tasks/discovery/ui-index.ts";
import { generateLayoutSvg, type LayoutNode, type LayoutTheme } from "../../vite-plus/tasks/deploy/layout-svg.js";
import {
  buildPreviewArtifacts,
  isRecordedNode,
  renderRecordedTreeSvg,
  writePreviewArtifacts,
  type PreviewCapture,
  type RecordedNode,
} from "../../vite-plus/tasks/ui-preview/preview.js";
import { recordedElement } from "../stubs/gpui-recording.js";
import { clearAgentConfigRuntime, setAgentConfigRuntime } from "../support/agent-config-runtime.js";

const ROOT = fileURLToPath(new URL("../../..", import.meta.url));
const OUTPUT = join(ROOT, "artifacts", "herdr-app-ui-preview");
const APP_THEME = THEMES["orca-dark"];
const PARTS_THEME: PartsTheme = {
  muted: APP_THEME.colors.muted,
  border: APP_THEME.colors.border,
  accent: APP_THEME.colors.accent,
  foreground: APP_THEME.colors.foreground,
  background: APP_THEME.colors.background,
  surface: APP_THEME.colors.surface,
  input: APP_THEME.colors.input,
  ring: APP_THEME.colors.ring,
  blocked: APP_THEME.colors.blocked,
  hover: APP_THEME.colors.hover,
  raised: APP_THEME.colors.raised,
  dim: APP_THEME.colors.dim,
  popover: APP_THEME.colors.popover,
  done: APP_THEME.colors.done,
  solid: APP_THEME.colors.accent,
  solid_foreground: APP_THEME.colors.accent_foreground,
};
const LAYOUT = ORCA_LAYOUT as unknown as LayoutNode;
const LAYOUT_THEME: LayoutTheme = {
  background: APP_THEME.background,
  foreground: APP_THEME.foreground,
  colors: APP_THEME.colors,
};

vi.mock("gpui-kit", () => ({
  View: class View {},
  div: () => recordedElement("div"),
  image: (path: string) => recordedElement("image", path),
  svg: (path: string) => recordedElement("svg", path),
}));

vi.mock("gpui-base", () => ({
  Button: { new: (id: string) => recordedElement("Button").id(id) },
  HoverCard: { new: (...args: unknown[]) => recordedElement("HoverCard", ...args) },
  Input: { new: (...args: unknown[]) => recordedElement("Input", ...args) },
  InputState: class InputState {},
  Link: { new: (...args: unknown[]) => recordedElement("Link", ...args) },
  ScrollHandle: class ScrollHandle {},
  Scrollbar: { vertical: (id: string) => recordedElement("Scrollbar.vertical", id) },
  Textarea: { new: (...args: unknown[]) => recordedElement("Textarea", ...args) },
  TextareaState: class TextareaState {},
  h_flex: () => recordedElement("h_flex"),
  v_flex: () => recordedElement("v_flex"),
}));

vi.mock("herdr", () => ({
  appHome: () => "/home",
  checking: () => false,
  closeOverlay: () => undefined,
  exec: async () => ({ code: 0, stdout: "" }),
  layout: () => LAYOUT,
  panes: () => [],
  props: () => ({}),
  run: () => undefined,
  setShared: () => undefined,
  settings: () => ({ font_family: "Mono", zoom: 1 }),
  shared: () => null,
  spaces: () => [],
  terminals: () => [],
  theme: () => APP_THEME.colors,
  window: () => ({ platform: "windows", maximized: false }),
  writeTextFile: async () => null,
}));

let index: Awaited<ReturnType<typeof buildIndex>>;
let captures: PreviewCapture[] = [];
let generated: ReturnType<typeof buildPreviewArtifacts>;

function owner(refreshing = false): AgentSettingsViewOwner {
  const manager = new AgentManager();
  Object.assign(manager, {
    agents: [],
    allRows: () => ({ all: [] }),
    anyDirty: () => false,
    externalConflict: false,
    lastChecked: 0,
    litellmBusy: false,
    litellmEnabled: false,
    litellmMode: "local",
    loading: false,
    refreshing,
    sidebarSelection: "global",
    unofficialRows: () => [],
    width: 800,
  });
  return manager;
}

function capture(name: string, source: string, symbol: string, variant: string, value: unknown): void {
  const node = value && typeof value === "object" ? (value as { __node?: unknown }).__node : undefined;
  const candidate = isRecordedNode(value) ? value : isRecordedNode(node) ? node : null;
  assert.ok(candidate, `${name} did not return a recorded element`);
  captures.push({ name, source, symbol, variant, tree: candidate });
}

function nodes(root: RecordedNode): RecordedNode[] {
  const found: RecordedNode[] = [];
  const visited = new Set<RecordedNode>();
  function visit(value: unknown): void {
    if (isRecordedNode(value)) {
      if (visited.has(value)) return;
      visited.add(value);
      found.push(value);
      for (const [, args] of value.c) visit(args);
    } else if (Array.isArray(value)) {
      for (const item of value) visit(item);
    }
  }
  visit(root);
  return found;
}

function nodeWithId(root: RecordedNode, id: string): RecordedNode | undefined {
  return nodes(root).find((node) => node.c.some(([method, args]) => method === "id" && args[0] === id));
}

function findLayoutNode(root: LayoutNode, id: string): LayoutNode | undefined {
  if (root.id === id) return root;
  for (const child of root.children ?? []) {
    const found = findLayoutNode(child, id);
    if (found) return found;
  }
  return undefined;
}

function valueOf(node: RecordedNode, method: string): unknown {
  const args = node.c.filter(([name]) => name === method).at(-1)?.[1];
  return args ? args[0] ?? true : undefined;
}

beforeAll(async () => {
  setAgentConfigRuntime({ key: "preview", argv: [] });
  vi.stubGlobal("window", { viewport_size: () => ({ width: 1440, height: 900 }) });

  const defaultOwner = owner(false);
  capture(
    "Agent Settings",
    "src/components/agent-settings/page-view.ts",
    "settingsPageView",
    "global-default",
    settingsPageView(defaultOwner, PARTS_THEME, {} as never),
  );
  const busyOwner = owner(true);
  Object.assign(busyOwner, { litellmBusy: true });
  capture(
    "Agent Settings",
    "src/components/agent-settings/page-view.ts",
    "settingsPageView",
    "global-refreshing",
    settingsPageView(busyOwner, PARTS_THEME, {} as never),
  );
  capture(
    "LiteLLM gateway card",
    "src/components/agent-settings/page-view.ts",
    "gatewayCardView",
    "disabled",
    gatewayCardView(busyOwner, PARTS_THEME),
  );

  const providerOwner = owner(false);
  capture(
    "Model Providers",
    "src/components/agent-settings/provider-view.ts",
    "providersPageView",
    "empty",
    providersPageView(providerOwner),
  );

  const header = new Tabs();
  capture(
    "Header Settings Controls",
    "src/components/header/native-tab-bar.ts",
    "Tabs.settingsHeader",
    "windows",
    header.settingsHeader(recordedElement("h_flex")),
  );

  capture(
    "Settings Toggle Switch",
    "src/primitives/settings-toggle-switch.ts",
    "SettingsToggleSwitch",
    "off",
    SettingsToggleSwitch("preview--toggle", "Preview toggle", {
      t: PARTS_THEME,
      checked: false,
      tooltip: "Enable preview",
      onActivate: () => undefined,
    }),
  );
  capture(
    "Settings Toggle Switch",
    "src/primitives/settings-toggle-switch.ts",
    "SettingsToggleSwitch",
    "on",
    SettingsToggleSwitch("preview--toggle", "Preview toggle", {
      t: PARTS_THEME,
      checked: true,
      tooltip: "Disable preview",
      onActivate: () => undefined,
    }),
  );
  capture(
    "Toggle Switch",
    "src/primitives/toggle-switch.ts",
    "ToggleSwitch",
    "off",
    ToggleSwitch("preview--toggle-switch", "Preview toggle", {
      t: { accent: PARTS_THEME.accent, ring: PARTS_THEME.ring, foreground: PARTS_THEME.foreground },
      checked: false,
      onActivate: () => undefined,
    }),
  );

  index = await buildIndex(ROOT, APP_DEFAULT);
  generated = buildPreviewArtifacts({
    root: ROOT,
    index,
    layout: LAYOUT,
    theme: LAYOUT_THEME,
    appConfig: APP_DEFAULT,
    captures,
  });
  writePreviewArtifacts(OUTPUT, generated.files);
});

afterAll(() => {
  clearAgentConfigRuntime();
  vi.unstubAllGlobals();
});

it("records actual Agent Settings and primitive dimensions, IDs, labels and registered events", () => {
  const settings = captures.find((item) => item.symbol === "settingsPageView" && item.variant === "global-default");
  assert.ok(settings);
  const refresh = nodeWithId(settings.tree, "agent-settings--agent-list-refresh-button");
  assert.ok(refresh);
  assert.equal(valueOf(refresh, "h"), 30);
  assert.equal(valueOf(refresh, "px"), 10);
  assert.equal(valueOf(refresh, "gap"), 6);
  assert.equal(valueOf(refresh, "border_1"), true);
  assert.equal(valueOf(refresh, "rounded"), 6);
  assert.equal(valueOf(refresh, "role"), "button");
  assert.equal(valueOf(refresh, "accessibility_label"), "Refresh installed agents");
  assert.ok(refresh.c.some(([method]) => method === "on_click"));
  const refreshRecord = generated.entries.flatMap((entry) => entry.elements).find((element) => element.id === "agent-settings--agent-list-refresh-button");
  assert.ok(refreshRecord);
  assert.equal(refreshRecord.source, "src/components/agent-settings/page-view.ts");
  assert.equal(refreshRecord.symbol, "settingsPageView");
  assert.equal(refreshRecord.properties.h, 30);
  assert.equal(refreshRecord.properties.px, 10);
  assert.equal(refreshRecord.properties.gap, 6);
  assert.equal(refreshRecord.properties.border_1, true);
  assert.equal(refreshRecord.properties.rounded, 6);
  assert.equal(refreshRecord.box.height, 30);
  assert.equal(refreshRecord.availability, "enabled");
  assert.equal(refreshRecord.handlerTargets, null);
  assert.equal(refreshRecord.transitions, null);
  assert.ok(refreshRecord.limitations.some((item) => item.includes("Handler target")));
  const eventsSvg = renderRecordedTreeSvg(settings.tree, {
    title: "Agent Settings",
    theme: LAYOUT_THEME,
    source: "src/components/agent-settings/page-view.ts",
    symbol: "settingsPageView",
    overlays: { geometry: false, events: true, boundaries: false },
  }).svg;
  assert.match(eventsSvg, /on_click/);
  assert.match(eventsSvg, /Refresh installed agents/);
  assert.match(eventsSvg, /Re-check every agent on this computer/);

  const header = captures.find((item) => item.symbol === "Tabs.settingsHeader");
  assert.ok(header);
  const backButton = nodeWithId(header.tree, "agent-settings--exit-agent-settings-button");
  assert.ok(backButton);
  assert.equal(valueOf(backButton, "accessibility_label"), "Back to app");
  assert.ok(backButton.c.some(([method]) => method === "on_mouse_down"));
  assert.ok(backButton.c.some(([method]) => method === "on_click"));

  const gateway = captures.find((item) => item.symbol === "gatewayCardView");
  const toggle = gateway && nodeWithId(gateway.tree, "agent-settings--litellm-toggle");
  assert.ok(toggle);
  assert.equal(valueOf(toggle, "w"), 36);
  assert.equal(valueOf(toggle, "h"), 20);
  assert.equal(valueOf(toggle, "role"), "switch");

  const busy = captures.find((item) => item.symbol === "settingsPageView" && item.variant === "global-refreshing");
  const busyRefresh = busy && nodeWithId(busy.tree, "agent-settings--agent-list-refresh-button");
  assert.ok(busyRefresh);
  assert.equal(valueOf(busyRefresh, "disabled"), true);
  assert.ok(!busyRefresh.c.some(([method]) => method === "on_click"));
  const busyRefreshRecord = generated.entries.flatMap((entry) => entry.elements).find((element) => element.id === "agent-settings--agent-list-refresh-button" && element.availability === "disabled");
  assert.ok(busyRefreshRecord);

});

it("renders deterministic SVGs with independent overlay variants and XML escaping", () => {
  const tree = recordedElement("v_flex").gap(8).child(recordedElement("h_flex").id("safe--parent").child("A < B & C")).__node;
  const first = renderRecordedTreeSvg(tree, { title: "Preview <one>", theme: LAYOUT_THEME });
  const second = renderRecordedTreeSvg(tree, { title: "Preview <one>", theme: LAYOUT_THEME });
  assert.equal(first.svg, second.svg);
  assert.match(first.svg, /A &lt; B &amp; C/);
  assert.match(first.svg, /Preview &lt;one&gt;/);
  assert.equal(first.elements.length, 2);
  assert.equal(
    renderRecordedTreeSvg(tree, { title: "changed", theme: LAYOUT_THEME }).svg === first.svg,
    false,
  );
  const overlaid = renderRecordedTreeSvg(tree, {
    title: "Preview",
    theme: LAYOUT_THEME,
    overlays: { geometry: true, events: false, boundaries: true },
  });
  assert.match(overlaid.svg, /stroke-dasharray/);
  assert.match(overlaid.svg, /stroke="#f59e0b"/);
  const eventsOnly = renderRecordedTreeSvg(captures[0].tree, {
    title: "Events only",
    theme: LAYOUT_THEME,
    overlays: { geometry: false, events: true, boundaries: false },
  }).svg;
  assert.match(eventsOnly, /on_click/);
  assert.doesNotMatch(eventsOnly, /stroke-dasharray/);
  assert.doesNotMatch(eventsOnly, /stroke="#f59e0b"/);
  const geometryOnly = renderRecordedTreeSvg(tree, {
    title: "Geometry only",
    theme: LAYOUT_THEME,
    overlays: { geometry: true, events: false, boundaries: false },
  }).svg;
  assert.match(geometryOnly, /stroke-dasharray/);
  assert.doesNotMatch(geometryOnly, /stroke="#f59e0b"/);
  assert.doesNotMatch(geometryOnly, /on_click/);
  const boundariesOnly = renderRecordedTreeSvg(tree, {
    title: "Boundaries only",
    theme: LAYOUT_THEME,
    overlays: { geometry: false, events: false, boundaries: true },
  }).svg;
  assert.match(boundariesOnly, /stroke="#f59e0b"/);
  assert.doesNotMatch(boundariesOnly, /stroke-dasharray/);
  assert.doesNotMatch(boundariesOnly, /on_click/);
});

it("lists every discovered layout, mod, and component with a preview or explicit coverage limitation", () => {
  const componentEntries = generated.entries.filter((entry) => entry.kind === "component");
  const modEntries = generated.entries.filter((entry) => entry.kind === "mod");
  const pageEntries = generated.entries.filter((entry) => entry.kind === "page");
  assert.equal(modEntries.length, Object.keys(index.mods).length);
  assert.equal(pageEntries.length, index.pages.length);
  const overview = generated.entries.find((entry) => entry.id === `layout:${APP_DEFAULT.app_prefix}:overview`);
  assert.ok(overview);
  assert.equal(overview.status, "layout-only");
  assert.ok(overview.limitation?.includes("native-rendered component content"));
  assert.ok(generated.files.has(overview.variants.clean));
  const overviewSvg = generated.files.get(overview.variants.clean);
  for (const page of index.pages) {
    const entry = generated.entries.find((item) => item.id === `layout:${APP_DEFAULT.app_prefix}:${page.node}`);
    assert.ok(entry, `${page.layout} :: ${page.node} is missing its layout SVG entry`);
    assert.equal(entry.status, "layout-only");
    assert.equal(entry.source, "src/config/layouts/orca.ts");
    assert.ok(generated.files.has(entry.variants.clean), `${page.node} has no generated SVG`);
    const pageSvg = generated.files.get(entry.variants.clean) ?? "";
    assert.match(pageSvg, /^<svg /);
    if (page.stack) {
      assert.ok(entry.limitation?.includes("native-rendered component content"));
      const layoutNode = findLayoutNode(LAYOUT, page.node);
      const expectedLabel = layoutNode?.title ?? page.node.replaceAll("-", " ");
      assert.ok(pageSvg.includes(expectedLabel), `${page.node} is not shown as the selected layout child`);
      const stack = findLayoutNode(LAYOUT, page.stack);
      if (stack?.active !== page.node) assert.notEqual(pageSvg, overviewSvg);
    } else {
      assert.ok(entry.limitation?.includes("No containing stack selects"));
    }
  }
  for (const component of index.components) {
    const entry = componentEntries.find((item) => item.id === component.id || item.id.startsWith(`${component.id}:`));
    assert.ok(entry, `${component.file} :: ${component.name} is missing from the catalog`);
    if (entry.status === "unsupported") {
      assert.ok(entry.limitation?.includes(component.file));
      assert.ok(entry.limitation?.includes("add a source-backed fixture"));
    }
  }
  for (const mod of Object.values(index.mods)) {
    const entry = modEntries.find((item) => item.id === `mod:${mod.name}`);
    assert.ok(entry?.limitation?.includes(mod.name), `${mod.name} is missing a specific coverage limitation`);
    assert.equal(entry.status, "unsupported");
  }
  for (const entry of generated.entries) {
    if (entry.status === "unsupported") {
      assert.ok(entry.limitation);
      assert.equal(Object.keys(entry.variants).length, 0);
    }
    if (entry.status === "rendered") {
      assert.equal(Object.keys(entry.variants).length, 8);
      for (const path of Object.values(entry.variants)) assert.ok(generated.files.has(path));
    }
  }
  const repeated = buildPreviewArtifacts({
    root: ROOT,
    index,
    layout: LAYOUT,
    theme: LAYOUT_THEME,
    appConfig: APP_DEFAULT,
    captures,
  });
  assert.deepEqual(repeated.files, generated.files);
  assert.deepEqual(repeated.entries, generated.entries);
});

it("regenerates from changed source fixtures and changes product-derived preview paths", async () => {
  const tree = recordedElement("div").child("before").__node;
  const changed = recordedElement("div").child("after").__node;
  const before = renderRecordedTreeSvg(tree, { title: "Fixture", theme: LAYOUT_THEME }).svg;
  const after = renderRecordedTreeSvg(changed, { title: "Fixture", theme: LAYOUT_THEME }).svg;
  assert.notEqual(before, after);

  const originalLayoutSvg = generateLayoutSvg(LAYOUT, LAYOUT_THEME, APP_DEFAULT.app_name).toString("utf8");
  const dimensionLayout = structuredClone(LAYOUT);
  const sidebar = findLayoutNode(dimensionLayout, "left-sidebar");
  assert.ok(sidebar?.size);
  sidebar.size.px = (sidebar.size.px ?? 280) + 80;
  assert.notEqual(generateLayoutSvg(dimensionLayout, LAYOUT_THEME, APP_DEFAULT.app_name).toString("utf8"), originalLayoutSvg);
  const changedTheme = {
    ...LAYOUT_THEME,
    background: "#010203",
    colors: { ...LAYOUT_THEME.colors, canvas: "#010203" },
  };
  assert.notEqual(generateLayoutSvg(LAYOUT, changedTheme, APP_DEFAULT.app_name).toString("utf8"), originalLayoutSvg);

  const nestedLayout = structuredClone(LAYOUT);
  const mainStack = findLayoutNode(nestedLayout, "main-content");
  assert.ok(mainStack?.children?.some((child) => child.id === "welcome-page"));
  mainStack.active = "welcome-page";
  const nestedSvg = generateLayoutSvg(nestedLayout, LAYOUT_THEME, APP_DEFAULT.app_name).toString("utf8");
  assert.notEqual(nestedSvg, originalLayoutSvg);
  assert.match(nestedSvg, /welcome page/);

  const alternate = validateAppConfig({ app_name: "Brain", app_prefix: "brain" });
  const alternateIndex = await buildIndex(ROOT, alternate);
  const preview = buildPreviewArtifacts({
    root: ROOT,
    index: alternateIndex,
    layout: LAYOUT,
    theme: LAYOUT_THEME,
    appConfig: alternate,
    captures,
  });
  assert.ok(preview.files.has("svg/layout-brain-overview.svg"));
  assert.match(preview.files.get("svg/layout-brain-overview.svg") ?? "", /Brain/);
  assert.ok(preview.entries.some((entry) => entry.id === "layout:brain:terminal-page"));
  assert.ok(generateLayoutSvg(LAYOUT, LAYOUT_THEME, alternate.app_name).toString().includes("Brain"));

  const changedComponent = index.components[0];
  assert.ok(changedComponent);
  const changedIndex = {
    ...index,
    components: [
      ...index.components.slice(1),
      { ...changedComponent, id: "components:preview-added", name: "PreviewAdded", file: "src/components/preview-added.ts" },
    ],
  };
  const catalog = buildPreviewArtifacts({
    root: ROOT,
    index: changedIndex,
    layout: LAYOUT,
    theme: LAYOUT_THEME,
    appConfig: APP_DEFAULT,
    captures,
  });
  assert.ok(catalog.entries.some((entry) => entry.id === "components:preview-added" && entry.status === "unsupported"));
  assert.ok(!catalog.entries.some((entry) => entry.id === changedComponent.id));
});

it("writes fresh artifacts only beneath the ignored preview path", () => {
  const manifest = readFileSync(join(OUTPUT, "manifest.json"), "utf8");
  const html = readFileSync(join(OUTPUT, "index.html"), "utf8");
  assert.match(manifest, /HERDR App UI Preview/);
  assert.match(html, /id="geometry"/);
  assert.match(html, /id="events"/);
  assert.match(html, /id="boundaries"/);
  assert.equal(existsSync(join(OUTPUT, "svg", "layout-orca-overview.svg")), true);
  assert.equal(execFileSync("git", ["check-ignore", "-q", "artifacts/herdr-app-ui-preview/manifest.json"], { cwd: ROOT }).length, 0);
  assert.equal(execFileSync("git", ["ls-files", "--", "artifacts/herdr-app-ui-preview"], { cwd: ROOT, encoding: "utf8" }).trim(), "");
  for (const entry of generated.entries) {
    assert.ok(html.includes(entry.id), `gallery is missing catalog item ${entry.id}`);
    for (const path of Object.values(entry.variants)) assert.ok(html.includes(path), `gallery does not reference ${path}`);
  }
  for (const entry of generated.entries.filter((item) => item.status === "unsupported")) {
    assert.ok(html.includes(entry.limitation ?? ""), `gallery does not explain unsupported entry ${entry.id}`);
  }

  const temporary = mkdtempSync(join(tmpdir(), "herdr-ui-preview-"));
  const output = join(temporary, "artifacts", "herdr-app-ui-preview");
  writeFileSync(join(temporary, "marker"), "old");
  mkdirSync(output, { recursive: true });
  writeFileSync(join(output, "stale.svg"), "stale");
  const files = new Map([["index.html", "new"]]);
  try {
    writePreviewArtifacts(output, files);
    assert.equal(readFileSync(join(output, "index.html"), "utf8"), "new");
    assert.equal(existsSync(join(output, "stale.svg")), false);
    assert.equal(existsSync(join(temporary, "marker")), true);
    assert.equal(readFileSync(join(temporary, "marker"), "utf8"), "old");
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
});
