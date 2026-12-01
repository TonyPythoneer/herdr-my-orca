import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, test, vi } from "vite-plus/test";
import * as host from "../components/agent-launch/host.js";
import * as launch from "../../src/services/agent-launch/agent-launch.js";
import * as runtime from "../support/agent-config-runtime.js";
import {
  AGENT_LAUNCH_OPTIONS__OPEN_AGENT_SETTINGS_BUTTON_ID,
  AGENT_LAUNCH_OPTIONS__ROOT_ID,
} from "../../src/config/definitions/ui-ids/agent-launch-options-ids.js";
import { AGENT_SETTINGS__PAGE_ROOT_ID } from "../../src/config/definitions/ui-ids/agent-settings-ids.js";
import {
  LAUNCH_CASES,
  PREVIEW_OUTPUT,
  controlsOf,
  launchStates,
  launchView,
  recordState,
  type PreviewCatalog,
  type PreviewRecord,
} from "../support/ui-preview.js";

vi.mock("gpui-kit", async () => {
  const { recordedElement } = await import("../stubs/gpui-recording.js");
  return {
    View: class {},
    div: () => recordedElement("div"),
    svg: (path: string) => recordedElement("svg", path),
    image: (path: string) => recordedElement("image", path),
  };
});
vi.mock("gpui-base", async (importOriginal) => {
  const actual = await importOriginal<typeof import("gpui-base")>();
  const { recordedElement } = await import("../stubs/gpui-recording.js");
  return {
    ...actual,
    v_flex: () => recordedElement("v_flex"),
    h_flex: () => recordedElement("h_flex"),
    Button: { new: (id: string) => recordedElement("Button").id(id) },
    Scrollbar: { vertical: (...args: unknown[]) => recordedElement("Scrollbar.vertical", ...args) },
    HoverCard: { new: (...args: unknown[]) => recordedElement("HoverCard.new", ...args) },
    Textarea: { new: (...args: unknown[]) => recordedElement("Textarea.new", ...args) },
    Input: { new: (...args: unknown[]) => recordedElement("Input.new", ...args) },
  };
});

const ROOT = fileURLToPath(new URL("../..", import.meta.url));

let cached: PreviewCatalog | undefined;
function catalog(): PreviewCatalog {
  if (cached) return cached;
  const home = mkdtempSync(join(tmpdir(), "ui-preview-"));
  const out = join(home, "preview.json");
  execFileSync(join(ROOT, "node_modules/.bin/vpx"), ["test/support/ui-preview.ts", "--out", out], {
    cwd: ROOT,
    env: { ...process.env, HOME: home, HERDR_APP_HOME: home },
    stdio: "pipe",
  });
  cached = JSON.parse(readFileSync(out, "utf8")) as PreviewCatalog;
  return cached;
}

function state(name: string): PreviewRecord {
  const found = catalog().states.find((item) => item.name === name);
  assert.ok(found, `missing preview state ${name}`);
  return found;
}

function textOf(record: PreviewRecord): string {
  return JSON.stringify(record.tree);
}

afterEach(() => host.resetHost());

test("every preview state lists existing sources, effects and an explicit coverage limit", () => {
  const { states } = catalog();
  assert.equal(states.length, 13);
  for (const record of states) {
    assert.ok(record.sources.length > 0, `${record.name} has sources`);
    for (const source of record.sources) assert.ok(existsSync(join(ROOT, source)), source);
    assert.ok(record.coverage.supported.length > 0, `${record.name} lists supported coverage`);
    assert.ok(
      record.coverage.limits.some((limit) => limit.includes("NOT RUN")),
      `${record.name} carries a NOT RUN limit`,
    );
    assert.ok(Array.isArray(record.effects.log), `${record.name} records its host log`);
  }
});

test("launch states keep the golden render's single robot shortcut and popup choices", () => {
  const launchRecords = catalog().states.filter((record) => record.surface === "launch");
  assert.equal(launchRecords.length, LAUNCH_CASES.length);
  for (const record of launchRecords) {
    assert.equal(record.controls[AGENT_LAUNCH_OPTIONS__OPEN_AGENT_SETTINGS_BUTTON_ID], 1);
    assert.ok(textOf(record).includes('"Model"'), `${record.name} renders its model control`);
  }
  assert.ok(textOf(state("codex, model list open")).includes("Model Two"));
  const freeModels = textOf(state("opencode, model list open"));
  assert.ok(freeModels.includes("Model One") && !freeModels.includes("Model Two"));
  assert.ok(textOf(state("opencode, paid model list open")).includes("Model Two"));
  const effortChoices = textOf(state("claude, effort list open"));
  assert.ok(effortChoices.includes("low") && effortChoices.includes("high"));
  const groups = textOf(state("opencode, group list open"));
  assert.ok(groups.includes("free") && groups.includes("paid"));
});

test("launch preview controls match the golden render run without a host runtime", () => {
  host.installHost({
    files: new Map(),
    props: () => ({ key: "codex", space: "s1", name: "codex", argv: ["codex"] }),
  });
  for (const [name, key, makeState] of LAUNCH_CASES) {
    const tree = host.nodeOf(
      launchView({ host, launch }, key, makeState(launch)).render(),
    ) as Parameters<typeof controlsOf>[0];
    assert.deepEqual(controlsOf(tree), state(name).controls, `${name} controls`);
  }
});

test("in-process launch recordings agree with the catalog's controls and registered events", () => {
  const fixtures = { host, runtime, launch };
  for (const preview of launchStates(fixtures)) {
    const recorded = recordState(fixtures, preview);
    const expected = state(preview.name);
    assert.deepEqual(recorded.controls, expected.controls, `${preview.name} controls`);
    assert.deepEqual(recorded.events, expected.events, `${preview.name} events`);
  }
});

test("registered events name the handlers wired to each control", () => {
  const codex = state("codex");
  assert.ok(
    codex.events.some(
      (event) =>
        event.event === "on_click" &&
        event.id === AGENT_LAUNCH_OPTIONS__OPEN_AGENT_SETTINGS_BUTTON_ID,
    ),
    "robot shortcut click is registered",
  );
  assert.ok(
    codex.events.some(
      (event) => event.event === "on_mouse_down" && event.id === AGENT_LAUNCH_OPTIONS__ROOT_ID,
    ),
    "popup root mouse-down is registered",
  );
  const settings = state("settings page, codex selected, no permission menu");
  assert.ok(
    settings.events.some(
      (event) => event.event === "on_key_down" && event.id === AGENT_SETTINGS__PAGE_ROOT_ID,
    ),
    "settings page key handler is registered",
  );
});

test("development preview output lives under the artifacts directory", () => {
  assert.ok(PREVIEW_OUTPUT.startsWith(join(ROOT, "artifacts") + sep));
});
