import { APP_PREFIX } from "@/settings/definitions/app";
import { afterEach, describe, test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import type { Context } from "@/test/stubs/gpui-kit";
import { recordedElement } from "@/test/stubs/gpui-recording";
import AgentLaunchOptions from "@/app/overlays/agent-launch-options/AgentLaunchOptions.herdr";
import { createAgentConfigClass } from "@/app/overlays/agent-launch-options/agent-config-view";
import { deepaiCodeModelRun } from "@/settings/definitions/deepai-code";
import { AGENT_CONFIG_WORLDS } from "@/test/support/agent-config-worlds";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
  type AgentConfigRuntime,
  type AgentConfigWorld,
} from "@/test/support/agent-config-runtime";

vi.mock("@/test/stubs/herdr.ts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/test/stubs/herdr")>();
  const { agentConfigRuntime } = await import("@/test/support/agent-config-runtime");
  return {
    ...actual,
    readTextFile: (path: string) => Promise.resolve(agentConfigRuntime()?.files.get(path)),
  };
});

vi.mock("@/test/stubs/gpui-base.ts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/test/stubs/gpui-base")>();
  const { recordedElement } = await import("@/test/stubs/gpui-recording");
  const { agentConfigRuntime } = await import("@/test/support/agent-config-runtime");
  type Field = {
    __v: string;
    fns?: Record<string, unknown>;
    value(): string;
    set_value(next: string): void;
    set_soft_wrap(next: unknown): void;
    on(event: string, handler: unknown): void;
    focus(): void;
    release(): boolean;
  };
  const record = (entry: unknown[]) => {
    agentConfigRuntime()?.log.push(entry);
  };
  const field = (initial: string): Field => {
    const self: Field = {
      __v: initial,
      value: () => self.__v,
      set_value(next) {
        self.__v = next;
        record(["set_value", next]);
      },
      set_soft_wrap: (next) => record(["soft_wrap", next]),
      on(event, handler) {
        (self.fns ??= {})[event] = handler;
      },
      focus: () => record(["focus"]),
      release: () => true,
    };
    return self;
  };
  return {
    ...actual,
    v_flex: (...args: unknown[]) => recordedElement("v_flex", ...args),
    h_flex: (...args: unknown[]) => recordedElement("h_flex", ...args),
    TextareaState: { new: (options?: { value?: string }) => field(options?.value ?? "") },
    InputState: { new: () => field("") },
    Textarea: { new: (...args: unknown[]) => recordedElement("Textarea.new", ...args) },
    Input: { new: (...args: unknown[]) => recordedElement("Input.new", ...args) },
    Scrollbar: { vertical: (...args: unknown[]) => recordedElement("Scrollbar.vertical", ...args) },
    HoverCard: { new: (...args: unknown[]) => recordedElement("HoverCard.new", ...args) },
  };
});

type Menu =
  | InstanceType<typeof AgentLaunchOptions>
  | InstanceType<ReturnType<typeof createAgentConfigClass>>;
type Job = (cx: Context) => unknown;
type Handler = [string, (...args: unknown[]) => unknown, string?];
type Harness = {
  menu: Menu;
  cx: Context;
  argv: string[];
  handlers: Handler[];
  jobs: Job[];
  timers: [number, () => void][];
  files: Map<string, string>;
  log: unknown[][];
  runtime: AgentConfigRuntime;
};
type Field = { fns?: Record<string, (...args: unknown[]) => unknown>; __v: string };

const GOLDEN_STYLE_DIR = "/home/.claude/output-styles";
const SETTINGS = "/home/agent-config.json";
const MODEL_VARIANT = "/home/.local/state/opencode/model.json";
const CODEX_ARGV = ["codex", "--no-daemon", "-m", "m3", "-c", "model_reasoning_effort=low"];

const world = (name: string): AgentConfigWorld => {
  const found = AGENT_CONFIG_WORLDS[name];
  if (!found) throw new Error(`no world named ${name}`);
  return found;
};

function start(scenario: AgentConfigWorld, log: unknown[][], settingsPage = false): Harness {
  const runtime = setAgentConfigRuntime(scenario, log);
  const jobs: Job[] = [];
  const timers: [number, () => void][] = [];
  const cx = {
    notify: () => {
      log.push(["notify"]);
    },
    spawn: (job: Job) => {
      jobs.push(job);
    },
    timer: {
      after: (ms: number, fn: () => void) => {
        timers.push([ms, fn]);
      },
    },
    stop_propagation: () => {
      log.push(["stop"]);
    },
  } as Context;
  const Standalone = createAgentConfigClass();
  const menu: Menu =
    settingsPage || scenario.managerCopy ? new Standalone() : new AgentLaunchOptions();
  return {
    menu,
    cx,
    argv: scenario.argv,
    handlers: runtime.handlers,
    jobs,
    timers,
    files: runtime.files,
    log,
    runtime,
  };
}

const flush = () => new Promise((resolve) => setImmediate(resolve));

async function settle(harness: Harness): Promise<void> {
  for (let round = 0; round < 6; round++) {
    for (const job of harness.jobs.splice(0)) await job(harness.cx);
    for (const [, fn] of harness.timers.splice(0)) fn();
    await harness.menu.saving;
    await harness.menu.savingProvider;
    await flush();
  }
}

async function opened(scenario: AgentConfigWorld): Promise<Harness> {
  const harness = start(scenario, []);
  harness.menu.init({}, harness.cx);
  await settle(harness);
  harness.log.length = 0;
  return harness;
}

async function initialized(scenario: AgentConfigWorld): Promise<Harness> {
  const harness = start(scenario, []);
  harness.menu.init({}, harness.cx);
  await settle(harness);
  return harness;
}

function fieldOf(value: unknown): Field {
  const state: unknown = (value as { state?: unknown } | null)?.state;
  return (state ?? value) as Field;
}

function setRaw(field: unknown, text: string): void {
  Object.assign(fieldOf(field), { __v: text });
}

function kinds(log: unknown[][]): unknown[] {
  return log.map((entry) => entry[0]);
}

function runs(log: unknown[][]): unknown[][] {
  return log.filter((entry) => entry[0] === "run");
}

function writesTo(log: unknown[][], path: string): unknown[][] {
  return log.filter((entry) => entry[0] === "write" && entry[1] === path);
}

function parsed(text: string | undefined): Record<string, Record<string, unknown>> {
  return JSON.parse(text ?? "{}") as Record<string, Record<string, unknown>>;
}

afterEach(() => {
  clearAgentConfigRuntime();
  vi.unstubAllGlobals();
});

describe("codex with saved choices and providers", () => {
  test("launch runs the exact argv, closes the overlay after the terminal opens, and saves the choices", async () => {
    const w = await opened(world("codex, fresh cache, providers, saved choices"));
    await w.menu.launch(w.cx);
    await settle(w);
    assert.deepEqual(runs(w.log), [
      [
        "run",
        "tab.new",
        { space: "s1", folder: "/repo", argv: ["env", "HERDR_ENV=1", ...CODEX_ARGV] },
      ],
      ["run", "tab.move", { index: 1 }],
    ]);
    assert.deepEqual(kinds(w.log), [
      "run",
      "run",
      "setShared",
      "setShared",
      "closeOverlay",
      "closeOverlay",
      "write",
    ]);
    assert.deepEqual(w.log[2], ["setShared", `${APP_PREFIX}-agent-launch-options`, null]);
    assert.deepEqual(w.log[3], ["setShared", `${APP_PREFIX}-new-tab-menu.bounds`, null]);
    assert.deepEqual(w.log[4], ["closeOverlay", "ov"]);
    assert.deepEqual(w.log[5], ["closeOverlay", "menu"]);
    assert.equal(w.menu.launching, true);
  });

  test("a second launch while the first is starting opens one terminal", async () => {
    const w = await opened(world("codex, fresh cache, providers, saved choices"));
    await Promise.all([w.menu.launch(w.cx), w.menu.launch(w.cx)]);
    await settle(w);
    assert.equal(runs(w.log).filter(([, command]) => command === "tab.new").length, 1);
  });

  test("launch without a context still opens the terminal, as legacy does", async () => {
    const w = await opened(world("codex, fresh cache, providers, saved choices"));
    await Reflect.apply(Reflect.get(w.menu, "launch") as (...args: unknown[]) => unknown, w.menu, [
      undefined,
    ]);
    await settle(w);
    assert.equal(runs(w.log).filter(([, command]) => command === "tab.new").length, 1);
    assert.deepEqual(kinds(w.log).slice(0, 6), [
      "run",
      "run",
      "setShared",
      "setShared",
      "closeOverlay",
      "closeOverlay",
    ]);
  });

  test("buildLaunch returns the argv for the saved codex choices", async () => {
    const w = await opened(world("codex, fresh cache, providers, saved choices"));
    const built = await w.menu.buildAgentLaunchCommand({ argv: ["x"] });
    assert.deepEqual(built, {
      argv: ["x", "-m", "m3", "-c", "model_reasoning_effort=low"],
    });
  });

  test("a new output style with no style option stores its value under the undefined key, opens its file and keeps the preset clean", async () => {
    const w = await opened(world("codex, fresh cache, providers, saved choices"));
    w.menu.naming = true;
    setRaw(w.menu.styleInput, "fresh");
    w.menu.createOutputStyle(w.cx);
    await settle(w);
    assert.deepEqual(w.menu.values, {
      fast: false,
      model: "m3",
      effort: "low",
      undefined: "fresh",
    });
    assert.equal(w.menu.naming, false);
    assert.equal(fieldOf(w.menu.styleInput).__v, "");
    assert.deepEqual(kinds(w.log), ["set_value", "notify", "run", "write", "exec", "notify"]);
    assert.deepEqual(runs(w.log), [
      [
        "run",
        "tab.new",
        { mod: `${APP_PREFIX}-files`, props: { file: `${GOLDEN_STYLE_DIR}/fresh.md` } },
      ],
    ]);
    const saved = parsed(writesTo(w.log, SETTINGS).at(-1)?.[2] as string | undefined);
    assert.deepEqual(saved.codex?.preset, { fast: false, codexOff: ["apps", "mcp"] });
  });

  test("an empty name cancels naming without writing", async () => {
    const w = await opened(world("codex, fresh cache, providers, saved choices"));
    w.menu.naming = true;
    setRaw(w.menu.styleInput, "");
    w.menu.createOutputStyle(w.cx);
    await settle(w);
    assert.equal(w.menu.naming, false);
    assert.deepEqual(kinds(w.log), ["set_value", "notify"]);
  });

  test("a name with a space is refused and keeps the naming field open", async () => {
    const w = await opened(world("codex, fresh cache, providers, saved choices"));
    w.menu.naming = true;
    setRaw(w.menu.styleInput, "bad name");
    w.menu.createOutputStyle(w.cx);
    await settle(w);
    assert.equal(w.menu.nameError, true);
    assert.equal(w.menu.naming, true);
    assert.deepEqual(kinds(w.log), ["notify"]);
  });

  test("cancelNaming clears the field and closes naming", async () => {
    const w = await opened(world("codex, fresh cache, providers, saved choices"));
    w.menu.naming = true;
    w.menu.cancelOutputStyleCreation(w.cx);
    assert.equal(w.menu.naming, false);
    assert.deepEqual(kinds(w.log), ["set_value", "notify"]);
  });

  test("the new style choice opens naming and focuses its field", async () => {
    const w = await opened(world("codex, fresh cache, providers, saved choices"));
    w.menu.selectOptionChoice("outputStyle", "+ New style…", w.cx);
    await settle(w);
    assert.equal(w.menu.naming, true);
    assert.deepEqual(kinds(w.log), ["notify", "focus"]);
  });

  test("picking a saved output style writes it into the settings file", async () => {
    const w = await opened(world("codex, fresh cache, providers, saved choices"));
    w.menu.selectOptionChoice("outputStyle", "Explanatory", w.cx);
    await settle(w);
    assert.equal(w.menu.values.outputStyle, "Explanatory");
    assert.deepEqual(kinds(w.log), ["notify", "write"]);
  });

  test("setValue on a popup with no select option stores the value under the undefined key", async () => {
    const w = await opened(world("codex, fresh cache, providers, saved choices"));
    w.menu.setLaunchOptionValue(undefined as unknown as string, "haiku", w.cx);
    await settle(w);
    assert.equal(w.menu.values.undefined, "haiku");
    assert.deepEqual(kinds(w.log), ["notify", "write"]);
  });

  test("the choose table keeps the effort when the model supports it and falls back otherwise", async () => {
    const w = await opened(world("codex, fresh cache, providers, saved choices"));
    const rows: unknown[] = [];
    for (const model of [null, ...(w.menu.models ?? [])])
      for (const effort of [undefined, "low", "high", "bogus"]) {
        w.menu.effort = "medium";
        w.menu.choose(model, effort);
        rows.push([model?.id ?? null, effort ?? null, w.menu.model ?? null, w.menu.effort ?? null]);
      }
    assert.deepEqual(rows, [
      [null, null, null, null],
      [null, "low", null, null],
      [null, "high", null, null],
      [null, "bogus", null, null],
      ["m1", null, "m1", "high"],
      ["m1", "low", "m1", "low"],
      ["m1", "high", "m1", "high"],
      ["m1", "bogus", "m1", "high"],
      ["m2", null, "m2", null],
      ["m2", "low", "m2", null],
      ["m2", "high", "m2", null],
      ["m2", "bogus", "m2", null],
      ["m3", null, "m3", "medium"],
      ["m3", "low", "m3", "low"],
      ["m3", "high", "m3", "high"],
      ["m3", "bogus", "m3", "medium"],
    ]);
  });

  test("open providers shows the providers page and closes the overlay", async () => {
    const w = await opened(world("codex, fresh cache, providers, saved choices"));
    w.menu.openProviders();
    assert.deepEqual(kinds(w.log), [
      "run",
      "setShared",
      "setShared",
      "closeOverlay",
      "closeOverlay",
    ]);
    assert.deepEqual(w.log[0], [
      "run",
      "layout.select",
      { stack: "main-content", child: "model-providers-page" },
    ]);
  });

  test("open style file opens the named style in an editor tab", async () => {
    const w = await opened(world("codex, fresh cache, providers, saved choices"));
    w.menu.openOutputStyleFile("mine");
    assert.deepEqual(runs(w.log), [
      [
        "run",
        "tab.new",
        { mod: `${APP_PREFIX}-files`, props: { file: `${GOLDEN_STYLE_DIR}/mine.md` } },
      ],
    ]);
  });

  test("an effort that is set to an empty string saves a variant file once, and a null effort saves nothing", async () => {
    const w = await opened(world("codex, fresh cache, providers, saved choices"));
    w.menu.effort = "";
    await w.menu.rememberVariant();
    w.menu.effort = null;
    await w.menu.rememberVariant();
    await settle(w);
    assert.deepEqual(writesTo(w.log, MODEL_VARIANT), [
      ["write", MODEL_VARIANT, '{\n  "variant": {}\n}\n', "<none>"],
    ]);
  });

  test("refresh with no models shows the error and keeps the popup usable", async () => {
    const w = await opened(world("codex, fresh cache, providers, saved choices"));
    w.menu.listModels = async () => [];
    w.menu.refresh(w.cx);
    await settle(w);
    assert.equal(w.menu.error, "Could not list models: no models available");
    assert.equal(w.menu.refreshing, false);
  });

  test("resetPreset restores the codex preset", async () => {
    const w = await opened(world("codex, fresh cache, providers, saved choices"));
    w.menu.resetLaunchDefaults(w.cx);
    await settle(w);
    assert.deepEqual(w.menu.values, { fast: false, model: "m3", effort: "low" });
    assert.deepEqual(kinds(w.log), ["notify", "write"]);
  });

  test("hidden models toggle on and off, and the saved list follows", async () => {
    const w = await opened(world("codex, fresh cache, providers, saved choices"));
    w.menu.toggleModelVisibility("m1");
    w.menu.toggleModelVisibility("m1");
    w.menu.toggleModelVisibility("m1");
    w.menu.persistModelSelectionAndVisibility();
    await settle(w);
    assert.deepEqual([...w.menu.hidden], []);
    assert.deepEqual(parsed(w.files.get(SETTINGS)).codex?.hidden, []);
  });

  test("set provider walks the saved providers and lands on a plain one with its model", async () => {
    const w = await opened(world("codex, fresh cache, providers, saved choices"));
    for (const id of ["omlx", "omlx", "none", "gone", "plain"]) {
      w.menu.setProvider(id, w.cx);
      await settle(w);
    }
    assert.equal(w.menu.providerId, "plain");
    assert.equal(w.menu.values.model, "pm2");
  });
});

describe("codex launch-now popups", () => {
  test("launch now with a fresh cache opens the terminal, closes both overlays, then saves", async () => {
    const w = await initialized(world("codex, fresh cache, launch now"));
    const order = kinds(w.log);
    const tab = order.indexOf("run");
    assert.ok(tab >= 0);
    assert.equal(order[tab + 1], "run");
    assert.equal(order[tab + 2], "setShared");
    assert.equal(order[tab + 3], "setShared");
    assert.deepEqual(order.slice(tab + 4, tab + 6), ["closeOverlay", "closeOverlay"]);
    assert.deepEqual(w.log[tab + 4], ["closeOverlay", "ov"]);
    assert.deepEqual(w.log[tab + 5], ["closeOverlay", "menu"]);
    assert.equal(order[tab + 6], "write");
  });

  test("launch now in a manager that disables the agent shows the reason and opens nothing", async () => {
    const w = await initialized(world("codex, launch now but disabled in the manager"));
    assert.equal(w.menu.error, "codex is disabled in Agent Settings.");
    assert.equal(w.menu.launching, false);
    assert.equal(runs(w.log).length, 0);
  });

  test("launch now after a catalog change closes the menu overlay", async () => {
    const w = await initialized(world("codex, stale cache, same list, version fails"));
    const closeMenu = w.log.findIndex(
      (entry) => entry[0] === "closeOverlay" && entry[1] === "menu",
    );
    assert.ok(closeMenu >= 0);
  });
});

describe("claude with styles and editors", () => {
  test("a new output style writes the claude preset, opens its file and refreshes the list", async () => {
    const w = await opened(world("claude, styles and editors"));
    w.menu.naming = true;
    setRaw(w.menu.styleInput, "fresh");
    w.menu.createOutputStyle(w.cx);
    await settle(w);
    assert.equal(w.menu.values.outputStyle, "fresh");
    assert.equal(w.menu.naming, false);
    assert.deepEqual(kinds(w.log), ["set_value", "notify", "run", "write", "exec", "notify"]);
    assert.deepEqual(runs(w.log), [
      [
        "run",
        "tab.new",
        { mod: `${APP_PREFIX}-files`, props: { file: `${GOLDEN_STYLE_DIR}/fresh.md` } },
      ],
    ]);
  });

  test("picking a saved style sets it and writes the settings", async () => {
    const w = await opened(world("claude, styles and editors"));
    w.menu.selectOptionChoice("outputStyle", "Explanatory", w.cx);
    await settle(w);
    assert.equal(w.menu.values.outputStyle, "Explanatory");
    assert.deepEqual(kinds(w.log), ["notify", "write"]);
  });

  test("saving an invalid editor keeps the last valid text and reports the error on that editor", async () => {
    const w = await opened(world("claude, styles and editors"));
    for (const [id, editor] of Object.entries(w.menu.editors))
      for (const raw of ['{"a":1}', "{bad", "plain"]) {
        setRaw(editor.input, raw);
        w.menu.saveOptionEditor(id, w.cx);
      }
    await settle(w);
    assert.equal(w.menu.values.agents, '{\n  "a": 1\n}');
    assert.ok(w.menu.editors.agents?.error);
    assert.equal(w.menu.values.systemPrompt, "plain");
    assert.equal(w.menu.editors.systemPrompt?.error, null);
  });

  test("reset preset restores the claude defaults", async () => {
    const w = await opened(world("claude, styles and editors"));
    w.menu.resetLaunchDefaults(w.cx);
    await settle(w);
    assert.equal(w.menu.values.outputStyle, "default");
    assert.equal(w.menu.values.advisorModel, "opus");
    assert.deepEqual(kinds(w.log).slice(-2), ["notify", "write"]);
  });

  test("launching claude runs the tab, closes both overlays, and saves the choices", async () => {
    const w = await opened(world("claude, styles and editors"));
    await w.menu.launch(w.cx);
    await settle(w);
    assert.deepEqual(kinds(w.log).slice(0, 6), [
      "run",
      "run",
      "setShared",
      "setShared",
      "closeOverlay",
      "closeOverlay",
    ]);
    assert.equal(runs(w.log)[0]?.[1], "tab.new");
    assert.equal(runs(w.log)[1]?.[1], "tab.move");
  });
});

test("the catalog fallback error is what the person reads when the CLI cannot list models", async () => {
  const w = await initialized(world("codex, old schema, cli fails"));
  assert.equal(w.menu.error, "Could not list models: offline");
});

describe("deepai-code", () => {
  const RUN = ["zsh", "-lic", "exec deepai-code chat"];
  const DEEPAI_WORLD: AgentConfigWorld = {
    key: "deepai-code",
    argv: RUN,
    files: {},
    exec: {
      version: "deepai-code 1",
      models: JSON.stringify({
        providers: {
          deepai: {
            models: [
              { id: "paid", name: "Paid", theosPerRequest: "2" },
              { id: "gratis", name: "Gratis", theosPerRequest: "0" },
            ],
          },
        },
      }),
    },
  };

  test("lists Default, then free models, and shows no effort or fast control", async () => {
    const w = await opened(DEEPAI_WORLD);
    assert.deepEqual(
      w.menu.models?.map(({ id, label }) => [id, label]),
      [
        ["", "Default"],
        ["deepai/gratis", "Gratis · free"],
        ["deepai/paid", "Paid · 2 Theos"],
      ],
    );
    const form = JSON.stringify(
      (w.menu.launchArgumentsForm() as unknown as { __node: unknown }).__node,
    );
    assert.ok(form.includes("Model source: DeepAI Code Chat"));
    assert.equal(form.includes("Effort"), false);
    assert.equal(form.includes("Fast"), false);
  });

  test.each([
    { model: "", expected: RUN },
    { model: "deepai/gratis", expected: deepaiCodeModelRun("deepai/gratis") },
  ])(
    "launching model '$model' opens its argv and closes both overlays",
    async ({ model, expected }) => {
      const w = await opened(DEEPAI_WORLD);
      w.menu.model = model;
      await w.menu.launch(w.cx);
      await settle(w);
      assert.deepEqual(runs(w.log)[0], [
        "run",
        "tab.new",
        { space: "s1", folder: "/repo", argv: ["env", "HERDR_ENV=1", ...expected] },
      ]);
      assert.deepEqual(
        w.log.filter(([kind]) => kind === "closeOverlay"),
        [
          ["closeOverlay", "ov"],
          ["closeOverlay", "menu"],
        ],
      );
    },
  );

  test("reset defaults returns to the Default model and saves it", async () => {
    const w = await opened(DEEPAI_WORLD);
    w.menu.model = "deepai/paid";
    w.menu.resetLaunchDefaults(w.cx);
    await settle(w);
    assert.equal(w.menu.model, "");
    assert.equal(parsed(w.files.get(SETTINGS))["deepai-code"]?.model, "");
  });
});

describe("fast mode on both consuming surfaces", () => {
  const LAUNCH_FAST_ID = "agent-launch-options--fast-mode-toggle";
  const SETTINGS_FAST_ID = "agent-settings--fast-mode-toggle";
  const surfaces = [
    { name: "launch popup", settingsPage: false, fastId: LAUNCH_FAST_ID },
    { name: "settings page", settingsPage: true, fastId: SETTINGS_FAST_ID },
  ];
  const FAST_CATALOG = [
    {
      id: "fast-model",
      label: "Fast model",
      efforts: ["low", "high"],
      fallbackEffort: "high",
      fast: true,
    },
    { id: "plain-model", label: "Plain model", efforts: [], fallbackEffort: "high" },
  ];

  async function openedOn(scenario: AgentConfigWorld, settingsPage: boolean): Promise<Harness> {
    const harness = start(scenario, [], settingsPage);
    if (settingsPage)
      harness.menu.settingsContext = {
        key: scenario.key,
        name: scenario.key,
        argv: scenario.argv,
        space: "s1",
      };
    harness.menu.init({}, harness.cx);
    await settle(harness);
    harness.log.length = 0;
    return harness;
  }
  const recordOf = (value: unknown): string =>
    JSON.stringify((value as { __node: unknown }).__node);
  const clicksFor = (harness: Harness, id: string) =>
    harness.handlers
      .filter(([name, , elementId]) => name === "on_click" && elementId === id)
      .map(([, handler]) => handler);

  for (const surface of surfaces) {
    test(`${surface.name}: a supported Fast model shows the surface ID with its label and a click`, async () => {
      const harness = await openedOn(
        world("codex, fresh cache, providers, saved choices"),
        surface.settingsPage,
      );
      harness.menu.models = FAST_CATALOG;
      harness.menu.model = "fast-model";
      const element = harness.menu.fastModeToggle();
      assert.equal(clicksFor(harness, surface.fastId).length, 1);
      assert.ok(recordOf(element).includes('"Fast: off"'));
      assert.equal(
        clicksFor(harness, surface.fastId.replace("fast-mode-toggle", "other")).length,
        0,
      );
    });

    test(`${surface.name}: an unsupported model dims the Fast control and registers no click`, async () => {
      const harness = await openedOn(
        world("codex, fresh cache, providers, saved choices"),
        surface.settingsPage,
      );
      harness.menu.models = FAST_CATALOG;
      harness.menu.model = "plain-model";
      const element = harness.menu.fastModeToggle();
      assert.equal(clicksFor(harness, surface.fastId).length, 0);
      assert.ok(recordOf(element).includes('"Fast: no support"'));
      assert.ok(recordOf(element).includes('"opacity"'));
    });

    test(`${surface.name}: an agent without a Fast option still shows the disabled Fast control`, async () => {
      const harness = await openedOn(world("pi, no cache"), surface.settingsPage);
      const form = harness.menu.launchArgumentsForm();
      const text = recordOf(form);
      const otherId = surface.fastId === LAUNCH_FAST_ID ? SETTINGS_FAST_ID : LAUNCH_FAST_ID;
      assert.equal(text.includes(surface.fastId), true);
      assert.equal(text.includes('"Fast: no support"'), true);
      assert.equal(text.includes(otherId), false);
      assert.equal(clicksFor(harness, surface.fastId).length, 0);
    });
  }

  const CATALOG_ITEMS = [
    {
      id: "alpha-model",
      label: "Alpha model",
      efforts: ["low"],
      fallbackEffort: "low",
      fast: true,
    },
    { id: "beta-model", label: "Beta model", efforts: ["low"], fallbackEffort: "low" },
    { id: "gamma-model", label: "Gamma model", efforts: ["low"], fallbackEffort: "low" },
  ];
  const ITEM_PREFIX = {
    launch: "agent-launch-options--model-selection-item-",
    settings: "agent-settings--model-selection-item-",
  };
  const VISIBILITY_PREFIX = {
    launch: "agent-launch-options--toggle-model-visibility-button-",
    settings: "agent-settings--toggle-model-visibility-button-",
  };
  for (const surface of surfaces) {
    const scope = surface.settingsPage ? "settings" : "launch";
    test(`${surface.name}: moving and hiding a model keeps its row identity, selection and persisted key`, async () => {
      const harness = await openedOn(
        world("codex, fresh cache, providers, saved choices"),
        surface.settingsPage,
      );
      const menu = harness.menu;
      const item = ITEM_PREFIX[scope];
      const visibility = VISIBILITY_PREFIX[scope];
      menu.models = CATALOG_ITEMS;
      menu.model = "alpha-model";
      const modelRowsText = (h: Harness): string => {
        h.menu.modelList();
        const list = h.runtime.virtual;
        assert.ok(list, "the model list is a virtual list");
        const rows = list.render({ start: 0, end: list.count }) as Array<{ __node: unknown }>;
        return JSON.stringify(rows.map((row) => row.__node));
      };
      const toggleVisibility = async (h: Harness, modelId: string): Promise<void> => {
        const from = h.handlers.length;
        h.menu.modelList();
        const added = h.handlers.slice(from);
        const press = added.find(([name]) => name === "on_mouse_down");
        const click = added.find(([name]) => name === "on_item_click");
        assert.ok(press && click, "the model list takes presses and row clicks");
        await press[1](
          {
            button: "left",
            local_position: { x: 275, y: 1 },
            bounds: { x: 0, y: 0, width: 300, height: 175 },
          },
          h.cx,
        );
        await click[1](`model-${modelId}`, h.cx);
      };
      assert.ok(modelRowsText(harness).includes(`"${item}gamma-model"`));

      menu.models = [CATALOG_ITEMS[2], CATALOG_ITEMS[0], CATALOG_ITEMS[1]];
      const moved = modelRowsText(harness);
      for (const model of CATALOG_ITEMS) assert.ok(moved.includes(`"${item}${model.id}"`));
      assert.equal(moved.includes(`"${item}0"`) || moved.includes(`"${item}1"`), false);

      assert.ok(moved.includes(`"${visibility}beta-model"`));
      await toggleVisibility(harness, "beta-model");
      await settle(harness);
      assert.equal(menu.hidden.has("beta-model"), true);
      assert.equal(menu.model, "alpha-model");
      assert.ok([...harness.files.values()].some((text) => text.includes('"beta-model"')));

      menu.showHidden = true;
      await toggleVisibility(harness, "beta-model");
      await settle(harness);
      assert.equal(menu.hidden.has("beta-model"), false);
      assert.equal(menu.model, "alpha-model");
    });
  }
});

describe("the effort bar on both consuming surfaces", () => {
  const recordOf = (value: unknown): string =>
    JSON.stringify((value as { __node: unknown }).__node);
  const EFFORT_PREFIX = {
    launch: "agent-launch-options--effort-item-",
    settings: "agent-settings--effort-item-",
  };
  const surfaces = [
    { name: "launch popup", settingsPage: false, scope: "launch" as const },
    { name: "settings page", settingsPage: true, scope: "settings" as const },
  ];

  for (const surface of surfaces) {
    test(`${surface.name}: each effort is a clickable segment naming its effort, and clicking selects it`, async () => {
      const harness = await (async () => {
        const started = start(world("codex, fresh cache, providers, saved choices"), []);
        if (surface.settingsPage)
          started.menu.settingsContext = {
            key: "codex",
            name: "codex",
            argv: ["codex"],
            space: "s1",
          };
        started.menu.init({}, started.cx);
        await settle(started);
        started.log.length = 0;
        return started;
      })();
      harness.menu.models = [
        {
          id: "m1",
          label: "M1",
          efforts: ["low", "medium", "high"],
          fallbackEffort: "high",
        },
      ];
      harness.menu.model = "m1";
      harness.menu.effort = "high";
      const from = harness.handlers.length;
      vi.stubGlobal("window", {
        paint_path: (path: unknown, background: unknown) =>
          recordedElement("paint_path", path, background),
      });
      const bar = harness.menu.effortRadioGroup();
      const text = recordOf(bar);
      const prefix = EFFORT_PREFIX[surface.scope];
      for (const effort of ["low", "medium", "high"])
        assert.ok(text.includes(`"${prefix}${effort}"`), effort);
      assert.ok(text.includes('"Effort: High, selected"'));
      assert.equal(
        text.split('"arc_to"').length - 1,
        0,
        "track ends are div caps, not painted arcs",
      );
      assert.ok(text.includes("rounded_l_full"), "left track end is a rounded cap div");
      assert.ok(text.includes("rounded_r_full"), "right track end is a rounded cap div");
      const clickLow = harness.handlers
        .slice(from)
        .filter(([name, , elementId]) => name === "on_click" && elementId === `${prefix}low`);
      assert.equal(clickLow.length, 1);
      const thumbId =
        surface.scope === "settings"
          ? "agent-settings--effort-thumb"
          : "agent-launch-options--effort-thumb";
      const hoverThumb = harness.handlers
        .slice(from)
        .filter(([name, , elementId]) => name === "on_hover" && elementId === thumbId);
      assert.equal(hoverThumb.length, 1);
      await hoverThumb[0][1](true, harness.cx);
      assert.equal(harness.menu.hotTip, "effort-high");
      assert.ok(recordOf(harness.menu.effortRadioGroup()).includes('"High"'));
      await hoverThumb[0][1](false, harness.cx);
      assert.equal(harness.menu.hotTip, null);

      const hoverLow = harness.handlers
        .slice(from)
        .filter(([name, , elementId]) => name === "on_hover" && elementId === `${prefix}low`);
      assert.ok(hoverLow.length >= 1);
      await hoverLow[hoverLow.length - 1][1](true, harness.cx);
      assert.equal(harness.menu.hotTip, "effort-low");
      assert.ok(
        recordOf(harness.menu.effortRadioGroup()).includes('"Low"'),
        "hovered non-selected point shows its own popup label",
      );
      await hoverLow[hoverLow.length - 1][1](false, harness.cx);
      assert.equal(harness.menu.hotTip, null);
      await clickLow[0][1]({}, harness.cx);
      assert.equal(harness.menu.effort, "low");
      const afterText = recordOf(harness.menu.effortRadioGroup());
      assert.ok(afterText.includes(`"${thumbId}"`), "thumb id is stable across efforts");
      assert.equal(afterText.includes(`${thumbId}-low`), false);
      assert.equal(afterText.includes(`${thumbId}-high`), false);
      await settle(harness);
      assert.ok([...harness.files.values()].some((saved) => saved.includes('"effort": "low"')));
    });

    test(`${surface.name}: a model without efforts renders the empty track and no segment`, async () => {
      const harness = start(world("codex, fresh cache, providers, saved choices"), []);
      if (surface.settingsPage)
        harness.menu.settingsContext = {
          key: "codex",
          name: "codex",
          argv: ["codex"],
          space: "s1",
        };
      harness.menu.init({}, harness.cx);
      await settle(harness);
      harness.menu.models = [{ id: "plain", label: "Plain", efforts: [], fallbackEffort: "" }];
      harness.menu.model = "plain";
      const text = recordOf(harness.menu.effortRadioGroup());
      assert.equal(text.includes(`${EFFORT_PREFIX[surface.scope]}low`), false);
      assert.ok(text.includes("rounded_full"));
    });
  }
});
