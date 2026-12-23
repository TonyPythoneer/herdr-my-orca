import { APP_PREFIX } from "@/settings/definitions/app";
import { enqueueSettingsWrite } from "@/app/services/agent/agent-configuration";
import { readManagerSettings } from "@/app/services/agent/manager-config";
import { providerLaunchArgv } from "@/app/services/provider/model-gateway";
import { it, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { div, type Context, type Element } from "@/test/stubs/gpui-kit";
import { createAgentConfigClass } from "@/app/overlays/agent-launch-options/agent-config-view";
import { optionEditorElements } from "@/app/overlays/agent-launch-options/option-editor";
import { hoverCardIds } from "@/app/overlays/agent-launch-options/hover-card-popup";
import {
  AGENT_LAUNCH_OPTIONS__ADD_MORE_PROVIDER_BUTTON_ID,
  AGENT_LAUNCH_OPTIONS__MODEL_SOURCE_ITEM_ID_PREFIX,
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
  AGENT_SETTINGS__MODEL_SEARCH_INPUT_ID,
} from "@/settings/definitions/ui-ids/agent-settings-ids";
import {
  AGENT_LAUNCH_OPTIONS__MODEL_SEARCH_INPUT_ID,
  AGENT_LAUNCH_OPTIONS__REFRESH_MODEL_LIST_BUTTON_ID,
} from "@/settings/definitions/ui-ids/agent-launch-options-ids";
import { LIST_ITEM, VISIBLE_ITEM_COUNT, viewportHeight } from "@/app/components/list-viewport";
import {
  modelListFrameHeightPx,
  modelListRowKey,
  modelListRows,
} from "@/app/overlays/agent-launch-options/model-list";
import { SPINNER__PERIOD_MS } from "@/settings/ui-settings/primitives/ui-settings";
import {
  agentConfigHerdrGlobal,
  setAgentConfigHerdrGlobal,
  setAgentConfigRuntime,
  type AgentConfigWorld,
} from "@/test/support/agent-config-runtime";
import { AGENT_CONFIG_WORLDS } from "@/test/support/agent-config-worlds";
import {
  withAgentConfigRuntime,
  asContext,
  handlersOf,
  setMockValue,
  nodeOf,
  themeFixture,
  spaceFixture,
  context,
  subjectFor,
  jobCx,
  plain,
  startWorld,
  settle,
  openedWorld,
  viewOf,
  operated,
  handlerNamed,
  clicksSince,
  treeText,
  renderSettingsOf,
  FAST_MODELS,
  findById,
  callArgs,
  renderedIds,
  virtualRowsOf,
  virtualTreeText,
  clickModelRow,
  installAgentConfigViewCleanup,
  type AgentConfigHarness,
} from "@/test/support/agent-config-view-harness";

installAgentConfigViewCleanup();

it.concurrent("installs core methods while preserving both Herdr view and standalone base prototypes", async () => {
  await withAgentConfigRuntime(async () => {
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
});

it.concurrent("rejects malformed persisted settings without throwing out of the view loader", async () => {
  await withAgentConfigRuntime(async () => {
    setAgentConfigHerdrGlobal("__herdrReadTextFile", async (path) =>
      path.endsWith("agent-config.json") ? "{" : null,
    );
    const subject = subjectFor();

    await subject.loadSavedConfiguration(context);

    assert.match(subject.error, /Could not list models/);
    assert.equal(subject.models, null);
  });
});

it.concurrent("blocks a launch preview when an editor contains malformed JSON and records its line", async () => {
  await withAgentConfigRuntime(async () => {
    const subject = subjectFor();
    subject.editors.agents.input.set('{"broken": }');

    assert.equal(subject.readAndValidateOptionEditors({ ...subject.values }), true);
    assert.equal(subject.editors.agents.error?.line, 1);
    assert.equal(subject.editors.agents.dirty, true);
  });
});

it.concurrent("rejects a concurrent settings write when this agent changed on disk", async () => {
  await withAgentConfigRuntime(async () => {
    const subject = subjectFor();
    subject.settingsContext = { key: "claude" };
    subject.snapshot = JSON.stringify({ claude: { model: "old-model" } });
    setAgentConfigHerdrGlobal("__herdrReadTextFile", async () =>
      JSON.stringify({ claude: { model: "new-model" } }),
    );

    enqueueSettingsWrite(subject, (all) => {
      all.claude = { model: "mine" };
    });
    await subject.saving;
    assert.match(subject.settingsSaveError ?? "", /changed on disk/);
  });
});

it.concurrent("a throwing settings write does not poison later writes", async () => {
  await withAgentConfigRuntime(async () => {
    const subject = subjectFor();
    subject.settingsContext = { key: "claude" };
    subject.snapshot = JSON.stringify({ claude: { model: "old" } });
    const writes: string[] = [];
    setAgentConfigHerdrGlobal("__herdrReadTextFile", async () => subject.snapshot);
    setAgentConfigHerdrGlobal("__herdrWriteTextFile", async (_path, text) => {
      writes.push(text);
      return null;
    });
    enqueueSettingsWrite(subject, () => {
      throw new Error("mutate exploded");
    });
    await subject.saving;
    assert.match(subject.settingsSaveError ?? "", /mutate exploded/);
    enqueueSettingsWrite(subject, (all) => {
      all.claude = { model: "recovered" };
    });
    await subject.saving;
    assert.equal(subject.settingsSaveError, null);
    assert.equal(JSON.parse(writes.at(-1) ?? "{}").claude.model, "recovered");
  });
});

it.concurrent("a launch dependency throw resets launching and allows retry", async () => {
  await withAgentConfigRuntime(async () => {
    const subject = subjectFor();
    subject.models = [{ id: "m", label: "M", efforts: [], fallbackEffort: "" }];
    subject.values.model = "m";
    subject.settingsContext = undefined;
    let attempts = 0;
    subject.buildAgentLaunchCommand = async () => {
      attempts++;
      if (attempts === 1) throw new Error("build exploded");
      return { argv: null, error: "retry reached" };
    };
    await subject.launch(context);
    assert.equal(subject.launching, false);
    assert.match(subject.error, /build exploded/);
    await subject.launch(context);
    assert.equal(attempts, 2);
    assert.equal(subject.launching, false);
    assert.equal(subject.error, "retry reached");
  });
});

it.concurrent("clears a selected provider when its persisted provider file is malformed", async () => {
  await withAgentConfigRuntime(async () => {
    const subject = subjectFor();
    subject.providerId = "missing-provider";
    setAgentConfigHerdrGlobal("__herdrReadTextFile", async () => "{");

    assert.deepEqual(await subject.loadProviders(), {});
    assert.equal(subject.providerId, "none");
  });
});

it.concurrent("omits effort when switching to a model that has no supported effort values", async () => {
  await withAgentConfigRuntime(async () => {
    const subject = subjectFor("codex");
    subject.models = [
      { id: "supported", label: "Supported", efforts: ["high"], fallbackEffort: "high" },
      { id: "plain", label: "Plain", efforts: [] },
    ];
    subject.values = { ...subject.values, model: "supported", effort: "high" };
    subject.snapshot = JSON.stringify({ codex: { model: "supported", effort: "high" } });
    const writes: string[] = [];
    setAgentConfigHerdrGlobal("__herdrWriteTextFile", async (_path, text) => {
      writes.push(text);
      return null;
    });

    subject.choose(subject.models[1]);
    subject.persistModelSelectionAndVisibility();
    await subject.saving;

    assert.equal(subject.effort, undefined);
    assert.equal(JSON.parse(writes[0]).codex.effort, undefined);
  });
});

it.concurrent("keeps settings launches blocked without a local space and names a disabled agent", async () => {
  await withAgentConfigRuntime(async () => {
    const subject = subjectFor();
    subject.models = [{ id: "m", label: "M", efforts: [], fallbackEffort: "" }];
    subject.values.model = "m";
    subject.settingsContext = { key: "claude" };
    setAgentConfigHerdrGlobal("__herdrSpaces", () => []);
    await subject.launch(context);
    assert.equal(subject.launching, false);
    assert.equal(subject.error, "");

    subject.settingsContext = undefined;
    setAgentConfigHerdrGlobal("__herdrSpaces", () => [spaceFixture("local", null)]);
    setAgentConfigHerdrGlobal("__herdrReadTextFile", async (path) =>
      path.endsWith("agent-manager.json") ? JSON.stringify({ disabled: ["claude"] }) : null,
    );
    await subject.launch(context);
    assert.equal(subject.error, "claude is disabled in Agent Settings.");
    assert.equal(subject.launching, false);
  });
});

it.concurrent("starts every agent's values with effort null, even when its spec has no effort option", async () => {
  await withAgentConfigRuntime(async () => {
    for (const key of Object.keys(SPECS)) {
      const subject = subjectFor(key);
      assert.equal("effort" in subject.values, true, key);
      assert.equal(subject.values.effort, null, key);
    }
  });
});

it.concurrent("opens the Claude spec when the view names no agent key", async () => {
  await withAgentConfigRuntime(async () => {
    setAgentConfigHerdrGlobal("__herdrChecking", () => true);
    setAgentConfigHerdrGlobal("__herdrProps", () => ({}));
    const Config = createAgentConfigClass();
    const subject = new Config();
    subject.init(undefined, context);
    assert.equal(subject.key, "claude");
  });
});

it.concurrent.each([
  ["codex", "pi", "Pi"],
  ["pi", "codex", "Codex"],
  ["claude", "opencode", "OpenCode"],
])("uses the init props key %s over live props %s", async (liveKey, initKey, label) => {
  await withAgentConfigRuntime(async () => {
    setAgentConfigHerdrGlobal("__herdrChecking", () => true);
    setAgentConfigHerdrGlobal("__herdrProps", () => ({ key: liveKey, argv: [liveKey] }));
    const Config = createAgentConfigClass();
    const subject = new Config();
    subject.init({ key: initKey, argv: [initKey] }, context);
    assert.equal(subject.key, initKey);
    assert.equal(subject.spec.label, label);
    assert.equal(subject.context().key, initKey);
    assert.deepEqual(subject.context().argv, [initKey]);
  });
});

it.concurrent.each([
  ["codex", "pi", "Pi"],
  ["pi", "opencode", "OpenCode"],
])("defers reinit from %s to %s to a spawn task on update", async (from, to, label) => {
  await withAgentConfigRuntime(async () => {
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
    assert.deepEqual(
      Object.keys(subject.editors),
      Object.entries(SPECS[to as keyof typeof SPECS].options)
        .filter(([, option]) => option.type === "editor")
        .map(([id]) => id),
    );
    assert.equal(subject.pendingProps, null);
    assert.equal(subject.values.model, null);
    assert.ok(rig.notifications() >= 1);
  });
});

it.concurrent.each([
  ["codex", "pi", "Pi"],
  ["pi", "opencode", "OpenCode"],
])("render schedules reinit from %s to %s without init during render", async (from, to, label) => {
  await withAgentConfigRuntime(async () => {
    const rig = jobCx();
    const subject = subjectFor(from, rig.cx);
    const styleInputBefore = subject.styleInput;
    setAgentConfigHerdrGlobal("__herdrProps", () => ({ key: to, argv: [to] }));
    subject.render();
    assert.equal(subject.key, from);
    assert.strictEqual(subject.styleInput, styleInputBefore);
    assert.equal(rig.jobs.length, 1);
    rig.run();
    assert.equal(subject.key, to);
    assert.equal(subject.spec.label, label);
    assert.deepEqual(subject.context().argv, [to]);
  });
});

function hostLikeCx() {
  let rendering = false;
  const cx: Context = asContext({
    notify() {
      if (rendering) throw new Error("notify during render");
    },
    spawn(job: (taskCx: Context) => unknown) {
      void (async () => job(cx))().catch(() => {});
      return 0;
    },
    timer: { after() {} },
    stop_propagation() {},
  });
  return {
    cx,
    render<T>(draw: () => T): T {
      rendering = true;
      try {
        return draw();
      } finally {
        rendering = false;
      }
    },
  };
}

it.concurrent.each([
  { from: "claude", to: "codex", cached: ["c1", "c2"] },
  { from: "codex", to: "pi", cached: ["p1", "p2", "p3"] },
  { from: "pi", to: "opencode", cached: ["o1"] },
])(
  "loads the cached $to catalog after switching from $from on a host that runs spawned tasks at once",
  async ({ from, to, cached }) => {
    await withAgentConfigRuntime(async () => {
      const models = cached.map((id) => ({ id, label: id, efforts: [], fallbackEffort: "" }));
      const harness = startWorld({
        key: to,
        argv: [to],
        files: {
          "/home/agent-config.json": JSON.stringify({
            catalog: { [to]: { schema: 4, version: "v1", checkedAt: Date.now(), models } },
          }),
        },
      });
      const host = hostLikeCx();
      harness.menu.init({ key: from, argv: [from] }, host.cx);
      await new Promise((resolve) => setImmediate(resolve));
      harness.menu.update({ key: to, argv: [to] });
      host.render(() => harness.menu.render());
      await new Promise((resolve) => setImmediate(resolve));
      assert.equal(harness.menu.key, to);
      assert.equal(harness.menu.pendingProps, null);
      assert.equal(harness.menu.error, "");
      assert.deepEqual(
        harness.menu.models?.map((model) => model.id),
        cached,
      );
    });
  },
);

it.concurrent.each([
  { key: "claude", sourceId: "none", providers: {}, label: "Claude" },
  { key: "codex", sourceId: "none", providers: {}, label: "Codex" },
  {
    key: "codex",
    sourceId: "omlx",
    providers: { omlx: { name: "oMLX", host: "h" } },
    label: "oMLX",
  },
  { key: "pi", sourceId: "bare", providers: { bare: { host: "h" } }, label: "bare" },
])(
  "names the $sourceId model source of $key only in its accessibility label $label",
  async ({ key, sourceId, providers, label }) => {
    await withAgentConfigRuntime(async () => {
      const harness = startWorld({ key, argv: [key], checking: true });
      harness.menu.init({}, asContext(harness.cx));
      harness.menu.providers = providers;
      const tree = viewOf(harness);
      const row = findById(tree, `${AGENT_LAUNCH_OPTIONS__MODEL_SOURCE_ITEM_ID_PREFIX}${sourceId}`);
      assert.ok(row);
      assert.match(JSON.stringify(row), new RegExp(`\\["accessibility_label",\\["${label}"\\]\\]`));
      assert.doesNotMatch(JSON.stringify(row), new RegExp(`\\["child",\\["${label}"\\]\\]`));
    });
  },
);

it.concurrent("coalesces rapid agent updates into one reinit", async () => {
  await withAgentConfigRuntime(async () => {
    const rig = jobCx();
    const subject = subjectFor("codex", rig.cx);
    subject.update({ key: "pi", argv: ["pi"] });
    subject.update({ key: "opencode", argv: ["opencode"] });
    assert.equal(rig.jobs.length, 1);
    rig.run();
    assert.equal(subject.key, "opencode");
    assert.equal(subject.spec.label, "OpenCode");
  });
});

it.concurrent("creates fresh editors on switch and honors saved expanded state", async () => {
  await withAgentConfigRuntime(async () => {
    const rig = jobCx();
    const subject = subjectFor("codex", rig.cx);
    subject.update({ key: "pi", argv: ["pi"] });
    rig.run();
    assert.deepEqual(Object.keys(subject.editors), ["systemPrompt"]);
    await new Promise((resolve) => setTimeout(resolve, 0));
    await subject.applySavedConfiguration({ advancedArgumentsCollapsed: false }, rig.cx);
    assert.equal(subject.collapsedAdvanced, false);
    subject.toggleAdvancedArguments(rig.cx);
    assert.equal(subject.collapsedAdvanced, true);
    assert.deepEqual(Object.keys(subject.editors), ["systemPrompt"]);
  });
});

it.concurrent("switching agents and closing release the replaced inputs", async () => {
  await withAgentConfigRuntime(async () => {
    const rig = jobCx();
    const subject = subjectFor("codex", rig.cx);
    const inputs = () => [
      subject.styleInput,
      subject.modelSearchInput,
      ...Object.values(subject.editors).map((editor) => editor.input),
    ];
    const first = inputs();
    subject.update({ key: "pi", argv: ["pi"] });
    rig.run();
    const second = inputs();
    assert.deepEqual(
      first.map((input) => input.release()),
      first.map(() => false),
    );
    subject.close();
    assert.deepEqual(
      second.map((input) => input.release()),
      second.map(() => false),
    );
  });
});

it.concurrent("does not reinit after close and ignores later updates", async () => {
  await withAgentConfigRuntime(async () => {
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
});

it.concurrent("refreshes open props on a same-key update without reinit", async () => {
  await withAgentConfigRuntime(async () => {
    const rig = jobCx();
    const subject = subjectFor("codex", rig.cx);
    subject.models = [{ id: "m", label: "M", efforts: [], fallbackEffort: "" }];
    subject.update({ key: "codex", argv: ["codex", "--flag"] });
    assert.equal(rig.jobs.length, 0);
    assert.deepEqual(subject.context().argv, ["codex", "--flag"]);
    assert.equal(subject.models?.length, 1);
  });
});

it.concurrent("schedules a launch on a same-key launchNow update", async () => {
  await withAgentConfigRuntime(async () => {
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
});

it.concurrent("ignores agent updates on the settings surface", async () => {
  await withAgentConfigRuntime(async () => {
    const rig = jobCx();
    const subject = subjectFor("codex", rig.cx);
    subject.settingsContext = { key: "codex" };
    subject.update({ key: "pi", argv: ["pi"] });
    subject.render();
    assert.equal(subject.key, "codex");
    assert.equal(subject.pendingProps, null);
    assert.equal(rig.jobs.length, 0);
  });
});

it.concurrent("ignores a stale configuration load after an agent switch", async () => {
  await withAgentConfigRuntime(async () => {
    const rig = jobCx();
    const subject = subjectFor("codex", rig.cx);
    const resolvers: Array<(value: string | null) => void> = [];
    setAgentConfigHerdrGlobal("__herdrReadTextFile", (path) =>
      path.endsWith("agent-config.json")
        ? new Promise((resolve) => {
            resolvers.push(resolve);
          })
        : Promise.resolve(null),
    );
    const loading = subject.loadSavedConfiguration(rig.cx);
    subject.update({ key: "pi", argv: ["pi"] });
    rig.run();
    subject.values.model = "edited";
    resolvers[0](JSON.stringify({ codex: { model: "stale-model" } }));
    await loading;
    assert.equal(subject.key, "pi");
    assert.equal(subject.values.model, "edited");
    assert.equal(subject.error, "");
  });
});

it.concurrent("creates a style for a spec without a style option under the legacy undefined key", async () => {
  await withAgentConfigRuntime(async () => {
    const harness = await openedWorld(
      AGENT_CONFIG_WORLDS["codex, fresh cache, providers, saved choices"],
    );
    setMockValue(harness.menu.styleInput, "fresh");
    harness.menu.createOutputStyle(asContext(harness.cx));
    await settle(harness);
    assert.equal(harness.menu.values["undefined"], "fresh");
  });
});

it.concurrent("closes the popup overlay and menu after the terminal opens, passing missing ids through", async () => {
  await withAgentConfigRuntime(async () => {
    const subject = subjectFor();
    const log: unknown[][] = [];
    setAgentConfigRuntime({ key: "claude", argv: [] }, log);
    await subject.startTerminal({}, undefined, ["claude"], context);
    const order = log
      .map(([kind]) => kind)
      .filter((kind) => kind === "run" || kind === "setShared" || kind === "closeOverlay");
    assert.deepEqual(order, [
      "run",
      "run",
      "setShared",
      "setShared",
      "closeOverlay",
      "closeOverlay",
    ]);
    assert.deepEqual(
      log.filter(([kind]) => kind === "closeOverlay"),
      [
        ["closeOverlay", undefined],
        ["closeOverlay", undefined],
      ],
    );
  });
});

it.concurrent("keeps the popup open on an internal mouse-down and closes both overlays on Escape", async () => {
  await withAgentConfigRuntime(async () => {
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

    setAgentConfigHerdrGlobal("__herdrShared", (key) =>
      key === `${APP_PREFIX}-new-tab-menu.bounds`
        ? { left: 100, top: 100, right: 400, bottom: 300 }
        : null,
    );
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
});

it.concurrent("passes theme colors through unchanged instead of substituting a fallback", async () => {
  await withAgentConfigRuntime(async () => {
    const subject = subjectFor();
    const previous = agentConfigHerdrGlobal("__herdrTheme") as
      | (() => Record<string, string>)
      | undefined;
    setAgentConfigHerdrGlobal("__herdrTheme", () => ({
      ...previous?.(),
      popover: "theme-popover-token",
    }));
    setAgentConfigRuntime({ key: "claude", argv: [] });
    assert.match(JSON.stringify(plain(nodeOf(subject.render()))), /theme-popover-token/);
  });
});

it.concurrent("throws when all items are requested for an option that has no item list", async () => {
  await withAgentConfigRuntime(async () => {
    const subject = subjectFor();
    assert.throws(() => subject.setAllCheckboxOptions("model", true, context), TypeError);
  });
});

it.concurrent("a fresh codex cache with saved choices loads models, choices and hidden models", async () => {
  await withAgentConfigRuntime(async () => {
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
});

it.concurrent("an offline codex with an old cache schema reports the CLI failure", async () => {
  await withAgentConfigRuntime(async () => {
    const harness = await openedWorld(AGENT_CONFIG_WORLDS["codex, old schema, cli fails"]);
    assert.equal(harness.menu.models, null);
    assert.equal(harness.menu.error, "Could not list models: offline");
  });
});

it.concurrent("claude lists its output styles and launches only with valid JSON", async () => {
  await withAgentConfigRuntime(async () => {
    const world = "claude, styles and editors";
    const harness = await openedWorld(AGENT_CONFIG_WORLDS[world]);
    assert.deepEqual(harness.menu.styles, ["default", "Explanatory", "Learning", "mine"]);
    assert.deepEqual((await operated(world, "launch blocked json")).runs, []);
    assert.ok((await operated(world, "launch valid json")).runs.length > 0);
    assert.equal((await operated(world, "create style: bad name")).harness.menu.nameError, true);
  });
});

it.concurrent("a remote codex machine launches", async () => {
  await withAgentConfigRuntime(async () => {
    assert.ok((await operated("codex, remote machine", "launch")).runs.length > 0);
  });
});

it.concurrent("renders settings previews for valid commands and reports malformed JSON and save conflicts", async () => {
  await withAgentConfigRuntime(async () => {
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
});

it.concurrent("builds provider commands through direct and aliased gateway routes and rejects unsupported Pi models", async () => {
  await withAgentConfigRuntime(async () => {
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
        error:
          "Pi needs a known context limit above 16,384 tokens and an output limit that fits it.",
      },
    );
  });
});

it.concurrent("renders long model lists with scroll handling, hover tips, and provider status", async () => {
  await withAgentConfigRuntime(async () => {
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
    harness.menu.hidden = new Set(["model-1"]);
    harness.menu.open = "model";
    viewOf(harness);
    assert.equal(virtualRowsOf(harness).length, 40);
    const firstRows = virtualTreeText(harness, { start: 0, end: 6 });
    assert.match(firstRows, /agent-launch-options--model-selection-item-model-0/);

    assert.equal(
      harness.runtime.handlers.some(([name]) => name === "on_scroll_wheel"),
      true,
    );
    const rowRoots = virtualRowsOf(harness, { start: 0, end: 6 }).map((row) =>
      plain(nodeOf(row as Element)),
    ) as Array<{ n: string; c?: [string, unknown[]][] }>;
    assert.equal(rowRoots.length, 6);
    for (const root of rowRoots) {
      assert.equal(root.n, "div");
      assert.deepEqual(root.c?.find(([name]) => name === "h")?.[1], [LIST_ITEM.height]);
      assert.ok(root.c?.some(([name]) => name === "flex_none"));
    }

    const withTip = virtualTreeText(harness, { start: 0, end: 6 });
    assert.match(withTip, /agent-launch-options--model-hover-card-trigger-model-0/);
    assert.match(withTip, /HoverCard/);
    assert.match(withTip, /Model 0/);

    harness.menu.open = "provider";
    const providerTree = nodeOf(
      ProviderList({
        providers: harness.menu.providers,
        providerId: harness.menu.providerId,
        setProvider: () => {},
        openProviders: () => {},
      }),
    );
    assert.deepEqual(duplicateRecordedIds(providerTree), []);
    assert.ok(
      renderedIds(providerTree).has(`${AGENT_LAUNCH_OPTIONS__PROVIDER_ITEM_ID_PREFIX}local`),
    );
    const providerText = JSON.stringify(plain(providerTree));
    const providerIconText = JSON.stringify(
      plain(nodeOf(ProviderIcon({ record: harness.menu.providers.local }))),
    );
    assert.match(providerText, /Add More/);
  });
});

it.concurrent("hands a 200-model provider catalog to one virtual list on the first render", async () => {
  await withAgentConfigRuntime(async () => {
    const ids = [
      "~vendor/model:free",
      "vendor/model.with.dots",
      ...Array.from({ length: 198 }, (_, index) => `vendor/model-${index}`),
    ];
    const harness = startWorld(
      {
        key: "pi",
        argv: ["pi"],
        files: {
          "/home/model-providers.json": JSON.stringify({
            kilo: {
              name: "kilo",
              host: "https://example.com/v1",
              apiKey: "k",
              models: ids,
              modelInfo: Object.fromEntries(
                ids.map((id) => [
                  id,
                  { contextWindow: 128_000, maxTokens: 8_192, supportedFeatures: ["tools"] },
                ]),
              ),
              selectedModel: { pi: "vendor/model-0" },
            },
          }),
        },
      },
      [],
      true,
    );
    harness.menu.init({}, asContext(harness.cx));
    await settle(harness);
    harness.menu.setProvider("kilo", asContext(harness.cx));
    await settle(harness);
    assert.equal(harness.menu.model, "vendor/model-0");
    const build = vi.spyOn(harness.menu, "modelListOptions");
    harness.menu.modelSelectionField();
    assert.equal(build.mock.calls.length, 1);
    build.mockRestore();
    assert.deepEqual(
      harness.menu.modelClassification.free.map((model) => model.id),
      ["~vendor/model:free"],
    );
    assert.deepEqual(
      harness.menu.groupOption()?.groups.map((group) => group.id),
      ["all", "free", "paid"],
    );

    const tree = viewOf(harness);
    assert.equal(renderedIds(tree).has(AGENT_SETTINGS__MODEL_SEARCH_INPUT_ID), true);
    assert.equal(
      [...renderedIds(tree)].some((id) =>
        id.startsWith(AGENT_SETTINGS__MODEL_SELECTION_ITEM_ID_PREFIX),
      ),
      false,
    );
    assert.equal(harness.runtime.virtual?.count, ids.length);
    assert.equal(harness.runtime.virtual?.sizes, LIST_ITEM.height + LIST_ITEM.gap);
    assert.equal(harness.runtime.virtual?.key(ids.length - 1), `model-${ids[ids.length - 1]}`);
    assert.equal(virtualRowsOf(harness, { start: 0, end: 6 }).length, 6);
    const farText = virtualTreeText(harness, { start: ids.length - 3, end: ids.length });
    assert.match(farText, /vendor\/model-197/);
    assert.equal(harness.runtime.timers.length, 0);

    harness.menu.modelSearchInput.set("MODEL-197");
    assert.equal(harness.menu.modelSearch, "MODEL-197");
    viewOf(harness);
    assert.equal(harness.menu.allShownModels().length, 1);
    assert.equal(harness.runtime.virtual?.count, 1);
    assert.equal(virtualRowsOf(harness).length, 1);
    await clickModelRow(harness, "model-vendor/model-197");
    assert.equal(harness.menu.model, "vendor/model-197");
  });
});

it.concurrent("model list rows register no handlers, so the host can build them while it lays the list out", async () => {
  await withAgentConfigRuntime(async () => {
    const harness = startWorld({ key: "opencode", argv: ["opencode"], checking: true });
    harness.menu.init({}, asContext(harness.cx));
    harness.menu.models = Array.from({ length: 30 }, (_, index) => ({
      id: `m${index}`,
      label: `M${index}`,
      group: "paid",
      efforts: [],
    }));
    harness.menu.hidden = new Set(["m28", "m29"]);
    harness.menu.showHidden = true;
    harness.menu.modelGroup = "all";
    harness.menu.modelList();
    const list = harness.runtime.virtual;
    assert.ok(list);
    assert.equal(list.count, 31);
    const before = harness.runtime.handlers.length;
    const rows = list.render({ start: 25, end: 31 });
    assert.equal(rows.length, 6);
    assert.match(
      JSON.stringify(plain(rows.map((row) => nodeOf(row as Element)))),
      /hidden-models-collapsible-panel/,
    );
    assert.deepEqual(
      harness.runtime.handlers.slice(before).map(([name]) => name),
      [],
    );
  });
});

it.concurrent.each([
  { index: 0, label: "Model with a long vendor prefix 0" },
  { index: 12, label: "Model with a long vendor prefix 12" },
  { index: 15, label: "Model with a long vendor prefix 14" },
])(
  "model row $index shows $label in the shared hover card left of the list, never over the next row or its buttons",
  async ({ index, label }) => {
    await withAgentConfigRuntime(async () => {
      const harness = startWorld({ key: "opencode", argv: ["opencode"], checking: true });
      harness.menu.init({}, asContext(harness.cx));
      harness.menu.models = Array.from({ length: 15 }, (_, model) => ({
        id: `m${model}`,
        label: `Model with a long vendor prefix ${model}`,
        group: "paid",
        efforts: [],
      }));
      harness.menu.hidden = new Set(["m14"]);
      harness.menu.showHidden = true;
      harness.menu.modelGroup = "all";
      const [row] = virtualRowsOf(harness, { start: index, end: index + 1 });
      const text = JSON.stringify(plain(nodeOf(row as Element)));
      assert.ok(text.includes('"n":"HoverCard"'));
      assert.ok(text.includes(JSON.stringify(["anchor", ["right_center"]])));
      assert.ok(text.includes(JSON.stringify(["open_delay", [0]])));
      assert.ok(text.includes(JSON.stringify(["max_w", [260]])));
      assert.ok(text.includes(JSON.stringify(label)));
      assert.equal(text.includes('["tooltip"'), false);
    });
  },
);

it.concurrent.each([
  {
    key: "model-m3",
    onVisibilityToggle: false,
    expected: { model: "m3", hidden: [], showHidden: false },
  },
  {
    key: "model-m3",
    onVisibilityToggle: true,
    expected: { model: "m0", hidden: ["m3"], showHidden: false },
  },
  {
    key: "hidden",
    onVisibilityToggle: false,
    expected: { model: "m0", hidden: ["m12"], showHidden: true },
  },
  {
    key: "model-gone",
    onVisibilityToggle: false,
    expected: { model: "m0", hidden: [], showHidden: false },
  },
])(
  "clicking row $key with the visibility toggle pressed $onVisibilityToggle",
  async ({ key, onVisibilityToggle, expected }) => {
    await withAgentConfigRuntime(async () => {
      const harness = startWorld({ key: "opencode", argv: ["opencode"], checking: true });
      harness.menu.init({}, asContext(harness.cx));
      harness.menu.models = Array.from({ length: 13 }, (_, index) => ({
        id: `m${index}`,
        label: `M${index}`,
        group: "paid",
        efforts: [],
      }));
      harness.menu.modelGroup = "all";
      harness.menu.model = "m0";
      if (key === "hidden") harness.menu.hidden = new Set(["m12"]);
      const scrollToItem = vi.spyOn(harness.menu.modelListScroll, "scroll_to_item");
      await clickModelRow(harness, key, onVisibilityToggle);
      assert.equal(harness.menu.model, expected.model);
      assert.deepEqual([...harness.menu.hidden], expected.hidden);
      assert.equal(harness.menu.showHidden, expected.showHidden);
      assert.equal(harness.menu.modelListPressOnVisibility, false);
      assert.deepEqual(scrollToItem.mock.calls, []);
    });
  },
);

it.concurrent.each([
  {
    action: "typing a search",
    run: (harness: AgentConfigHarness) => harness.menu.modelSearchInput.set("M1"),
    scrollsToTop: true,
  },
  {
    action: "clearing the search",
    run: (harness: AgentConfigHarness) => harness.menu.clearModelSearch(asContext(harness.cx)),
    scrollsToTop: true,
  },
  {
    action: "choosing a group tab",
    run: (harness: AgentConfigHarness) => {
      viewOf(harness);
      handlerNamed(harness, `${AGENT_LAUNCH_OPTIONS__MODEL_GROUP_ITEM_ID_PREFIX}free`)(
        {},
        asContext(harness.cx),
      );
    },
    scrollsToTop: true,
  },
  {
    action: "a refreshed catalog",
    run: (harness: AgentConfigHarness) => {
      harness.menu.models = [
        ...(harness.menu.models ?? []),
        { id: "new", label: "New", group: "paid", efforts: [] },
      ];
    },
    scrollsToTop: false,
  },
  {
    action: "hiding a model",
    run: (harness: AgentConfigHarness) => harness.menu.toggleModelVisibility("paid-3"),
    scrollsToTop: false,
  },
  {
    action: "selecting a model",
    run: (harness: AgentConfigHarness) => clickModelRow(harness, "model-paid-3"),
    scrollsToTop: false,
  },
])("$action scrolls the model list to the top: $scrollsToTop", async ({ run, scrollsToTop }) => {
  await withAgentConfigRuntime(async () => {
    const harness = startWorld({ key: "opencode", argv: ["opencode"], checking: true });
    harness.menu.init({}, asContext(harness.cx));
    harness.menu.models = [
      ...Array.from({ length: 12 }, (_, index) => ({
        id: `free-${index}`,
        label: `Free ${index}`,
        group: "free",
        free: true,
        efforts: [],
      })),
      ...Array.from({ length: 12 }, (_, index) => ({
        id: `paid-${index}`,
        label: `Paid ${index}`,
        group: "paid",
        efforts: [],
      })),
    ];
    harness.menu.modelGroup = "all";
    harness.menu.modelSearchInput.set("");
    const scrollToItem = vi.spyOn(harness.menu.modelListScroll, "scroll_to_item");
    await run(harness);
    assert.equal(scrollToItem.mock.calls.length > 0, scrollsToTop);
    assert.ok(scrollToItem.mock.calls.every(([index]) => index === 0));
  });
});

it.concurrent("search filters models by label and id, composing with group and hidden sections", async () => {
  await withAgentConfigRuntime(async () => {
    const harness = startWorld({ key: "opencode", argv: ["opencode"], checking: true });
    harness.menu.init({}, asContext(harness.cx));
    harness.menu.models = [
      { id: "acme/alpha", label: "Alpha.tsv", group: "free", free: true, efforts: [] },
      { id: "acme/beta", label: "Beta", group: "paid", efforts: [] },
      { id: "acme/gamma", label: "Gamma Alpha", group: "free", free: true, efforts: [] },
      { id: "acme/delta", label: "Delta", group: "paid", efforts: [] },
    ];
    harness.menu.hidden = new Set(["acme/gamma"]);
    harness.menu.modelGroup = "all";

    assert.deepEqual(
      harness.menu.shownModels().map((model) => model.id),
      ["acme/alpha", "acme/beta", "acme/gamma", "acme/delta"],
    );

    harness.menu.modelSearchInput.set("ALPHA");
    assert.deepEqual(
      harness.menu.shownModels().map((model) => model.id),
      ["acme/alpha", "acme/gamma"],
    );

    harness.menu.modelSearchInput.set("acme/BETA");
    assert.deepEqual(
      harness.menu.shownModels().map((model) => model.id),
      ["acme/beta"],
    );

    harness.menu.modelGroup = "free";
    harness.menu.modelSearchInput.set("beta");
    assert.deepEqual(harness.menu.shownModels(), []);

    harness.menu.modelSearchInput.set("alpha");
    viewOf(harness);
    const collapsedRows = modelListRows(
      harness.menu.allShownModels(),
      harness.menu.hidden,
      harness.menu.showHidden,
    );
    assert.equal(collapsedRows.length, 2);
    assert.deepEqual(
      collapsedRows.map((row, index) => modelListRowKey(row, index)),
      ["model-acme/alpha", "hidden"],
    );
    assert.equal(virtualRowsOf(harness).length, 2);

    harness.menu.showHidden = true;
    viewOf(harness);
    const expandedRows = modelListRows(
      harness.menu.allShownModels(),
      harness.menu.hidden,
      harness.menu.showHidden,
    );
    assert.deepEqual(
      expandedRows.map((row, index) => modelListRowKey(row, index)),
      ["model-acme/alpha", "hidden", "model-acme/gamma"],
    );
    assert.equal(virtualRowsOf(harness).length, 3);

    harness.menu.modelSearchInput.set("");
    harness.menu.modelGroup = "all";
    harness.menu.showHidden = false;
    assert.equal(harness.menu.shownModels().length, 4);
  });
});

it.concurrent.each([
  {
    key: "opencode",
    models: [
      { id: "acme/alpha", label: "Alpha", group: "free", free: true, efforts: [] },
      { id: "acme/beta", label: "Beta", group: "paid", efforts: [] },
      { id: "acme/gamma", label: "Gamma", group: "free", free: true, efforts: [] },
    ],
    expectedIds: ["acme/alpha", "acme/gamma"],
  },
  {
    key: "claude",
    models: [
      { id: "c1", label: "Claude One", efforts: [] },
      { id: "c2", label: "Claude Two", efforts: [] },
    ],
    expectedIds: ["c1", "c2"],
  },
] as const)(
  "empty search shows every model in the default group for $key and materialises rows",
  async ({ key, models, expectedIds }) => {
    await withAgentConfigRuntime(async () => {
      const harness = startWorld({ key, argv: [key], checking: true });
      harness.menu.init({}, asContext(harness.cx));
      harness.menu.models = [...models];
      assert.equal(harness.menu.modelGroup, key === "opencode" ? "free" : null);
      assert.equal(harness.menu.modelSearch, "");
      assert.equal(harness.menu.modelSearchInput.value(), "");
      assert.deepEqual(
        harness.menu.allShownModels().map((model) => model.id),
        [...expectedIds],
      );
      viewOf(harness);
      assert.equal(harness.menu.modelSearch, "");
      const rows = virtualRowsOf(harness, { start: 0, end: expectedIds.length });
      assert.equal(rows.length, expectedIds.length);
      assert.match(virtualTreeText(harness, { start: 0, end: 1 }), new RegExp(expectedIds[0]));
      const tree = virtualTreeText(harness);
      for (const id of expectedIds) assert.ok(tree.includes(`model-selection-item-${id}`), id);
    });
  },
);

it.concurrent("effort thumb and gradient cover slide via animated px and the tooltip sits above the thumb", async () => {
  await withAgentConfigRuntime(async () => {
    const harness = startWorld({ key: "codex", argv: ["codex"], checking: true });
    harness.menu.init({}, asContext(harness.cx));
    harness.menu.models = [
      { id: "m1", label: "Model One", efforts: ["low", "high"], fallbackEffort: "high" },
    ];
    harness.menu.model = "m1";
    harness.menu.effort = "low";
    harness.menu.hotTip = "effort-high";
    harness.menu.measureEffortTrack({ width: 200 }, asContext(harness.cx));
    harness.menu.beginEffortSlide(asContext(harness.cx), "high");
    harness.menu.effort = "high";
    assert.equal(harness.menu.effortSlidePx, 0);
    const view = viewOf(harness);
    const tree = JSON.stringify(view);
    const thumb = findById(view, "agent-launch-options--effort-thumb");
    assert.deepEqual(callArgs(thumb, "left"), [0]);
    assert.ok(tree.includes('["left",[0]]'), "gray cover shares the animated left");
    assert.ok(tree.includes('"High"'));
    await settle(harness);
    assert.equal(harness.menu.effortSlidePx, null);
    const settledThumb = findById(viewOf(harness), "agent-launch-options--effort-thumb");
    assert.deepEqual(callArgs(settledThumb, "left"), [200]);

    harness.menu.hotTip = "effort-low";
    const hoveredTree = JSON.stringify(viewOf(harness));
    assert.ok(hoveredTree.includes('"Low"'), "non-selected point shows its own popup label");
    harness.menu.hotTip = null;
    assert.equal(JSON.stringify(viewOf(harness)).includes('"Low"'), false);
    const topMatch = tree.match(/\["top",\[(-?\d+)\]\]/g) ?? [];
    assert.ok(
      topMatch.some((entry) => Number(entry.match(/\[(-?\d+)\]/)?.[1]) < 0),
      `negative popup top expected in ${topMatch.join(",")}`,
    );
  });
});

it.concurrent("refresh keeps the current catalog untouched when the fetched list is identical", async () => {
  await withAgentConfigRuntime(async () => {
    const harness = startWorld({ key: "codex", argv: ["codex"], checking: true });
    harness.menu.init({}, asContext(harness.cx));
    const original = [
      { id: "m1", label: "Model One", efforts: ["low"], fallbackEffort: "low" },
      { id: "m2", label: "Model Two", efforts: [], fallbackEffort: "" },
    ];
    harness.menu.models = original;
    harness.menu.modelsFromSeed = true;
    harness.menu.model = "m1";
    harness.menu.listModels = async () =>
      original.map((model) => ({ ...model, efforts: [...model.efforts] }));
    harness.menu.refresh(asContext(harness.cx));
    await settle(harness);
    assert.equal(harness.menu.models, original);
    assert.equal(harness.menu.modelsFromSeed, true);
    assert.equal(harness.menu.model, "m1");
    assert.equal(harness.menu.refreshing, false);

    harness.menu.listModels = async () => [
      { id: "m1", label: "Model One renamed", efforts: ["low"], fallbackEffort: "low" },
      { id: "m2", label: "Model Two", efforts: [], fallbackEffort: "" },
    ];
    harness.menu.refresh(asContext(harness.cx));
    await settle(harness);
    assert.notEqual(harness.menu.models, original);
    assert.equal(harness.menu.modelsFromSeed, false);
    assert.equal(harness.menu.model, "m1");
    assert.equal(harness.menu.refreshing, false);
  });
});

it.concurrent("renders an icon-only refresh button whose label only appears in its hover tooltip", async () => {
  await withAgentConfigRuntime(async () => {
    const harness = startWorld({ key: "codex", argv: ["codex"], checking: true });
    harness.menu.init({}, asContext(harness.cx));
    harness.menu.models = [{ id: "m1", label: "Model One", efforts: [], fallbackEffort: "" }];
    const plainTree = JSON.stringify(viewOf(harness));
    assert.match(plainTree, /refresh-model-list-button/);
    assert.match(plainTree, /refresh-cw\.svg/);
    assert.doesNotMatch(plainTree, /↻ Refresh list/);
    assert.doesNotMatch(plainTree, new RegExp(`\\["spin",\\[${SPINNER__PERIOD_MS}\\]\\]`));

    const hover = handlerNamed(
      harness,
      AGENT_LAUNCH_OPTIONS__REFRESH_MODEL_LIST_BUTTON_ID,
      "on_hover",
    );
    await hover(true, asContext(harness.cx));
    assert.match(JSON.stringify(viewOf(harness)), /Refresh list/);

    harness.menu.refreshing = true;
    const refreshingTree = JSON.stringify(viewOf(harness));
    assert.match(refreshingTree, /Refreshing…/);
    assert.match(refreshingTree, new RegExp(`\\["spin",\\[${SPINNER__PERIOD_MS}\\]\\]`));
  });
});

it.concurrent("renders model group tabs without an invalid tablist role", async () => {
  await withAgentConfigRuntime(async () => {
    const harness = startWorld({ key: "opencode", argv: ["opencode"], checking: true });
    harness.menu.init({}, asContext(harness.cx));
    harness.menu.models = [
      { id: "acme/free", label: "Free", group: "free", free: true, efforts: [] },
      { id: "acme/paid", label: "Paid", group: "paid", efforts: [] },
    ];
    harness.menu.modelGroup = "all";
    const tree = JSON.stringify(viewOf(harness));
    assert.doesNotMatch(tree, /tablist/);
    assert.match(tree, /\["accessibility_label",\["Model group"\]\]/);
    assert.match(tree, /\["role",\["button"\]\]/);
  });
});

it.concurrent("aligns the provider and model header rows in the side-by-side columns", async () => {
  await withAgentConfigRuntime(async () => {
    const harness = startWorld({ key: "codex", argv: ["codex"], checking: true });
    harness.menu.init({}, asContext(harness.cx));
    harness.menu.models = Array.from({ length: 8 }, (_value, index) => ({
      id: `m${index}`,
      label: `Model ${index}`,
      efforts: [],
      fallbackEffort: "",
    }));

    type Plain = { n?: string; c?: [string, unknown[]][] };
    const findPath = (value: unknown, id: string, trail: Plain[] = []): Plain[] | undefined => {
      if (Array.isArray(value)) {
        for (const item of value) {
          const found = findPath(item, id, trail);
          if (found) return found;
        }
        return undefined;
      }
      if (typeof value !== "object" || value === null) return undefined;
      const node = value as Plain;
      const next = [...trail, node];
      if (node.c?.some(([name, args]) => name === "id" && args[0] === id)) return next;
      for (const item of Object.values(value)) {
        const found = findPath(item, id, next);
        if (found) return found;
      }
      return undefined;
    };
    const headerHeightNear = (id: string, tree: unknown = viewOf(harness)): unknown => {
      const path = findPath(tree, id);
      assert.ok(path, `rendered ${id}`);
      for (let index = path.length - 2; index >= 0; index -= 1) {
        const height = path[index].c?.find(([name]) => name === "h")?.[1];
        if (height) return height;
      }
      return undefined;
    };

    assert.deepEqual(
      headerHeightNear("agent-launch-options--control-hover-card-trigger-source-head"),
      [LIST_ITEM.height],
    );
    assert.deepEqual(
      headerHeightNear("agent-launch-options--control-hover-card-trigger-model-head"),
      [LIST_ITEM.height],
    );

    const providerViewportPx = viewportHeight(VISIBLE_ITEM_COUNT, LIST_ITEM.height, LIST_ITEM.gap);
    const expectedExtraPx = modelListFrameHeightPx(8) - providerViewportPx;
    const spacerHeights = (tree: unknown): number[] => {
      const heights: number[] = [];
      const walk = (value: unknown): void => {
        if (Array.isArray(value)) {
          value.forEach(walk);
          return;
        }
        if (typeof value !== "object" || value === null) return;
        const node = value as Plain;
        const ops = node.c?.map(([name]) => name) ?? [];
        const height = node.c?.find(([name]) => name === "h")?.[1]?.[0];
        if (
          node.n === "div" &&
          ops.length > 0 &&
          ops.every((op) => op === "h" || op === "w_full") &&
          typeof height === "number" &&
          height === expectedExtraPx
        )
          heights.push(height);
        Object.values(value).forEach(walk);
      };
      walk(tree);
      return heights;
    };
    const responsiveTree = viewOf(harness);
    assert.deepEqual(spacerHeights(responsiveTree), [expectedExtraPx]);
    assert.equal(
      providerViewportPx + expectedExtraPx,
      modelListFrameHeightPx(harness.menu.allShownModels().length),
    );
    assert.equal(virtualRowsOf(harness).length, 8);

    const stacked = harness.menu.providerRow(false);
    assert.equal(
      headerHeightNear(
        "agent-launch-options--control-hover-card-trigger-source-head",
        plain(nodeOf(stacked)),
      ),
      undefined,
    );
    assert.deepEqual(spacerHeights(plain(nodeOf(stacked))), []);
  });
});

it.concurrent("drops a preview job whose signature changed before it resolved", async () => {
  await withAgentConfigRuntime(async () => {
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
});

it.concurrent("records a preview build failure and prefixes HERDR_ENV=1 by default", async () => {
  await withAgentConfigRuntime(async () => {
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
});

it.concurrent("reports save conflicts and write failures and clears the error after a successful save", async () => {
  await withAgentConfigRuntime(async () => {
    const subject = subjectFor();
    subject.settingsContext = { key: "claude" };
    subject.snapshot = JSON.stringify({ claude: { model: "old-model" } });
    setAgentConfigHerdrGlobal("__herdrReadTextFile", async () =>
      JSON.stringify({ claude: { model: "new-model" } }),
    );
    subject.persistModelSelectionAndVisibility();
    await subject.saving;
    assert.match(subject.settingsSaveError ?? "", /changed on disk/);

    setAgentConfigHerdrGlobal("__herdrReadTextFile", async () => subject.snapshot);
    setAgentConfigHerdrGlobal("__herdrWriteTextFile", async () => {
      throw new Error("disk full");
    });
    subject.persistModelSelectionAndVisibility();
    await subject.saving;
    assert.equal(subject.settingsSaveError, "disk full");

    setAgentConfigHerdrGlobal("__herdrWriteTextFile", async () => null);
    subject.persistModelSelectionAndVisibility();
    await subject.saving;
    assert.equal(subject.settingsSaveError, null);

    const standalone = subjectFor();
    standalone.snapshot = "{}";
    setAgentConfigHerdrGlobal("__herdrWriteTextFile", async () => {
      throw new Error("read-only");
    });
    standalone.persistModelSelectionAndVisibility();
    await standalone.saving;
    assert.equal(standalone.settingsSaveError, null);
  });
});

it.concurrent("validates style names and cancels naming from the selector and the Escape key", async () => {
  await withAgentConfigRuntime(async () => {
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
});

it.concurrent("renders selector, checklist, grouped-model, and mixed editor controls", async () => {
  await withAgentConfigRuntime(async () => {
    const codex = startWorld({ key: "codex", argv: ["codex"], checking: true });
    codex.menu.init({}, asContext(codex.cx));
    codex.menu.models = [
      { id: "fast-model", label: "Fast model", efforts: ["low", "high"], fast: true },
      { id: "plain-model", label: "Plain model", efforts: [] },
    ];
    codex.menu.model = "fast-model";
    assert.ok(codex.menu.renderOptionField("model"));
    assert.ok(codex.menu.renderOptionField("effort"));
    assert.ok(codex.menu.renderOptionField("fast"));
    codex.menu.model = "plain-model";
    assert.equal(codex.menu.renderOptionField("effort"), null);
    codex.menu.model = "fast-model";
    assert.ok(codex.menu.selectFieldGroup(["model", "effort", "fast"]).length > 0);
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
    assert.ok(opencode.menu.modelGroupTabs());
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
    delete claude.menu.editors.agents;
    assert.deepEqual(optionEditorElements(claude.menu, "agents"), []);
    assert.equal(optionEditorElements(claude.menu, "systemPrompt").length, 2);
    assert.ok(claude.menu.renderOptionField("advisorModel"));
    assert.ok(claude.menu.renderOptionField("outputStyle"));
    assert.ok(claude.menu.renderOptionSelectionList("advisorModel"));
  });
});

it.concurrent.each([
  {
    name: "a legacy codexOff preset with a config.toml",
    files: { "/home/.codex/config.toml": '[mcp_servers.alpha]\n[mcp_servers."quoted name"]\n' },
  },
  { name: "a legacy codexOff preset without a config.toml", files: {} },
])(
  "adds no disable or MCP arguments for $name",
  async ({ files }) => {
    await withAgentConfigRuntime(async () => {
      const harness = startWorld({ key: "codex", argv: ["codex"], checking: true, files });
      harness.menu.init({}, asContext(harness.cx));
      harness.menu.values.codexOff = ["apps", "mcp", "plugins"];
      const built = await harness.menu.buildAgentLaunchCommand({ argv: ["codex"] });
      assert.ok("argv" in built);
      assert.equal(
        built.argv?.some(
          (argument) => argument === "--disable" || argument.startsWith("mcp_servers."),
        ),
        false,
      );
    });
  },
  60_000,
);

it.concurrent("reads a malformed agent-manager.json as no disabled agents with HERDR_ENV on", async () => {
  await withAgentConfigRuntime(async () => {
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
      files: { "/home/agent-manager.json": '{"disabled":["pi"],"herdrEnv":false}' },
    });
    assert.deepEqual(await readManagerSettings(), {
      disabled: new Set(["pi"]),
      herdrEnv: false,
    });
  });
});

it.concurrent("refuses to save when agent-config.json is valid JSON but not an object", async () => {
  await withAgentConfigRuntime(async () => {
    const subject = subjectFor();
    subject.settingsContext = { key: "claude" };
    subject.snapshot = "{}";
    for (const text of ["[]", "null"]) {
      setAgentConfigHerdrGlobal("__herdrReadTextFile", async () => text);
      enqueueSettingsWrite(subject, () => {});
      await subject.saving;
      assert.equal(subject.settingsSaveError, "Invalid agent-config.json");
    }
    setAgentConfigHerdrGlobal("__herdrReadTextFile", async () => "[]");
    subject.persistModelSelectionAndVisibility();
    await subject.saving;
    assert.equal(subject.settingsSaveError, "Invalid agent-config.json");
  });
});

it.concurrent("selects a provider from the source list and opens provider settings from Add More", async () => {
  await withAgentConfigRuntime(async () => {
    const harness = await openedWorld(
      AGENT_CONFIG_WORLDS["codex, fresh cache, providers, saved choices"],
    );
    const menu = harness.menu;
    menu.open = "provider";
    harness.runtime.handlers.length = 0;
    ProviderList({
      providers: menu.providers,
      providerId: menu.providerId,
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
});

it.concurrent("picks an output style from its list and starts a new style from the same list", async () => {
  await withAgentConfigRuntime(async () => {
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
});

it.concurrent("opens and closes the model and effort selectors from their boxes", async () => {
  await withAgentConfigRuntime(async () => {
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
    handlerNamed(harness, AGENT_LAUNCH_OPTIONS__EFFORT_SELECT_TRIGGER_ID)(
      {},
      asContext(harness.cx),
    );
    assert.equal(harness.menu.open, "effort");
  });
});

it.concurrent("uses Agent Settings scoped IDs for its option selectors", async () => {
  await withAgentConfigRuntime(async () => {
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
});

it.concurrent("shows the open selector list under its row of controls", async () => {
  await withAgentConfigRuntime(async () => {
    const harness = startWorld({ key: "codex", argv: ["codex"], checking: true });
    harness.menu.init({}, asContext(harness.cx));
    harness.menu.models = FAST_MODELS;
    harness.menu.model = "fast-model";

    harness.menu.open = "model";
    const modelRows = harness.menu.selectFieldGroup(["model", "effort"]);
    assert.equal(modelRows.length, 2);
    assert.match(treeText([modelRows[1]]) + virtualTreeText(harness), /Plain model/);

    harness.menu.open = "effort";
    const effortRows = harness.menu.selectFieldGroup(["model", "effort"]);
    assert.equal(effortRows.length, 2);
    assert.match(treeText([effortRows[1]]), /High/);
    assert.doesNotMatch(treeText([effortRows[1]]), /Plain model/);
  });
});

it.concurrent("saves a JSON editor as formatted JSON and records the parse error on a failed save", async () => {
  await withAgentConfigRuntime(async () => {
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
});

it.concurrent("labels the JSON editor badge as an error, unsaved changes, or valid JSON", async () => {
  await withAgentConfigRuntime(async () => {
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
});

it.concurrent("renders an editor option that is not part of a paired row as its own editor", async () => {
  await withAgentConfigRuntime(async () => {
    const harness = await openedWorld(AGENT_CONFIG_WORLDS["claude, styles and editors"]);
    const body = harness.menu.sectionBody({ title: "ADVANCED", options: ["systemPrompt"] });
    assert.match(treeText([body]), /Append system prompt/);
    assert.match(treeText([body]), /agent-launch-options--save-option-editor-button-systemPrompt/);
  });
});

it.concurrent("clears a hover tip only when the pointer leaves the tip that is showing", async () => {
  await withAgentConfigRuntime(async () => {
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
});

it.concurrent("opens full agent settings from the header and closes the popup", async () => {
  await withAgentConfigRuntime(async () => {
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
});

it.concurrent("shows a loading line without gating the sections until models arrive and the load error once they fail", async () => {
  await withAgentConfigRuntime(async () => {
    const harness = startWorld({ key: "claude", argv: ["claude"], checking: true });
    harness.menu.init({}, asContext(harness.cx));
    assert.equal(harness.menu.models, null);

    const loading = treeText([renderSettingsOf(harness, ["claude"])]);
    assert.match(loading, /Loading models…/);
    assert.match(loading, /Building command…/);
    assert.match(loading, /refresh-model-list-button/);
    assert.match(loading, /HARNESS CLI ARGUMENTS/);
    assert.match(loading, /HARNESS CLI ADVANCED ARGUMENTS/);

    harness.menu.error = "Could not list models: offline";
    const failed = treeText([renderSettingsOf(harness, ["claude"])]);
    assert.match(failed, /Could not list models: offline/);
    assert.match(failed, /Command preview unavailable\./);
    assert.doesNotMatch(failed, /Loading models…/);
    assert.match(failed, /refresh-model-list-button/);
  });
});

const SEEDED_MODELS = [
  { id: "m1", label: "Model One", efforts: ["low", "high"], fallbackEffort: "high" },
  { id: "m2", label: "Model Two", efforts: ["low"], fallbackEffort: "low" },
];

function seedSharedCodexModels(model: string | null, effort: string | null): void {
  setAgentConfigHerdrGlobal("__herdrShared", (key: string) =>
    key === "agent-manager.model-seeds"
      ? { codex: { models: SEEDED_MODELS, model, effort } }
      : undefined,
  );
}

it.concurrent.each([
  ["claude", null],
  ["codex", null],
  ["opencode", null],
  ["pi", [""]],
] as const)(
  "seeds synchronous first-paint models for %s without choosing one",
  async (key, expectedIds) => {
    await withAgentConfigRuntime(async () => {
      const harness = startWorld({ key, argv: [key], checking: true });
      harness.menu.init({}, asContext(harness.cx));
      assert.deepEqual(
        harness.menu.models?.map((model) => model.id) ?? null,
        expectedIds === null ? null : [...expectedIds],
      );
      assert.equal(harness.menu.values.model, null);
      assert.equal(harness.menu.launched, false);
      const tree = JSON.stringify(viewOf(harness)) + virtualTreeText(harness);
      assert.match(tree, /refresh-model-list-button/);
      assert.match(tree, /HARNESS CLI ARGUMENTS/);
      if (expectedIds) assert.match(tree, /Default/);
    });
  },
);

it.concurrent.each([
  { seedModel: "m2", seedEffort: "low", expectedModel: "m2", expectedEffort: "low" },
  { seedModel: "gone", seedEffort: "low", expectedModel: "m1", expectedEffort: "low" },
  { seedModel: null, seedEffort: null, expectedModel: null, expectedEffort: null },
])(
  "seeds the last-known shared catalog synchronously in init",
  async ({ seedModel, seedEffort, expectedModel, expectedEffort }) => {
    await withAgentConfigRuntime(async () => {
      seedSharedCodexModels(seedModel, seedEffort);
      const harness = startWorld({ key: "codex", argv: ["codex"], checking: true });
      harness.menu.init({}, asContext(harness.cx));
      assert.deepEqual(
        harness.menu.models?.map((model) => model.id),
        ["m1", "m2"],
      );
      assert.equal(harness.menu.values.model, expectedModel);
      assert.equal(harness.menu.values.effort, expectedEffort);
      assert.equal(harness.menu.launched, false);
      const tree = JSON.stringify(viewOf(harness)) + virtualTreeText(harness);
      assert.match(tree, /agent-launch-options--refresh-model-list-button/);
      assert.match(tree, /Model One/);
      assert.match(tree, /Model Two/);
    });
  },
);

it.concurrent("seeds models in settingsContext mode without launching from the seed", async () => {
  await withAgentConfigRuntime(async () => {
    seedSharedCodexModels("m2", "low");
    const subject = subjectFor("codex");
    subject.settingsContext = { key: "codex", argv: ["codex"], launchNow: true };
    subject.init(undefined, context);
    assert.deepEqual(
      subject.models?.map((model) => model.id),
      ["m1", "m2"],
    );
    assert.equal(subject.values.model, "m2");
    subject.launchIfAsked(context);
    assert.equal(subject.launching, false);
    assert.equal(subject.launched, false);
  });
});

it.concurrent.each([
  {
    pickedId: "m2",
    savedModel: "m1",
    expectedModel: "m2",
    expectedEffort: "low",
  },
  {
    pickedId: "m1",
    savedModel: "m3",
    expectedModel: "m3",
    expectedEffort: "high",
  },
])(
  "replaces the seeded catalog when the fetch lands, keeping a still-valid selection",
  async ({ pickedId, savedModel, expectedModel, expectedEffort }) => {
    await withAgentConfigRuntime(async () => {
      seedSharedCodexModels("m1", "high");
      const fetched = [
        { id: "m2", label: "Model Two", efforts: ["low"], fallbackEffort: "low" },
        { id: "m3", label: "Model Three", efforts: ["low", "high"], fallbackEffort: "high" },
      ];
      const subject = subjectFor("codex");
      subject.choose(
        subject.models?.find((model) => model.id === pickedId),
        pickedId === "m2" ? "low" : "high",
      );
      subject.listModels = async () => fetched;

      await subject.checkCatalog(context, { model: savedModel }, undefined, undefined);

      assert.deepEqual(
        subject.models?.map((model) => model.id),
        ["m2", "m3"],
      );
      assert.equal(subject.values.model, expectedModel);
      assert.equal(subject.values.effort, expectedEffort);
      assert.equal(subject.modelsFromSeed, false);
      await subject.saving;
    });
  },
);

it.concurrent.each([
  { seeded: true, expectedIds: ["m1", "m2"], expectedError: "" },
  { seeded: false, expectedIds: null, expectedError: "Could not list models: offline" },
] as const)(
  "keeps any seeded catalog visible when loading fails (seeded=%s)",
  async ({ seeded, expectedIds, expectedError }) => {
    await withAgentConfigRuntime(async () => {
      if (seeded) seedSharedCodexModels("m1", "high");
      const harness = startWorld({
        key: "codex",
        argv: ["codex"],
        files: { "/home/agent-config.json": JSON.stringify({ codex: { model: "m1" } }) },
        exec: { version: new Error("offline"), models: new Error("offline") },
      });
      harness.menu.init({}, asContext(harness.cx));
      await settle(harness);

      assert.deepEqual(
        harness.menu.models?.map((model) => model.id) ?? null,
        expectedIds === null ? null : [...expectedIds],
      );
      assert.equal(harness.menu.error, expectedError);
      const tree = JSON.stringify(viewOf(harness)) + virtualTreeText(harness);
      assert.match(tree, /refresh-model-list-button/);
      if (expectedError) assert.match(tree, /Could not list models: offline/);
      else assert.doesNotMatch(tree, /Could not list models/);
      if (seeded) assert.match(tree, /Model One/);
    });
  },
);

it.concurrent("notes that OpenCode effort is stored as a model variant in the settings preview", async () => {
  await withAgentConfigRuntime(async () => {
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
});

it.concurrent("accepts an OpenCode model with tool support and rejects one without", async () => {
  await withAgentConfigRuntime(async () => {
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
});

it.concurrent("sets the model group from its tab and saves the choice", async () => {
  await withAgentConfigRuntime(async () => {
    const harness = await openedWorld(
      AGENT_CONFIG_WORLDS["opencode, groups, hidden models, variant file"],
    );
    const menu = harness.menu;
    assert.equal(menu.modelGroup, "paid");
    harness.runtime.handlers.length = 0;
    menu.modelGroupTabs();

    handlerNamed(harness, `${AGENT_LAUNCH_OPTIONS__MODEL_GROUP_ITEM_ID_PREFIX}free`)(
      {},
      asContext(harness.cx),
    );
    await settle(harness);
    assert.equal(menu.modelGroup, "free");
    const saved = JSON.parse(harness.runtime.files.get("/home/agent-config.json") ?? "{}");
    assert.equal(saved.opencode.group, "free");
  });
});

it.concurrent("toggles Fast only while the current model supports it", async () => {
  await withAgentConfigRuntime(async () => {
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
});

it.concurrent("saves the same codex selection and launch arguments from the popup and the settings page", async () => {
  await withAgentConfigRuntime(async () => {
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
      favorites: [],
      preset: { codexOff: ["apps", "mcp"] },
    });
  });
}, 60_000);

it.concurrent("keeps unknown saved preset keys when the popup changes a launch option", async () => {
  await withAgentConfigRuntime(async () => {
    const base = AGENT_CONFIG_WORLDS["codex, fresh cache, providers, saved choices"];
    const settingsFile = JSON.parse(base.files?.["/home/agent-config.json"] ?? "{}");
    settingsFile.codex.preset = { codexOff: ["apps"], off: ["mcp"], legacyNote: "keep me" };
    const harness = startWorld(
      {
        ...base,
        files: { ...base.files, "/home/agent-config.json": JSON.stringify(settingsFile) },
      },
      [],
      false,
    );
    harness.menu.init({}, asContext(harness.cx));
    await settle(harness);
    harness.menu.setLaunchOptionValue("fast", true, asContext(harness.cx));
    await settle(harness);
    const saved = JSON.parse(harness.runtime.files.get("/home/agent-config.json") ?? "{}");
    assert.deepEqual(saved.codex.preset, {
      codexOff: ["apps"],
      off: ["mcp"],
      legacyNote: "keep me",
      fast: true,
    });
  });
}, 60_000);

it.concurrent("the launch action bar exposes a button role and an accessible name", async () => {
  await withAgentConfigRuntime(async () => {
    const harness = startWorld({ key: "claude", argv: [], checking: true });
    harness.menu.init({}, asContext(harness.cx));
    const bar = findById(viewOf(harness), "agent-launch-options--launch-action-bar");
    assert.ok(bar);
    assert.deepEqual(callArgs(bar, "role"), ["button"]);
    assert.deepEqual(callArgs(bar, "accessibility_label"), ["Launch terminal"]);
    assert.deepEqual(callArgs(bar, "h"), [34]);
  });
});

it.concurrent("output styles loaded after the view closed are ignored", async () => {
  await withAgentConfigRuntime(async () => {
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
});

it.concurrent("the launch options and Agent Settings surfaces never render the same ID", async () => {
  await withAgentConfigRuntime(async () => {
    const world = AGENT_CONFIG_WORLDS["codex, fresh cache, providers, saved choices"];
    const launch = await openedWorld(world);
    launch.menu.models = FAST_MODELS;
    launch.menu.model = "fast-model";
    launch.menu.open = "model";
    const launchIds = renderedIds(viewOf(launch));
    for (const id of virtualTreeText(launch).matchAll(/agent-launch-options--[a-z0-9-]+/g))
      launchIds.add(id[0]);
    const settings = await openedWorld(world);
    settings.menu.settingsLoaded = true;
    settings.menu.settingsContext = { key: "codex", argv: ["codex"] };
    settings.menu.models = FAST_MODELS;
    settings.menu.model = "fast-model";
    settings.menu.open = "model";
    settings.menu.refresh(asContext(settings.cx));
    const settingsIds = renderedIds(viewOf(settings));
    for (const id of virtualTreeText(settings).matchAll(/agent-settings--[a-z0-9-]+/g))
      settingsIds.add(id[0]);
    assert.ok(launchIds.size > 0, "launch surface renders IDs");
    assert.ok(settingsIds.size > 0, "Agent Settings page renders IDs");
    assert.ok(launchIds.has("agent-launch-options--model-selection-item-fast-model"));
    assert.ok(settingsIds.has(`${AGENT_SETTINGS__MODEL_SELECTION_ITEM_ID_PREFIX}fast-model`));
    assert.deepEqual(
      [...launchIds].filter((id) => settingsIds.has(id)),
      [],
    );
  });
});
