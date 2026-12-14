import { APP_PREFIX } from "@/settings/definitions/app";
import { enqueueSettingsWrite } from "@/app/services/agent/agent-configuration";
import { readManagerSettings } from "@/app/services/agent/manager-config";
import { prepareGatewayRoute, providerLaunchArgv } from "@/app/services/provider/model-gateway";
import { afterEach, it } from "vite-plus/test";
import assert from "node:assert/strict";
import { div, type Context, type Element, type ViewClass } from "@/test/stubs/gpui-kit";
import type { spaces } from "@/test/stubs/herdr";
import { createAgentConfigClass } from "@/app/overlays/agent-launch-options/agent-config-view";
import { optionEditorElements } from "@/app/overlays/agent-launch-options/option-editor";
import { hoverCardIds } from "@/app/overlays/agent-launch-options/hover-card-popup";
import {
  AGENT_LAUNCH_OPTIONS__ADD_MORE_PROVIDER_BUTTON_ID,
  AGENT_LAUNCH_OPTIONS__PROVIDER_ITEM_ID_PREFIX,
} from "@/settings/definitions/ui-ids/agent-launch-options-ids";
import ProviderIcon from "@/app/overlays/agent-launch-options/ProviderIcon.herdr";
import ProviderList from "@/app/overlays/agent-launch-options/ProviderList.herdr";
import { duplicateRecordedIds } from "@/test/app/components/recorded-ids";
import { SPECS } from "@/app/services/agent/agent-launch";
import {
  AGENT_LAUNCH_OPTIONS__MODEL_GROUP_ITEM_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__EFFORT_SELECT_TRIGGER_ID,
  AGENT_LAUNCH_OPTIONS__MODEL_SELECT_TRIGGER_ID,
  AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_CLEAR_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_ITEM_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_SELECT_ALL_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__OPTION_SELECT_ITEM_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__OUTPUT_STYLE_CREATE_NEW_ID,
  AGENT_LAUNCH_OPTIONS__OPTION_SELECT_TRIGGER_ID_PREFIX,
} from "@/settings/definitions/ui-ids/agent-launch-options-ids";
import {
  AGENT_SETTINGS__EFFORT_SELECT_TRIGGER_ID,
  AGENT_SETTINGS__MODEL_SELECTION_ITEM_ID_PREFIX,
  AGENT_SETTINGS__MODEL_SELECT_TRIGGER_ID,
  AGENT_SETTINGS__OPTION_SELECT_ITEM_ID_PREFIX,
  AGENT_SETTINGS__OPTION_SELECT_TRIGGER_ID_PREFIX,
  AGENT_SETTINGS__OUTPUT_STYLE_CREATE_NEW_ID,
} from "@/settings/definitions/ui-ids/agent-settings-ids";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
  type AgentConfigContext,
  type AgentConfigRuntime,
  type AgentConfigWorld,
} from "@/test/support/agent-config-runtime";
import { AGENT_CONFIG_WORLDS } from "@/test/support/agent-config-worlds";

type TestGlobal = typeof globalThis & {
  __herdrChecking?: () => boolean;
  __herdrProps?: () => unknown;
  __herdrReadTextFile?: (path: string) => Promise<string | null>;
  __herdrWriteTextFile?: (path: string, text: string, expected?: string | null) => Promise<null>;
  __herdrExec?: (command: string, args?: string[]) => Promise<{ code: number; stdout?: string }>;
  __herdrTheme?: () => Record<string, string>;
  __herdrSpaces?: () => unknown[];
  __herdrShared?: (key: string) => unknown;
};

const host: TestGlobal = globalThis;
const asContext = (cx: unknown): Context => cx as Context;
const asViewClass = (value: unknown): ViewClass => value as ViewClass;

type Handler = (...args: unknown[]) => unknown;
type HandlerMap = Record<string, Handler | undefined>;
const isHandlerMap = (value: unknown): value is HandlerMap =>
  typeof value === "object" &&
  value !== null &&
  Object.values(value).every((item) => item === undefined || typeof item === "function");
const handlersOf = (model: object): HandlerMap => {
  const state: unknown = Reflect.get(model, "state") ?? model;
  const fns: unknown = Reflect.get(state as object, "fns");
  if (!isHandlerMap(fns)) throw new TypeError("state has no handler map");
  return fns;
};
const setMockValue = (model: object, value: string): void => {
  const state: unknown = Reflect.get(model, "state") ?? model;
  Object.assign(state as object, { __v: value });
};

const nodeOf = (element: Element): unknown => Reflect.get(element, "__node");
const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

type ThemeFixture = Parameters<AgentConfigMenu["modelList"]>[0];
const themeFixture = (): ThemeFixture =>
  new Proxy({ accent: "#808080", surface: "#808080", hover: "#808080" } as const, {
    get: (_target, key) => `#${String(key)}`,
  });

type LaunchSpace = ReturnType<typeof spaces>[number];
const spaceFixture = (id: string, machine: string | null): LaunchSpace => ({
  id,
  index: 0,
  name: id,
  named: false,
  folder: "/repo",
  machine,
  branch: null,
  active: true,
  status: null,
  tabs: [],
});

const context = asContext({ notify() {} });

function subjectFor(key = "claude", cx: Context = context) {
  host.__herdrChecking = () => true;
  host.__herdrProps = () => ({ key });
  host.__herdrTheme = () =>
    Object.fromEntries(
      [
        "accent",
        "surface",
        "hover",
        "foreground",
        "muted",
        "raised",
        "ring",
        "input",
        "border",
        "popover",
        "dim",
        "working",
        "done",
        "blocked",
        "accent_foreground",
        "background",
      ].map((name) => [name, "#808080"]),
    );
  const Config = createAgentConfigClass();
  const subject = new Config();
  subject.init(undefined, cx);
  return subject;
}

function jobCx() {
  const jobs: Array<(cx: Context) => unknown> = [];
  let notifications = 0;
  const cx = asContext({
    notify() {
      notifications++;
    },
    spawn(job: (cx: Context) => unknown) {
      jobs.push(job);
      return 0;
    },
  });
  return {
    cx,
    jobs,
    notifications: () => notifications,
    run() {
      for (const job of [...jobs]) job(cx);
    },
  };
}

afterEach(() => {
  clearAgentConfigRuntime();
  delete host.__herdrChecking;
  delete host.__herdrProps;
  delete host.__herdrReadTextFile;
  delete host.__herdrWriteTextFile;
  delete host.__herdrExec;
  delete host.__herdrTheme;
  delete host.__herdrSpaces;
  delete host.__herdrShared;
});

it("installs core methods while preserving both Herdr view and standalone base prototypes", () => {
  class ViewBase {
    render(_cx: Context): Element {
      return div();
    }
  }

  const ViewConfig = createAgentConfigClass(ViewBase);
  const view = new ViewConfig();
  const standalone = subjectFor();

  assert.ok(view instanceof ViewBase);
  assert.equal(
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(view), "render")?.value instanceof
      Function,
    true,
  );
  assert.equal(standalone.key, "claude");
  assert.ok(standalone.render());
});

it("rejects malformed persisted settings without throwing out of the view loader", async () => {
  host.__herdrReadTextFile = async (path) => (path.endsWith("agent-config.json") ? "{" : null);
  const subject = subjectFor();

  await subject.loadSavedConfiguration(context);

  assert.match(subject.error, /Could not list models/);
  assert.equal(subject.models, null);
});

it("blocks a launch preview when an editor contains malformed JSON and records its line", () => {
  const subject = subjectFor();
  subject.editors.agents.input.set('{"broken": }');

  assert.equal(subject.readAndValidateOptionEditors({ ...subject.values }), true);
  assert.equal(subject.editors.agents.error?.line, 1);
  assert.equal(subject.editors.agents.dirty, true);
});

it("rejects a concurrent settings write when this agent changed on disk", async () => {
  const subject = subjectFor();
  subject.settingsContext = { key: "claude" };
  subject.snapshot = JSON.stringify({ claude: { model: "old-model" } });
  host.__herdrReadTextFile = async () => JSON.stringify({ claude: { model: "new-model" } });

  enqueueSettingsWrite(subject, (all) => {
    all.claude = { model: "mine" };
  });
  await subject.saving;
  assert.match(subject.settingsSaveError ?? "", /changed on disk/);
});

it("clears a selected provider when its persisted provider file is malformed", async () => {
  const subject = subjectFor();
  subject.providerId = "missing-provider";
  host.__herdrReadTextFile = async () => "{";

  assert.deepEqual(await subject.loadProviders(), {});
  assert.equal(subject.providerId, "none");
});

it("omits effort when switching to a model that has no supported effort values", async () => {
  const subject = subjectFor("codex");
  subject.models = [
    { id: "supported", label: "Supported", efforts: ["high"], fallbackEffort: "high" },
    { id: "plain", label: "Plain", efforts: [] },
  ];
  subject.values = { ...subject.values, model: "supported", effort: "high" };
  subject.snapshot = JSON.stringify({ codex: { model: "supported", effort: "high" } });
  const writes: string[] = [];
  host.__herdrWriteTextFile = async (_path, text) => {
    writes.push(text);
    return null;
  };

  subject.choose(subject.models[1]);
  subject.persistModelSelectionAndVisibility();
  await subject.saving;

  assert.equal(subject.effort, undefined);
  assert.equal(JSON.parse(writes[0]).codex.effort, undefined);
});

it("returns a clear gateway error when the route command returns invalid data", async () => {
  const subject = subjectFor();
  assert.deepEqual(
    await prepareGatewayRoute(subject.key, "model-a", {
      host: "http://localhost:8000",
      models: [],
    }),
    { error: "Selected model is not in the saved provider catalog." },
  );
});

it("keeps settings launches blocked without a local space and names a disabled agent", async () => {
  const subject = subjectFor();
  subject.models = [{ id: "m", label: "M", efforts: [], fallbackEffort: "" }];
  subject.values.model = "m";
  subject.settingsContext = { key: "claude" };
  host.__herdrSpaces = () => [];
  await subject.launch(context);
  assert.equal(subject.launching, false);
  assert.equal(subject.error, "");

  subject.settingsContext = undefined;
  host.__herdrSpaces = () => [spaceFixture("local", null)];
  host.__herdrReadTextFile = async (path) =>
    path.endsWith("agent-manager.json") ? JSON.stringify({ disabled: ["claude"] }) : null;
  await subject.launch(context);
  assert.equal(subject.error, "claude is disabled in Agent Settings.");
  assert.equal(subject.launching, false);
});

it("starts every agent's values with effort null, even when its spec has no effort option", () => {
  for (const key of Object.keys(SPECS)) {
    const subject = subjectFor(key);
    assert.equal("effort" in subject.values, true, key);
    assert.equal(subject.values.effort, null, key);
  }
});

it("opens the Claude spec when the view names no agent key", () => {
  host.__herdrChecking = () => true;
  host.__herdrProps = () => ({});
  const Config = createAgentConfigClass();
  const subject = new Config();
  subject.init(undefined, context);
  assert.equal(subject.key, "claude");
});

it.each([
  ["codex", "pi", "Pi"],
  ["pi", "codex", "Codex"],
  ["claude", "opencode", "OpenCode"],
])("uses the init props key %s over live props %s", (liveKey, initKey, label) => {
  host.__herdrChecking = () => true;
  host.__herdrProps = () => ({ key: liveKey, argv: [liveKey] });
  const Config = createAgentConfigClass();
  const subject = new Config();
  subject.init({ key: initKey, argv: [initKey] }, context);
  assert.equal(subject.key, initKey);
  assert.equal(subject.spec.label, label);
  assert.equal(subject.context().key, initKey);
  assert.deepEqual(subject.context().argv, [initKey]);
});

it.each([
  ["codex", "pi", "Pi"],
  ["pi", "opencode", "OpenCode"],
])("defers reinit from %s to %s to a spawn task on update", (from, to, label) => {
  const rig = jobCx();
  const subject = subjectFor(from, rig.cx);
  const styleInputBefore = subject.styleInput;
  subject.update({ key: to, argv: [to] });
  assert.equal(subject.key, from);
  assert.equal(subject.spec.label, SPECS[from as keyof typeof SPECS].label);
  assert.equal(subject.models, null);
  assert.equal(subject.pendingProps?.key, to);
  assert.strictEqual(subject.styleInput, styleInputBefore);
  assert.equal(rig.jobs.length, 1);
  rig.run();
  assert.equal(subject.key, to);
  assert.equal(subject.spec.label, label);
  assert.deepEqual(subject.context().argv, [to]);
  assert.notStrictEqual(subject.styleInput, styleInputBefore);
  assert.equal(subject.pendingProps, null);
  assert.equal(subject.values.model, null);
  assert.ok(rig.notifications() >= 1);
});

it.each([
  ["codex", "pi", "Pi"],
  ["pi", "opencode", "OpenCode"],
])("render schedules reinit from %s to %s without init during render", (from, to, label) => {
  const rig = jobCx();
  const subject = subjectFor(from, rig.cx);
  const styleInputBefore = subject.styleInput;
  host.__herdrProps = () => ({ key: to, argv: [to] });
  subject.render();
  assert.equal(subject.key, from);
  assert.strictEqual(subject.styleInput, styleInputBefore);
  assert.equal(rig.jobs.length, 1);
  rig.run();
  assert.equal(subject.key, to);
  assert.equal(subject.spec.label, label);
  assert.deepEqual(subject.context().argv, [to]);
});

it("coalesces rapid agent updates into one reinit", () => {
  const rig = jobCx();
  const subject = subjectFor("codex", rig.cx);
  subject.update({ key: "pi", argv: ["pi"] });
  subject.update({ key: "opencode", argv: ["opencode"] });
  assert.equal(rig.jobs.length, 1);
  rig.run();
  assert.equal(subject.key, "opencode");
  assert.equal(subject.spec.label, "OpenCode");
});

it("does not reinit after close and ignores later updates", () => {
  const rig = jobCx();
  const subject = subjectFor("codex", rig.cx);
  subject.update({ key: "pi", argv: ["pi"] });
  subject.close();
  rig.run();
  assert.equal(subject.key, "codex");
  assert.equal(subject.pendingProps, null);
  subject.update({ key: "opencode", argv: ["opencode"] });
  assert.equal(subject.pendingProps, null);
  assert.equal(rig.jobs.length, 1);
});

it("refreshes open props on a same-key update without reinit", () => {
  const rig = jobCx();
  const subject = subjectFor("codex", rig.cx);
  subject.models = [{ id: "m", label: "M", efforts: [], fallbackEffort: "" }];
  subject.update({ key: "codex", argv: ["codex", "--flag"] });
  assert.equal(rig.jobs.length, 0);
  assert.deepEqual(subject.context().argv, ["codex", "--flag"]);
  assert.equal(subject.models?.length, 1);
});

it("schedules a launch on a same-key launchNow update", () => {
  const rig = jobCx();
  const subject = subjectFor("codex", rig.cx);
  subject.models = [{ id: "m", label: "M", efforts: [], fallbackEffort: "" }];
  subject.values.model = "m";
  subject.update({ key: "codex", argv: ["codex"], launchNow: true });
  assert.equal(rig.jobs.length, 1);
  assert.equal(subject.launched, false);
  rig.run();
  assert.equal(subject.launched, true);
});

it("ignores agent updates on the settings surface", () => {
  const rig = jobCx();
  const subject = subjectFor("codex", rig.cx);
  subject.settingsContext = { key: "codex" };
  subject.update({ key: "pi", argv: ["pi"] });
  subject.render();
  assert.equal(subject.key, "codex");
  assert.equal(subject.pendingProps, null);
  assert.equal(rig.jobs.length, 0);
});

it("ignores a stale configuration load after an agent switch", async () => {
  const rig = jobCx();
  const subject = subjectFor("codex", rig.cx);
  let resolveRead: (value: string | null) => void = () => {};
  host.__herdrReadTextFile = (path) =>
    path.endsWith("agent-config.json")
      ? new Promise((resolve) => {
          resolveRead = resolve;
        })
      : Promise.resolve(null);
  const loading = subject.loadSavedConfiguration(rig.cx);
  subject.update({ key: "pi", argv: ["pi"] });
  rig.run();
  subject.values.model = "edited";
  resolveRead(JSON.stringify({ codex: { model: "stale-model" } }));
  await loading;
  assert.equal(subject.key, "pi");
  assert.equal(subject.values.model, "edited");
  assert.equal(subject.error, "");
});

it("creates a style for a spec without a style option under the legacy undefined key", async () => {
  const harness = await openedWorld(
    AGENT_CONFIG_WORLDS["codex, fresh cache, providers, saved choices"],
  );
  setMockValue(harness.menu.styleInput, "fresh");
  harness.menu.createOutputStyle(asContext(harness.cx));
  await settle(harness);
  assert.equal(harness.menu.values["undefined"], "fresh");
});

it("closes the popup overlay and menu after the terminal opens, passing missing ids through", async () => {
  const subject = subjectFor();
  const log: unknown[][] = [];
  setAgentConfigRuntime({ key: "claude", argv: [] }, log);
  await subject.startTerminal({}, undefined, ["claude"], context);
  const order = log
    .map(([kind]) => kind)
    .filter((kind) => kind === "run" || kind === "setShared" || kind === "closeOverlay");
  assert.deepEqual(order, ["run", "setShared", "setShared", "closeOverlay", "closeOverlay"]);
  assert.deepEqual(
    log.filter(([kind]) => kind === "closeOverlay"),
    [
      ["closeOverlay", undefined],
      ["closeOverlay", undefined],
    ],
  );
});

it("keeps the popup open on an internal mouse-down and closes both overlays on Escape", () => {
  const harness = startWorld({ key: "claude", argv: [], checking: true });
  harness.menu.init({}, asContext(harness.cx));
  harness.menu.render();
  const mouseDown = harness.runtime.handlers.find(
    ([name, , id]) => name === "on_mouse_down" && id === "agent-launch-options--root",
  );
  const keyDown = harness.runtime.handlers.find(
    ([name, , id]) => name === "on_key_down" && id === "agent-launch-options--root",
  );
  const outsideDown = harness.runtime.handlers.find(
    ([name, , id]) => name === "on_mouse_down_out" && id === "agent-launch-options--root",
  );
  assert.ok(mouseDown);
  assert.ok(keyDown);
  assert.ok(outsideDown);

  mouseDown[1]({}, harness.cx);
  assert.ok(harness.runtime.log.some(([kind]) => kind === "stop"));
  assert.equal(
    harness.runtime.log.some(
      ([kind, key, value]) =>
        kind === "closeOverlay" ||
        (kind === "setShared" && key === `${APP_PREFIX}-agent-launch-options` && value === null),
    ),
    false,
  );

  host.__herdrShared = (key) =>
    key === `${APP_PREFIX}-new-tab-menu.bounds`
      ? { left: 100, top: 100, right: 400, bottom: 300 }
      : null;
  outsideDown[1]({ position: { x: 200, y: 200 } }, harness.cx);
  assert.equal(
    harness.runtime.log.some(([kind]) => kind === "closeOverlay"),
    false,
  );

  outsideDown[1]({ position: { x: 500, y: 400 } }, harness.cx);
  assert.deepEqual(
    harness.runtime.log.filter(([kind]) => kind === "setShared" || kind === "closeOverlay"),
    [
      ["setShared", `${APP_PREFIX}-agent-launch-options`, null],
      ["setShared", `${APP_PREFIX}-new-tab-menu.bounds`, null],
      ["closeOverlay", "ov"],
      ["closeOverlay", "menu"],
    ],
  );

  harness.runtime.log.length = 0;
  keyDown[1]({ key: "escape" }, harness.cx);
  assert.deepEqual(
    harness.runtime.log.filter(([kind]) => kind === "setShared" || kind === "closeOverlay"),
    [
      ["setShared", `${APP_PREFIX}-agent-launch-options`, null],
      ["setShared", `${APP_PREFIX}-new-tab-menu.bounds`, null],
      ["closeOverlay", "ov"],
      ["closeOverlay", "menu"],
    ],
  );
});

it("passes theme colors through unchanged instead of substituting a fallback", () => {
  const subject = subjectFor();
  const previous = host.__herdrTheme;
  host.__herdrTheme = () => ({ ...previous?.(), popover: "theme-popover-token" });
  setAgentConfigRuntime({ key: "claude", argv: [] });
  assert.match(JSON.stringify(plain(nodeOf(subject.render()))), /theme-popover-token/);
});

it("throws when all items are requested for an option that has no item list", () => {
  const subject = subjectFor();
  assert.throws(() => subject.setAllCheckboxOptions("model", true, context), TypeError);
});

type AgentConfigMenu = InstanceType<ReturnType<typeof createAgentConfigClass>>;
type AgentConfigHarness = {
  menu: AgentConfigMenu;
  cx: AgentConfigContext;
  runtime: AgentConfigRuntime;
};
const plain = (value: unknown): unknown =>
  value === undefined
    ? null
    : JSON.parse(
        JSON.stringify(value, (key, item) =>
          typeof item === "function"
            ? "fn"
            : (key === "checkedAt" || key === "at") && typeof item === "number" && item > 1e12
              ? "<now>"
              : item,
        ),
      );

function startWorld(
  world: AgentConfigWorld,
  log: unknown[][] = [],
  settingsPage = false,
): AgentConfigHarness {
  const runtime = setAgentConfigRuntime(world, log);
  const cx: AgentConfigContext = {
    notify: () => log.push(["notify"]),
    spawn: (job) => runtime.jobs.push(job),
    timer: { after: (ms, callback) => runtime.timers.push([ms, callback]) },
    stop_propagation: () => log.push(["stop"]),
  };
  class ViewBase {}
  const menu =
    settingsPage || world.managerCopy
      ? new (createAgentConfigClass())()
      : new (createAgentConfigClass(asViewClass(ViewBase)))();
  if (settingsPage)
    menu.settingsContext = { key: world.key, name: world.key, argv: world.argv, space: "s1" };
  return { menu, cx, runtime };
}

const flush = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

async function settle(harness: AgentConfigHarness): Promise<void> {
  for (let round = 0; round < 6; round++) {
    for (const job of harness.runtime.jobs.splice(0)) await job(harness.cx);
    for (const [, callback] of harness.runtime.timers.splice(0)) callback();
    await harness.menu.saving;
    await harness.menu.savingProvider;
    await flush();
  }
}

async function openedWorld(world: AgentConfigWorld): Promise<AgentConfigHarness> {
  const harness = startWorld(world);
  harness.menu.init({}, asContext(harness.cx));
  await settle(harness);
  harness.runtime.log.length = 0;
  return harness;
}

function viewOf(harness: AgentConfigHarness): unknown {
  harness.runtime.handlers.length = 0;
  harness.menu.showSettingsShortcut = () => false;
  const tree = nodeOf(harness.menu.render());
  assert.deepEqual(duplicateRecordedIds(tree), []);
  return plain(tree);
}

const KEY_EVENTS = ["escape", "x"];

const OPERATIONS: Record<string, (menu: AgentConfigMenu, harness: AgentConfigHarness) => unknown> =
  {
    launch: (menu, harness) => menu.launch(asContext(harness.cx)),
    "launch blocked json": async (menu, harness) => {
      for (const editor of Object.values(menu.editors)) setMockValue(editor.input, "{bad\nline");
      await menu.launch(asContext(harness.cx));
    },
    "launch valid json": async (menu, harness) => {
      for (const editor of Object.values(menu.editors)) setMockValue(editor.input, '{"ok":true}');
      await menu.launch(asContext(harness.cx));
    },
    "launch via provider": async (menu, harness) => {
      menu.providerId = "omlx";
      menu.providers = {
        omlx: {
          name: "oMLX",
          host: "http://127.0.0.1:8000/v1",
          apiKey: "k",
          models: ["pm1", "pm2"],
        },
      };
      menu.model = "pm1";
      await menu.launch(asContext(harness.cx));
    },
    "launch via missing provider": (menu, harness) => {
      menu.providerId = "ghost";
      return menu.launch(asContext(harness.cx));
    },
    "launch via bad host": (menu, harness) => {
      menu.providerId = "bad";
      return menu.launch(asContext(harness.cx));
    },
    "launch twice": (menu, harness) =>
      Promise.all([menu.launch(asContext(harness.cx)), menu.launch(asContext(harness.cx))]),
    "launch without cx": (menu) => menu.launch(asContext(undefined)),
    refresh: (menu, harness) => {
      menu.refresh(asContext(harness.cx));
      menu.refresh(asContext(harness.cx));
    },
    "refresh fails": (menu, harness) => {
      menu.listModels = async () => [];
      menu.refresh(asContext(harness.cx));
    },
    "list models": (menu) =>
      menu.listModels().then(plain, (error) => `error: ${errorMessage(error)}`),
    "set value": (menu, harness) =>
      menu.setLaunchOptionValue(
        Object.keys(menu.spec.options).find((id) => menu.spec.options[id].type === "select") ?? "",
        "haiku",
        asContext(harness.cx),
      ),
    "pick new style": (menu, harness) =>
      menu.selectOptionChoice("outputStyle", "+ New style…", asContext(harness.cx)),
    "pick style": (menu, harness) =>
      menu.selectOptionChoice("outputStyle", "Explanatory", asContext(harness.cx)),
    "create style: empty": (menu, harness) => {
      menu.naming = true;
      setMockValue(menu.styleInput, "");
      menu.createOutputStyle(asContext(harness.cx));
    },
    "create style: bad name": (menu, harness) => {
      menu.naming = true;
      setMockValue(menu.styleInput, "bad name");
      menu.createOutputStyle(asContext(harness.cx));
    },
    "create style: new name": (menu, harness) => {
      menu.naming = true;
      setMockValue(menu.styleInput, "fresh");
      menu.createOutputStyle(asContext(harness.cx));
    },
    "create style: existing name": (menu, harness) => {
      menu.naming = true;
      setMockValue(menu.styleInput, "mine");
      menu.createOutputStyle(asContext(harness.cx));
    },
    "cancel naming": (menu, harness) => {
      menu.naming = true;
      menu.cancelOutputStyleCreation(asContext(harness.cx));
      menu.cancelOutputStyleCreation(asContext(harness.cx));
    },
    "blur and change": (menu, harness) => {
      const handlers = handlersOf(menu.styleInput);
      handlers.focus?.();
      handlers.change?.({}, asContext(harness.cx));
      menu.naming = true;
      handlers.blur?.({}, asContext(harness.cx));
    },
    "save editors": (menu, harness) => {
      for (const [id, editor] of Object.entries(menu.editors))
        for (const raw of ['{"a":1}', "{bad", "plain"]) {
          setMockValue(editor.input, raw);
          menu.saveOptionEditor(id, asContext(harness.cx));
        }
    },
    "editor change": (menu, harness) => {
      for (const editor of Object.values(menu.editors)) {
        setMockValue(editor.input, "changed");
        handlersOf(editor.input).change?.({}, asContext(harness.cx));
      }
    },
    "reset preset": (menu, harness) => menu.resetLaunchDefaults(asContext(harness.cx)),
    "all items": (menu, harness) => {
      for (const [id, option] of Object.entries(menu.spec.options))
        if (option.items?.length) {
          menu.setAllCheckboxOptions(id, true, asContext(harness.cx));
          menu.toggleCheckboxOption(id, option.items[0].id, asContext(harness.cx));
          menu.setAllCheckboxOptions(id, false, asContext(harness.cx));
        }
    },
    "toggle hidden": (menu) => {
      menu.toggleModelVisibility("m1");
      menu.toggleModelVisibility("m1");
      menu.toggleModelVisibility(menu.models?.[0]?.id ?? "");
      menu.persistModelSelectionAndVisibility();
      menu.persistModelGroupSelection();
    },
    "set provider": async (menu, harness) => {
      for (const id of ["omlx", "omlx", "none", "gone", "plain"]) {
        menu.setProvider(id, asContext(harness.cx));
        await settle(harness);
      }
    },
    choose: (menu) => {
      const rows = [];
      for (const model of [null, ...(menu.models ?? [])])
        for (const effort of [undefined, "low", "high", "bogus"]) {
          menu.effort = "medium";
          menu.choose(model, effort);
          rows.push([model?.id, effort, menu.model, menu.effort]);
        }
      return rows;
    },
    "open providers": (menu) => menu.openProviders(),
    "open style file": (menu) => menu.openOutputStyleFile("mine"),
    variant: (menu) => {
      menu.effort = "";
      return menu.rememberVariant().then(() => {
        menu.effort = null;
        return menu.rememberVariant();
      });
    },
    "load providers": async (menu) => plain(await menu.loadProviders()),
    "build launch": async (menu) => plain(await menu.buildAgentLaunchCommand({ argv: ["x"] })),
    "toggle select": (menu, harness) => {
      menu.open = "model";
      menu.toggleOptionSelect("model", asContext(harness.cx));
      menu.toggleOptionSelect("model", asContext(harness.cx));
    },
  };

const WORLD_NAMES = Object.keys(AGENT_CONFIG_WORLDS);
const OPEN_STATES = [null, "model", "effort", "provider", "outputStyle", "advisorModel"] as const;
const OPEN_EXTRAS = [
  {},
  { groupOpen: true },
  { showHidden: true },
  { naming: true },
  { naming: true, nameError: true },
];
const STYLE_OPERATIONS = Object.keys(OPERATIONS).filter((name) => name.startsWith("create style"));
const WORLD_OPERATIONS = WORLD_NAMES.flatMap((world) =>
  Object.keys(OPERATIONS).map((operation) => [world, operation] as const),
);

async function operated(world: string, operation: string) {
  const harness = await openedWorld(AGENT_CONFIG_WORLDS[world]);
  harness.runtime.log.length = 0;
  const result = await OPERATIONS[operation](harness.menu, harness);
  await settle(harness);
  return { harness, result, runs: harness.runtime.log.filter(([kind]) => kind === "run") };
}

it.each(WORLD_NAMES)("%s renders every open state without duplicate IDs", async (world) => {
  for (const open of OPEN_STATES) {
    const harness = await openedWorld(AGENT_CONFIG_WORLDS[world]);
    harness.menu.open = open;
    for (const extra of OPEN_EXTRAS) {
      Object.assign(harness.menu, extra);
      viewOf(harness);
    }
  }
});

it.each(WORLD_NAMES)("%s runs every rendered handler and key", async (world) => {
  const rendered = await openedWorld(AGENT_CONFIG_WORLDS[world]);
  viewOf(rendered);
  const names = rendered.runtime.handlers.map(([name]) => name);
  assert.ok(names.length > 0);
  for (const [index, name] of names.entries()) {
    const events: Array<{ key?: string }> =
      name === "on_key_down" ? KEY_EVENTS.map((key) => ({ key })) : [{}];
    for (const event of events) {
      const harness = await openedWorld(AGENT_CONFIG_WORLDS[world]);
      viewOf(harness);
      const handler = harness.runtime.handlers[index][1];
      await handler(...(name === "on_hover" ? [true, harness.cx] : [event, harness.cx]));
      await settle(harness);
    }
  }
});

it.each(WORLD_OPERATIONS)("%s completes the %s operation", async (world, operation) => {
  const harness = await openedWorld(AGENT_CONFIG_WORLDS[world]);
  if (STYLE_OPERATIONS.includes(operation) && !harness.menu.hasSource("claudeOutputStyles")) return;
  await OPERATIONS[operation](harness.menu, harness);
  await settle(harness);
});

it.each(WORLD_NAMES)("%s marks every changed editor dirty", async (world) => {
  const { harness } = await operated(world, "editor change");
  for (const editor of Object.values(harness.menu.editors)) assert.equal(editor.dirty, true);
});

it("a fresh codex cache with saved choices loads models, choices and hidden models", async () => {
  const harness = await openedWorld(
    AGENT_CONFIG_WORLDS["codex, fresh cache, providers, saved choices"],
  );
  assert.deepEqual(
    harness.menu.models?.map((model) => model.id),
    ["m1", "m2", "m3"],
  );
  assert.equal(harness.menu.values.model, "m3");
  assert.equal(harness.menu.values.effort, "low");
  assert.deepEqual([...harness.menu.hidden], ["m1"]);
  const { runs } = await operated("codex, fresh cache, providers, saved choices", "launch");
  assert.ok(runs.length > 0);
});

it("an offline codex with an old cache schema reports the CLI failure", async () => {
  const harness = await openedWorld(AGENT_CONFIG_WORLDS["codex, old schema, cli fails"]);
  assert.equal(harness.menu.models, null);
  assert.equal(harness.menu.error, "Could not list models: offline");
});

it("claude lists its output styles and launches only with valid JSON", async () => {
  const world = "claude, styles and editors";
  const harness = await openedWorld(AGENT_CONFIG_WORLDS[world]);
  assert.deepEqual(harness.menu.styles, ["default", "Explanatory", "Learning", "mine"]);
  assert.deepEqual((await operated(world, "launch blocked json")).runs, []);
  assert.ok((await operated(world, "launch valid json")).runs.length > 0);
  assert.equal((await operated(world, "create style: bad name")).harness.menu.nameError, true);
});

it("a remote codex machine launches", async () => {
  assert.ok((await operated("codex, remote machine", "launch")).runs.length > 0);
});

it("renders settings previews for valid commands and reports malformed JSON and save conflicts", async () => {
  const harness = startWorld(
    AGENT_CONFIG_WORLDS["codex, fresh cache, providers, saved choices"],
    [],
    true,
  );
  harness.menu.init({}, asContext(harness.cx));
  await settle(harness);
  harness.menu.settingsLoaded = true;
  harness.menu.model = "m3";
  harness.menu.settingsContext = { key: "codex", argv: ["codex"], herdrEnv: false };

  const preview = await harness.menu.buildLaunchCommandPreview(["codex"]);
  assert.ok("argv" in preview);
  assert.ok(preview.argv);
  assert.equal(preview.argv.includes("HERDR_ENV=1"), false);
  let copied = 0;
  const renderCodexSettings = () =>
    harness.menu.renderSettings(asContext(harness.cx), {
      argv: ["codex"],
      format: (argv) => argv.join(" "),
      copy: () => {
        copied++;
      },
      enabled: true,
    });
  renderCodexSettings();
  await settle(harness);
  renderCodexSettings();
  const copyHandler = harness.runtime.handlers.find(
    ([, , id]) => id === "agent-settings--copy-launch-command-button",
  );
  const launchHandler = harness.runtime.handlers.find(
    ([, , id]) => id === "agent-settings--launch-agent-button",
  );
  assert.ok(copyHandler);
  assert.ok(launchHandler);
  await copyHandler[1]({}, harness.cx);
  assert.equal(copied, 1);
  await launchHandler[1]({}, harness.cx);
  await settle(harness);
  assert.ok(harness.runtime.log.some(([kind]) => kind === "run"));

  const claude = startWorld(AGENT_CONFIG_WORLDS["claude, styles and editors"], [], true);
  claude.menu.init({}, asContext(claude.cx));
  await settle(claude);
  claude.menu.settingsLoaded = true;
  claude.menu.model = "haiku";
  claude.menu.editors.agents.input.set("{bad");
  const invalid = await claude.menu.buildLaunchCommandPreview(["claude"]);
  assert.deepEqual(invalid, { error: "Fix invalid JSON to preview the command." });
  claude.menu.settingsSaveError = "This agent changed on disk.";
  const renderSettings = () =>
    nodeOf(
      claude.menu.renderSettings(asContext(claude.cx), {
        argv: ["claude"],
        format: (argv) => argv.join(" "),
        copy: () => {},
        enabled: true,
      }),
    );
  renderSettings();
  await settle(claude);
  const tree = JSON.stringify(plain(renderSettings()));
  assert.match(tree, /Could not save: This agent changed on disk\./);
  assert.match(tree, /Fix invalid JSON to preview the command\./);
});

it("builds provider commands through direct and aliased gateway routes and rejects unsupported Pi models", async () => {
  const info = {
    inputModalities: ["text"],
    outputModalities: ["text"],
    supportedFeatures: ["tools"],
    contextWindow: 32768,
    maxTokens: 4096,
  };
  const provider = {
    name: "oMLX",
    host: "http://127.0.0.1:8000/v1",
    apiKey: "secret",
    models: ["provider-model"],
    modelInfo: { "provider-model": info },
  };
  const providerFile = JSON.stringify({ omlx: provider });
  const directWorld: AgentConfigWorld = {
    key: "codex",
    argv: ["codex"],
    checking: true,
    files: { "/home/model-providers.json": providerFile },
    exec: { gateway: '{"direct":true}' },
  };
  const direct = startWorld(directWorld);
  direct.menu.init({}, asContext(direct.cx));
  direct.menu.providerId = "omlx";
  direct.menu.providers = { omlx: provider };
  direct.menu.model = "provider-model";

  const directLaunch = await direct.menu.buildAgentLaunchCommand({ argv: ["codex"] });
  assert.ok("argv" in directLaunch);
  assert.ok(directLaunch.argv);
  if ("argv" in directLaunch) assert.ok(directLaunch.argv.includes("provider-model"));

  const pi = startWorld({ key: "pi", argv: ["pi"], checking: true });
  pi.menu.init({}, asContext(pi.cx));
  const piProvider: Parameters<typeof providerLaunchArgv>[1] = {
    configPath: "/tmp/providers.json",
    host: provider.host,
    id: "omlx",
    models: ["provider-model"],
    modelInfo: { "provider-model": info },
  };
  const piLaunch = providerLaunchArgv("pi", piProvider, "provider-model", ["pi"]);
  assert.ok("argv" in piLaunch);
  assert.ok(piLaunch.argv);
  if ("argv" in piLaunch)
    assert.equal(piLaunch.argv.at(-1), `/home/mods/${APP_PREFIX}/pi-provider.js`);
  assert.deepEqual(
    providerLaunchArgv(
      "pi",
      {
        ...piProvider,
        modelInfo: { "provider-model": { ...info, supportedFeatures: ["vision"] } },
      },
      "provider-model",
      ["pi"],
    ),
    { error: "Pi needs a text model with tool support." },
  );
  assert.deepEqual(
    providerLaunchArgv(
      "pi",
      { ...piProvider, modelInfo: { "provider-model": { ...info, contextWindow: 12000 } } },
      "provider-model",
      ["pi"],
    ),
    {
      error: "Pi needs a known context limit above 16,384 tokens and an output limit that fits it.",
    },
  );
});

it("renders long model lists with scroll handling, hover tips, and provider status", async () => {
  const harness = startWorld({ key: "codex", argv: ["codex"], checking: true });
  harness.menu.init({}, asContext(harness.cx));
  harness.menu.models = Array.from({ length: 40 }, (_, index) => ({
    id: `model-${index}`,
    label: `Model ${index}`,
    efforts: index === 0 ? ["low", "high"] : [],
    fallbackEffort: "high",
    fast: index === 0,
  }));
  harness.menu.model = "model-0";
  harness.menu.providers = {
    local: {
      name: "Local",
      host: "http://127.0.0.1:8000/v1",
      iconPath: "/home/mods/icons/local.png",
    },
    remote: { name: "Remote", host: "http://127.0.0.1:8000/v1", iconPath: "/outside/remote.png" },
  };
  harness.menu.litellmEnabled = true;
  harness.menu.hidden = new Set(["model-1"]);
  harness.menu.open = "model";
  const modelView = viewOf(harness);
  assert.ok(renderedIds(modelView).has("agent-launch-options--model-selection-item-model-0"));

  const wheel = harness.runtime.handlers.find(([name]) => name === "on_scroll_wheel");
  assert.ok(wheel);
  await wheel[1]({}, harness.cx);
  assert.ok(harness.runtime.log.some(([event]) => event === "stop"));

  const hover = harness.runtime.handlers.find(
    ([name, , id]) =>
      name === "on_hover" && id === "agent-launch-options--model-hover-card-trigger-model-0",
  );
  assert.ok(hover);
  await hover[1](true, harness.cx);
  const withTip = JSON.stringify(viewOf(harness));
  assert.match(withTip, /Model 0/);

  harness.menu.open = "provider";
  const providerTree = nodeOf(
    ProviderList({
      providers: harness.menu.providers,
      providerId: harness.menu.providerId,
      litellmEnabled: true,
      setProvider: () => {},
      openProviders: () => {},
    }),
  );
  assert.deepEqual(duplicateRecordedIds(providerTree), []);
  assert.ok(renderedIds(providerTree).has(`${AGENT_LAUNCH_OPTIONS__PROVIDER_ITEM_ID_PREFIX}local`));
  const providerText = JSON.stringify(plain(providerTree));
  const providerIconText = JSON.stringify(
    plain(nodeOf(ProviderIcon({ record: harness.menu.providers.local, litellmEnabled: true }))),
  );
  assert.match(providerText, /Add More/);
  assert.match(providerIconText, /litellm_favicon_light_32/);
});

it("drops a preview job whose signature changed before it resolved", async () => {
  const harness = await openedWorld(
    AGENT_CONFIG_WORLDS["codex, fresh cache, providers, saved choices"],
  );
  harness.menu.settingsLoaded = true;
  harness.menu.settingsContext = { key: "codex", argv: ["codex"] };
  harness.menu.refresh(asContext(harness.cx));
  assert.equal(harness.menu.previewKey, null);
  harness.runtime.jobs.length = 0;

  harness.menu.refreshLaunchCommandPreview(["codex"], asContext(harness.cx));
  const stale = harness.runtime.jobs.shift();
  assert.ok(stale);
  harness.menu.values = { ...harness.menu.values, model: "m1" };
  harness.menu.refreshLaunchCommandPreview(["codex"], asContext(harness.cx));
  const fresh = harness.runtime.jobs.shift();
  assert.ok(fresh);
  harness.menu.previewResult = { error: "sentinel" };
  await stale(harness.cx);
  assert.deepEqual(harness.menu.previewResult, { error: "sentinel" });
  await fresh(harness.cx);
  assert.ok(harness.menu.previewResult && "argv" in harness.menu.previewResult);
  assert.ok(harness.runtime.log.some(([kind]) => kind === "notify"));
});

it("records a preview build failure and prefixes HERDR_ENV=1 by default", async () => {
  const harness = await openedWorld(
    AGENT_CONFIG_WORLDS["codex, fresh cache, providers, saved choices"],
  );
  assert.deepEqual(await harness.menu.buildLaunchCommandPreview(["codex"]), {
    error: "Choose an available model before previewing the command.",
  });
  harness.menu.settingsLoaded = true;
  harness.menu.model = "m3";
  harness.menu.settingsContext = { key: "codex", argv: ["codex"] };
  const preview = await harness.menu.buildLaunchCommandPreview(["codex"]);
  assert.ok("argv" in preview);
  assert.ok(preview.argv);
  assert.deepEqual(preview.argv.slice(0, 2), ["env", "HERDR_ENV=1"]);

  harness.menu.buildLaunchCommandPreview = async () => {
    throw new Error("preview exploded");
  };
  harness.menu.refreshLaunchCommandPreview(["codex"], asContext(harness.cx));
  const job = harness.runtime.jobs.shift();
  assert.ok(job);
  await job(harness.cx);
  assert.deepEqual(harness.menu.previewResult, { error: "preview exploded" });
});

it("reports save conflicts and write failures and clears the error after a successful save", async () => {
  const subject = subjectFor();
  subject.settingsContext = { key: "claude" };
  subject.snapshot = JSON.stringify({ claude: { model: "old-model" } });
  host.__herdrReadTextFile = async () => JSON.stringify({ claude: { model: "new-model" } });
  subject.persistModelSelectionAndVisibility();
  await subject.saving;
  assert.match(subject.settingsSaveError ?? "", /changed on disk/);

  host.__herdrReadTextFile = async () => subject.snapshot;
  host.__herdrWriteTextFile = async () => {
    throw new Error("disk full");
  };
  subject.persistModelSelectionAndVisibility();
  await subject.saving;
  assert.equal(subject.settingsSaveError, "disk full");

  host.__herdrWriteTextFile = async () => null;
  subject.persistModelSelectionAndVisibility();
  await subject.saving;
  assert.equal(subject.settingsSaveError, null);

  const standalone = subjectFor();
  standalone.snapshot = "{}";
  host.__herdrWriteTextFile = async () => {
    throw new Error("read-only");
  };
  standalone.persistModelSelectionAndVisibility();
  await standalone.saving;
  assert.equal(standalone.settingsSaveError, null);
});

it("validates style names and cancels naming from the selector and the Escape key", async () => {
  const harness = await openedWorld(AGENT_CONFIG_WORLDS["claude, styles and editors"]);
  const menu = harness.menu;
  menu.styleInput.set("bad name");
  menu.naming = true;
  handlersOf(menu.styleInput).submit?.({}, asContext(harness.cx));
  assert.equal(menu.nameError, true);
  assert.equal(
    menu.getOptionFieldLabel(menu.spec.options.outputStyle, true),
    "LETTERS, DIGITS, - _ ONLY",
  );

  const theme = themeFixture();
  const clickFrom = harness.runtime.handlers.length;
  menu.optionMenuTrigger("outputStyle", menu.spec.options.outputStyle, theme);
  const toggle = harness.runtime.handlers
    .slice(clickFrom)
    .find(
      ([name, , id]) =>
        name === "on_click" &&
        id === `${AGENT_LAUNCH_OPTIONS__OPTION_SELECT_TRIGGER_ID_PREFIX}outputStyle`,
    );
  assert.ok(toggle);
  menu.open = null;
  await toggle[1]({}, harness.cx);
  assert.equal(menu.open, null);
  menu.naming = false;
  await toggle[1]({}, harness.cx);
  assert.equal(menu.open, "outputStyle");

  const keyFrom = harness.runtime.handlers.length;
  menu.naming = true;
  menu.outputStyleNameInput();
  const escape = harness.runtime.handlers
    .slice(keyFrom)
    .filter(([name]) => name === "on_key_down")
    .at(-1);
  assert.ok(escape);
  await escape[1]({ key: "escape" }, harness.cx);
  assert.equal(menu.naming, false);
  assert.ok(harness.runtime.log.some(([kind]) => kind === "stop"));
});

it("renders selector, checklist, grouped-model, and mixed editor controls", () => {
  const codex = startWorld({ key: "codex", argv: ["codex"], checking: true });
  codex.menu.init({}, asContext(codex.cx));
  codex.menu.models = [
    { id: "fast-model", label: "Fast model", efforts: ["low", "high"], fast: true },
    { id: "plain-model", label: "Plain model", efforts: [] },
  ];
  codex.menu.model = "fast-model";
  codex.menu.values.codexOff = ["apps"];
  assert.ok(codex.menu.renderOptionField("model"));
  assert.ok(codex.menu.renderOptionField("effort"));
  assert.ok(codex.menu.renderOptionField("fast"));
  codex.menu.model = "plain-model";
  assert.equal(codex.menu.renderOptionField("effort"), null);
  codex.menu.model = "fast-model";
  assert.ok(codex.menu.selectFieldGroup(["model", "effort", "fast"]).length > 0);
  const checklist = codex.menu.checkboxGroup("codexOff");
  assert.ok(
    JSON.stringify(plain(nodeOf(checklist))).includes(
      `${AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_SELECT_ALL_ID_PREFIX}codexOff`,
    ),
  );
  assert.ok(
    codex.menu.sectionBody({ title: "OTHER", options: Object.keys(codex.menu.spec.options) }),
  );
  assert.ok(codex.menu.renderOptionSelectionList("model"));
  assert.ok(codex.menu.renderOptionSelectionList("effort"));
  assert.ok(codex.menu.renderOptionSelectionList("fast"));

  const opencode = startWorld({ key: "opencode", argv: ["opencode"], checking: true });
  opencode.menu.init({}, asContext(opencode.cx));
  opencode.menu.models = [
    { id: "opencode/free", label: "Free", group: "free", efforts: ["low"] },
    { id: "opencode/paid", label: "Paid", group: "paid", efforts: ["high"] },
  ];
  opencode.menu.modelGroup = "paid";
  opencode.menu.groupOpen = true;
  assert.ok(opencode.menu.groupSelect());
  assert.ok(opencode.menu.groupFilterView());
  assert.equal(
    opencode.menu
      .shownModels()
      .map((model) => model.id)
      .join(),
    "opencode/paid",
  );

  const claude = startWorld({ key: "claude", argv: ["claude"], checking: true });
  claude.menu.init({}, asContext(claude.cx));
  assert.equal(optionEditorElements(claude.menu, "agents").length, 2);
  assert.equal(optionEditorElements(claude.menu, "systemPrompt").length, 2);
  assert.ok(claude.menu.renderOptionField("advisorModel"));
  assert.ok(claude.menu.renderOptionField("outputStyle"));
  assert.ok(claude.menu.renderOptionSelectionList("advisorModel"));
});

const handlerNamed = (harness: AgentConfigHarness, id: string, event = "on_click"): Handler => {
  const found = harness.runtime.handlers.find(
    ([name, , elementId]) => name === event && elementId === id,
  );
  assert.ok(found, `no ${event} handler for ${id}`);
  return found[1];
};
const clicksSince = (harness: AgentConfigHarness, from: number): Handler[] =>
  harness.runtime.handlers
    .slice(from)
    .filter(([name]) => name === "on_click")
    .map(([, handler]) => handler);
const treeText = (nodes: Element[]): string => JSON.stringify(plain(nodes.map(nodeOf)));
const renderSettingsOf = (harness: AgentConfigHarness, argv: string[]): Element =>
  (() => {
    const tree = harness.menu.renderSettings(asContext(harness.cx), {
      argv,
      format: (parts) => parts.join(" "),
      copy: () => {},
      enabled: true,
    });
    assert.deepEqual(duplicateRecordedIds(nodeOf(tree)), []);
    return tree;
  })();
const FAST_MODELS = [
  {
    id: "fast-model",
    label: "Fast model",
    efforts: ["low", "high"],
    fallbackEffort: "high",
    fast: true,
  },
  { id: "plain-model", label: "Plain model", efforts: [], fallbackEffort: "high" },
];
const omlxProvider = () => ({
  name: "oMLX",
  host: "http://127.0.0.1:8000/v1",
  apiKey: "secret",
  models: ["provider-model"],
  modelInfo: { "provider-model": { contextWindow: 32768, maxTokens: 4096 } },
});

it("expands the Codex MCP switch from config.toml and to nothing when the file is absent", async () => {
  const absent = startWorld({ key: "codex", argv: ["codex"], checking: true });
  absent.menu.init({}, asContext(absent.cx));
  absent.menu.values.codexOff = ["mcp"];
  const withoutFile = await absent.menu.buildAgentLaunchCommand({ argv: ["codex"] });

  const present = startWorld({
    key: "codex",
    argv: ["codex"],
    checking: true,
    files: { "/home/.codex/config.toml": '[mcp_servers.alpha]\n[mcp_servers."quoted name"]\n' },
  });
  present.menu.init({}, asContext(present.cx));
  present.menu.values.codexOff = ["mcp"];
  const withFile = await present.menu.buildAgentLaunchCommand({ argv: ["codex"] });

  assert.ok("argv" in withoutFile);
  assert.ok("argv" in withFile);
  assert.equal(
    withoutFile.argv?.some((argument) => argument.startsWith("mcp_servers.")),
    false,
  );
  assert.ok(withFile.argv?.includes("mcp_servers.alpha.enabled=false"));
  assert.ok(withFile.argv?.includes('mcp_servers."quoted name".enabled=false'));
});

it("reads a malformed agent-manager.json as no disabled agents with HERDR_ENV on", async () => {
  const malformed = startWorld({
    key: "codex",
    argv: ["codex"],
    checking: true,
    files: { "/home/agent-manager.json": "{" },
  });
  assert.deepEqual(await readManagerSettings(), {
    disabled: new Set(),
    herdrEnv: true,
  });

  const saved = startWorld({
    key: "codex",
    argv: ["codex"],
    checking: true,
    files: { "/home/agent-manager.json": '{"disabled":["pi",4],"herdrEnv":false}' },
  });
  assert.deepEqual(await readManagerSettings(), {
    disabled: new Set(["pi"]),
    herdrEnv: false,
  });
});

it("refuses to save when agent-config.json is valid JSON but not an object", async () => {
  const subject = subjectFor();
  subject.settingsContext = { key: "claude" };
  subject.snapshot = "{}";
  for (const text of ["[]", "null"]) {
    host.__herdrReadTextFile = async () => text;
    enqueueSettingsWrite(subject, () => {});
    await subject.saving;
    assert.equal(subject.settingsSaveError, "Invalid agent-config.json");
  }
  host.__herdrReadTextFile = async () => "[]";
  subject.persistModelSelectionAndVisibility();
  await subject.saving;
  assert.equal(subject.settingsSaveError, "Invalid agent-config.json");
});

it("adds a checklist item that is off and keeps the items already on", async () => {
  const harness = await openedWorld(
    AGENT_CONFIG_WORLDS["codex, fresh cache, providers, saved choices"],
  );
  harness.menu.values.codexOff = ["apps"];
  harness.menu.toggleCheckboxOption("codexOff", "mcp", asContext(harness.cx));
  assert.deepEqual(harness.menu.values.codexOff, ["apps", "mcp"]);
  harness.menu.toggleCheckboxOption("codexOff", "apps", asContext(harness.cx));
  assert.deepEqual(harness.menu.values.codexOff, ["mcp"]);
  await settle(harness);
  const saved = JSON.parse(harness.runtime.files.get("/home/agent-config.json") ?? "{}");
  assert.deepEqual(saved.codex.preset.codexOff, ["mcp"]);
});

it("sets the checklist from its all and clear links and toggles one row from its label", async () => {
  const harness = await openedWorld(
    AGENT_CONFIG_WORLDS["codex, fresh cache, providers, saved choices"],
  );
  const menu = harness.menu;
  const everyItem = (menu.spec.options.codexOff.items ?? []).map((item) => item.id);
  harness.runtime.handlers.length = 0;
  menu.checkboxGroup("codexOff");

  handlerNamed(harness, `${AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_SELECT_ALL_ID_PREFIX}codexOff`)(
    {},
    asContext(harness.cx),
  );
  assert.deepEqual(menu.values.codexOff, everyItem);
  handlerNamed(harness, `${AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_CLEAR_ID_PREFIX}codexOff`)(
    {},
    asContext(harness.cx),
  );
  assert.deepEqual(menu.values.codexOff, []);
  handlerNamed(harness, `${AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_ITEM_ID_PREFIX}codexOff-apps`)(
    {},
    asContext(harness.cx),
  );
  assert.deepEqual(menu.values.codexOff, ["apps"]);
  await settle(harness);
  const saved = JSON.parse(harness.runtime.files.get("/home/agent-config.json") ?? "{}");
  assert.deepEqual(saved.codex.preset.codexOff, ["apps"]);
});

it("selects a provider from the source list and opens provider settings from Add More", async () => {
  const harness = await openedWorld(
    AGENT_CONFIG_WORLDS["codex, fresh cache, providers, saved choices"],
  );
  const menu = harness.menu;
  menu.open = "provider";
  harness.runtime.handlers.length = 0;
  ProviderList({
    providers: menu.providers,
    providerId: menu.providerId,
    litellmEnabled: menu.litellmEnabled,
    setProvider: (id, cx) => menu.setProvider(id, cx),
    openProviders: () => menu.openProviders(),
  });

  handlerNamed(harness, `${AGENT_LAUNCH_OPTIONS__PROVIDER_ITEM_ID_PREFIX}omlx`)(
    {},
    asContext(harness.cx),
  );
  await settle(harness);
  assert.equal(menu.providerId, "omlx");
  assert.equal(menu.open, null);
  assert.equal(menu.model, "pm2");

  harness.runtime.log.length = 0;
  handlerNamed(harness, AGENT_LAUNCH_OPTIONS__ADD_MORE_PROVIDER_BUTTON_ID)(
    {},
    asContext(harness.cx),
  );
  assert.deepEqual(harness.runtime.log, [
    ["run", "layout.select", { stack: "main-content", child: "model-providers-page" }],
    ["setShared", `${APP_PREFIX}-agent-launch-options`, null],
    ["setShared", `${APP_PREFIX}-new-tab-menu.bounds`, null],
    ["closeOverlay", "ov"],
    ["closeOverlay", "menu"],
  ]);
});

it("picks an output style from its list and starts a new style from the same list", async () => {
  const harness = await openedWorld(AGENT_CONFIG_WORLDS["claude, styles and editors"]);
  const menu = harness.menu;
  harness.runtime.handlers.length = 0;
  menu.renderOptionSelectionList("outputStyle");

  handlerNamed(
    harness,
    `${AGENT_LAUNCH_OPTIONS__OPTION_SELECT_ITEM_ID_PREFIX}outputStyle-Explanatory`,
  )({}, asContext(harness.cx));
  assert.equal(menu.values.outputStyle, "Explanatory");
  assert.equal(menu.open, null);

  handlerNamed(harness, AGENT_LAUNCH_OPTIONS__OUTPUT_STYLE_CREATE_NEW_ID)(
    {},
    asContext(harness.cx),
  );
  assert.equal(menu.naming, true);
  assert.equal(harness.runtime.timers.length, 1);
});

it("opens and closes the model and effort selectors from their boxes", () => {
  const harness = startWorld({ key: "codex", argv: ["codex"], checking: true });
  harness.menu.init({}, asContext(harness.cx));
  harness.menu.models = FAST_MODELS;
  harness.menu.model = "fast-model";
  harness.runtime.handlers.length = 0;
  harness.menu.renderOptionField("model");
  harness.menu.renderOptionField("effort");

  const modelBox = handlerNamed(harness, AGENT_LAUNCH_OPTIONS__MODEL_SELECT_TRIGGER_ID);
  modelBox({}, asContext(harness.cx));
  assert.equal(harness.menu.open, "model");
  modelBox({}, asContext(harness.cx));
  assert.equal(harness.menu.open, null);
  handlerNamed(harness, AGENT_LAUNCH_OPTIONS__EFFORT_SELECT_TRIGGER_ID)({}, asContext(harness.cx));
  assert.equal(harness.menu.open, "effort");
});

it("uses Agent Settings scoped IDs for its option selectors", () => {
  const harness = startWorld({ key: "claude", argv: ["claude"], checking: true });
  harness.menu.init({}, asContext(harness.cx));
  harness.menu.models = FAST_MODELS;
  harness.menu.model = "fast-model";
  harness.menu.settingsContext = { key: "claude", argv: ["claude"] };
  harness.runtime.handlers.length = 0;
  harness.menu.renderOptionField("model");
  harness.menu.renderOptionField("effort");

  handlerNamed(harness, AGENT_SETTINGS__MODEL_SELECT_TRIGGER_ID)({}, asContext(harness.cx));
  assert.equal(harness.menu.open, "model");
  handlerNamed(harness, AGENT_SETTINGS__EFFORT_SELECT_TRIGGER_ID)({}, asContext(harness.cx));
  assert.equal(harness.menu.open, "effort");
  harness.runtime.handlers.length = 0;
  harness.menu.optionMenuTrigger("outputStyle", harness.menu.spec.options.outputStyle);
  assert.ok(
    harness.runtime.handlers.some(
      ([name, , id]) =>
        name === "on_click" &&
        id === `${AGENT_SETTINGS__OPTION_SELECT_TRIGGER_ID_PREFIX}outputStyle`,
    ),
  );
  harness.runtime.handlers.length = 0;
  harness.menu.renderOptionSelectionList("outputStyle");
  handlerNamed(harness, AGENT_SETTINGS__OUTPUT_STYLE_CREATE_NEW_ID)({}, asContext(harness.cx));
  assert.equal(harness.menu.naming, true);
  handlerNamed(harness, `${AGENT_SETTINGS__OPTION_SELECT_ITEM_ID_PREFIX}outputStyle-Explanatory`)(
    {},
    asContext(harness.cx),
  );
  assert.equal(harness.menu.values.outputStyle, "Explanatory");
});

it("shows the open selector list under its row of controls", () => {
  const harness = startWorld({ key: "codex", argv: ["codex"], checking: true });
  harness.menu.init({}, asContext(harness.cx));
  harness.menu.models = FAST_MODELS;
  harness.menu.model = "fast-model";

  harness.menu.open = "model";
  const modelRows = harness.menu.selectFieldGroup(["model", "effort"]);
  assert.equal(modelRows.length, 2);
  assert.match(treeText([modelRows[1]]), /Plain model/);

  harness.menu.open = "effort";
  const effortRows = harness.menu.selectFieldGroup(["model", "effort"]);
  assert.equal(effortRows.length, 2);
  assert.match(treeText([effortRows[1]]), /High/);
  assert.doesNotMatch(treeText([effortRows[1]]), /Plain model/);
});

it("saves a JSON editor as formatted JSON and records the parse error on a failed save", async () => {
  const harness = await openedWorld(AGENT_CONFIG_WORLDS["claude, styles and editors"]);
  const menu = harness.menu;
  harness.runtime.handlers.length = 0;
  optionEditorElements(menu, "agents");
  const save = handlerNamed(harness, "agent-launch-options--save-option-editor-button-agents");

  menu.editors.agents.input.set("{bad");
  save({}, asContext(harness.cx));
  assert.equal(menu.editors.agents.error?.line, 1);
  assert.equal(menu.editors.agents.dirty, true);

  menu.editors.agents.input.set('{"b":2}');
  save({}, asContext(harness.cx));
  assert.equal(menu.values.agents, '{\n  "b": 2\n}');
  assert.equal(menu.editors.agents.dirty, false);
  assert.equal(menu.editors.agents.error, null);
});

it("labels the JSON editor badge as an error, unsaved changes, or valid JSON", async () => {
  const harness = await openedWorld(AGENT_CONFIG_WORLDS["claude, styles and editors"]);
  const menu = harness.menu;
  const badge = () => treeText(optionEditorElements(menu, "agents"));

  menu.editors.agents.error = { message: "Expected value", line: 3 };
  assert.match(badge(), /Invalid JSON · line 3/);
  menu.editors.agents.error = null;
  menu.editors.agents.dirty = true;
  assert.match(badge(), /Unsaved changes/);
  menu.editors.agents.dirty = false;
  assert.match(badge(), /Valid JSON/);
});

it("renders an editor option that is not part of a paired row as its own editor", async () => {
  const harness = await openedWorld(AGENT_CONFIG_WORLDS["claude, styles and editors"]);
  const body = harness.menu.sectionBody({ title: "ADVANCED", options: ["systemPrompt"] });
  assert.match(treeText([body]), /Append system prompt/);
  assert.match(treeText([body]), /agent-launch-options--save-option-editor-button-systemPrompt/);
});

it("clears a hover tip only when the pointer leaves the tip that is showing", async () => {
  const harness = startWorld({ key: "codex", argv: ["codex"], checking: true });
  harness.menu.init({}, asContext(harness.cx));
  harness.menu.tip(hoverCardIds("control", "probe", false), "probe", "Probe", div());
  const hover = handlerNamed(
    harness,
    "agent-launch-options--control-hover-card-trigger-probe",
    "on_hover",
  );

  await hover(true, harness.cx);
  assert.equal(harness.menu.hotTip, "probe");
  harness.menu.hotTip = "other";
  await hover(false, harness.cx);
  assert.equal(harness.menu.hotTip, "other");
  harness.menu.hotTip = "probe";
  await hover(false, harness.cx);
  assert.equal(harness.menu.hotTip, null);
});

it("opens full agent settings from the header and closes the popup", () => {
  const harness = startWorld({ key: "codex", argv: ["codex"], checking: true });
  harness.menu.init({}, asContext(harness.cx));
  harness.menu.header();
  handlerNamed(harness, "agent-launch-options--open-agent-settings-button")({}, harness.cx);
  assert.deepEqual(harness.runtime.log, [
    ["stop"],
    ["setShared", "agent-manager.open-agent", { key: "codex" }],
    ["run", `${APP_PREFIX}-header.agent-settings`],
    ["setShared", `${APP_PREFIX}-agent-launch-options`, null],
    ["setShared", `${APP_PREFIX}-new-tab-menu.bounds`, null],
    ["closeOverlay", "ov"],
    ["closeOverlay", "menu"],
  ]);
});

it("shows a loading line until models arrive and the load error once they fail", () => {
  const harness = startWorld({ key: "claude", argv: ["claude"], checking: true });
  harness.menu.init({}, asContext(harness.cx));

  const loading = treeText([renderSettingsOf(harness, ["claude"])]);
  assert.match(loading, /Loading models…/);
  assert.match(loading, /Building command…/);

  harness.menu.error = "Could not list models: offline";
  const failed = treeText([renderSettingsOf(harness, ["claude"])]);
  assert.match(failed, /Could not list models: offline/);
  assert.match(failed, /Command preview unavailable\./);
  assert.doesNotMatch(failed, /Loading models…/);
});

it("notes that OpenCode effort is stored as a model variant in the settings preview", async () => {
  const harness = startWorld({ key: "opencode", argv: ["opencode"], checking: true }, [], true);
  harness.menu.init({}, asContext(harness.cx));
  harness.menu.models = [{ id: "opencode/free", label: "Free", efforts: [], fallbackEffort: "" }];
  harness.menu.model = "opencode/free";
  harness.menu.settingsLoaded = true;

  renderSettingsOf(harness, ["opencode"]);
  await settle(harness);
  const tree = treeText([renderSettingsOf(harness, ["opencode"])]);
  assert.match(tree, /OpenCode effort is stored separately as its model variant/);
  assert.match(tree, /HERDR_ENV=1/);
});

it("accepts an OpenCode model with tool support and rejects one without", () => {
  const harness = startWorld({ key: "opencode", argv: ["opencode"], checking: true });
  harness.menu.init({}, asContext(harness.cx));
  const provider: Parameters<typeof providerLaunchArgv>[1] = {
    configPath: "/tmp/providers.json",
    host: "http://127.0.0.1:8000/v1",
    id: "omlx",
    models: ["om1"],
    modelInfo: { om1: { supportedFeatures: ["vision"] } },
  };
  assert.deepEqual(providerLaunchArgv("opencode", provider, "om1", ["opencode"]), {
    error: "OpenCode needs a text model with tool support.",
  });

  const capable = providerLaunchArgv(
    "opencode",
    { ...provider, modelInfo: { om1: { supportedFeatures: ["tools"] } } },
    "om1",
    ["opencode"],
  );
  assert.ok("argv" in capable);
  assert.ok(capable.argv?.join(" ").includes("herdr/model-1"));
});

it("sets the model group from its dropdown row and saves the choice", async () => {
  const harness = await openedWorld(
    AGENT_CONFIG_WORLDS["opencode, groups, hidden models, variant file"],
  );
  const menu = harness.menu;
  assert.equal(menu.modelGroup, "paid");
  menu.groupOpen = true;
  harness.runtime.handlers.length = 0;
  menu.groupFilterView();

  handlerNamed(harness, `${AGENT_LAUNCH_OPTIONS__MODEL_GROUP_ITEM_ID_PREFIX}omlx`)(
    {},
    asContext(harness.cx),
  );
  await settle(harness);
  assert.equal(menu.modelGroup, "omlx");
  assert.equal(menu.groupOpen, false);
  const saved = JSON.parse(harness.runtime.files.get("/home/agent-config.json") ?? "{}");
  assert.equal(saved.opencode.group, "omlx");
});

it("toggles Fast only while the current model supports it", async () => {
  const harness = startWorld({ key: "codex", argv: ["codex"], checking: true });
  harness.menu.init({}, asContext(harness.cx));
  harness.menu.models = FAST_MODELS;
  harness.menu.model = "fast-model";

  let from = harness.runtime.handlers.length;
  harness.menu.fastModeToggle();
  const [fastButton] = clicksSince(harness, from);
  assert.ok(fastButton);
  await fastButton({}, harness.cx);
  assert.equal(harness.menu.values.fast, true);

  from = harness.runtime.handlers.length;
  harness.menu.fastModeToggle();
  const [fastOff] = clicksSince(harness, from);
  assert.ok(fastOff);
  await fastOff({}, harness.cx);
  assert.equal(harness.menu.values.fast, false);

  from = harness.runtime.handlers.length;
  harness.menu.renderOptionField("fast");
  const [toggle] = clicksSince(harness, from);
  assert.ok(toggle);
  await toggle({}, harness.cx);
  assert.equal(harness.menu.values.fast, true);

  harness.menu.model = "plain-model";
  from = harness.runtime.handlers.length;
  harness.menu.renderOptionField("fast");
  harness.menu.fastModeToggle();
  assert.equal(clicksSince(harness, from).length, 0);
  assert.equal(harness.menu.values.fast, true);
});

it("saves the same codex selection and launch arguments from the popup and the settings page", async () => {
  const outcomes: Array<{ saved: unknown; runs: unknown[][]; navigations: unknown[][] }> = [];
  for (const settingsPage of [false, true]) {
    const harness = startWorld(
      AGENT_CONFIG_WORLDS["codex, fresh cache, providers, saved choices"],
      [],
      settingsPage,
    );
    harness.menu.init({}, asContext(harness.cx));
    await settle(harness);
    harness.menu.choose(
      harness.menu.models?.find((model) => model.id === "m1"),
      "high",
    );
    harness.menu.toggleCheckboxOption("codexOff", "apps", asContext(harness.cx));
    harness.menu.persistModelSelectionAndVisibility();
    await settle(harness);
    await harness.menu.launch(asContext(harness.cx));
    await settle(harness);
    outcomes.push({
      saved: JSON.parse(harness.runtime.files.get("/home/agent-config.json") ?? "{}").codex,
      runs: harness.runtime.log.filter(
        ([kind, command]) => kind === "run" && command === "tab.new",
      ),
      navigations: harness.runtime.log.filter(
        ([kind, command]) => kind === "run" && command === "layout.select",
      ),
    });
  }
  assert.deepEqual(outcomes[1].saved, outcomes[0].saved);
  assert.deepEqual(outcomes[1].runs, outcomes[0].runs);
  assert.equal(outcomes[0].runs.length, 1);
  assert.equal(outcomes[0].navigations.length, 0);
  assert.equal(outcomes[1].navigations.length, 1);
  assert.deepEqual(outcomes[0].saved, {
    model: "m1",
    effort: "high",
    hidden: ["m1"],
    preset: { codexOff: ["mcp"], fast: false },
  });
}, 60_000);

it("keeps unknown saved preset keys when the popup changes a launch option", async () => {
  const base = AGENT_CONFIG_WORLDS["codex, fresh cache, providers, saved choices"];
  const settingsFile = JSON.parse(base.files?.["/home/agent-config.json"] ?? "{}");
  settingsFile.codex.preset = { codexOff: ["apps"], legacyNote: "keep me" };
  const harness = startWorld(
    { ...base, files: { ...base.files, "/home/agent-config.json": JSON.stringify(settingsFile) } },
    [],
    false,
  );
  harness.menu.init({}, asContext(harness.cx));
  await settle(harness);
  harness.menu.toggleCheckboxOption("codexOff", "mcp", asContext(harness.cx));
  await settle(harness);
  const saved = JSON.parse(harness.runtime.files.get("/home/agent-config.json") ?? "{}");
  assert.deepEqual(saved.codex.preset.codexOff, ["apps", "mcp"]);
  assert.equal(saved.codex.preset.legacyNote, "keep me");
}, 60_000);

type PlainNode = { c?: [string, unknown[]][] };

function findById(tree: unknown, id: string): PlainNode | undefined {
  if (Array.isArray(tree)) {
    for (const item of tree) {
      const found = findById(item, id);
      if (found) return found;
    }
    return undefined;
  }
  if (tree === null || typeof tree !== "object") return undefined;
  const node = tree as PlainNode;
  if (node.c?.some(([name, args]) => name === "id" && args[0] === id)) return node;
  return findById(node.c, id);
}

function callArgs(node: PlainNode | undefined, name: string): unknown[] | undefined {
  return node?.c?.find(([call]) => call === name)?.[1];
}

it("the launch action bar exposes a button role and an accessible name", () => {
  const harness = startWorld({ key: "claude", argv: [], checking: true });
  harness.menu.init({}, asContext(harness.cx));
  const bar = findById(viewOf(harness), "agent-launch-options--launch-action-bar");
  assert.ok(bar);
  assert.deepEqual(callArgs(bar, "role"), ["button"]);
  assert.deepEqual(callArgs(bar, "accessibility_label"), ["Launch terminal"]);
  assert.deepEqual(callArgs(bar, "h"), [34]);
});

it("output styles loaded after the view closed are ignored", async () => {
  const harness = startWorld({ key: "claude", argv: [], checking: true });
  harness.menu.init({}, asContext(harness.cx));
  const before = harness.menu.styles;
  harness.runtime.jobs.length = 0;
  harness.menu.loadOutputStyles(asContext(harness.cx));
  harness.menu.close();
  for (const job of harness.runtime.jobs.splice(0)) await job(harness.cx);
  assert.equal(harness.menu.styles, before);
  harness.menu.init({}, asContext(harness.cx));
  assert.equal(harness.menu.closed, false);
});

function renderedIds(tree: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(tree)) tree.forEach((item) => renderedIds(item, out));
  else if (tree && typeof tree === "object") {
    const calls = (tree as { c?: unknown }).c;
    if (Array.isArray(calls))
      for (const call of calls)
        if (Array.isArray(call) && call[0] === "id" && typeof call[1]?.[0] === "string")
          out.add(call[1][0]);
    Object.values(tree).forEach((item) => renderedIds(item, out));
  }
  return out;
}

it("the launch options and Agent Settings surfaces never render the same ID", async () => {
  const world = AGENT_CONFIG_WORLDS["codex, fresh cache, providers, saved choices"];
  const launch = await openedWorld(world);
  launch.menu.models = FAST_MODELS;
  launch.menu.model = "fast-model";
  launch.menu.open = "model";
  const launchIds = renderedIds(viewOf(launch));
  const settings = await openedWorld(world);
  settings.menu.settingsLoaded = true;
  settings.menu.settingsContext = { key: "codex", argv: ["codex"] };
  settings.menu.models = FAST_MODELS;
  settings.menu.model = "fast-model";
  settings.menu.open = "model";
  settings.menu.refresh(asContext(settings.cx));
  const settingsIds = renderedIds(viewOf(settings));
  assert.ok(launchIds.size > 0, "launch surface renders IDs");
  assert.ok(settingsIds.size > 0, "Agent Settings page renders IDs");
  assert.ok(launchIds.has("agent-launch-options--model-selection-item-fast-model"));
  assert.ok(settingsIds.has(`${AGENT_SETTINGS__MODEL_SELECTION_ITEM_ID_PREFIX}fast-model`));
  assert.deepEqual(
    [...launchIds].filter((id) => settingsIds.has(id)),
    [],
  );
});
