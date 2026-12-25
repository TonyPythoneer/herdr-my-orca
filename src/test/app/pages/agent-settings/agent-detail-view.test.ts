import assert from "node:assert/strict";
import { afterEach, beforeEach, test, vi } from "vite-plus/test";
import AgentDetailView from "@/app/pages/agent-settings/AgentDetailView.herdr";
import type { AgentSettingRow } from "@/app/pages/agent-settings/agent-settings-types";
import { recordedElement, children, calls } from "@/test/stubs/gpui-recording";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";
import { SPECS } from "@/settings/definitions/agent-launch-specs";
import { HARNESS_KEYS, hasHarnessSpec } from "@/app/pages/agent-settings/harness-keys";
vi.mock("@/app/apis/system/clipboard.js", () => ({ copyText: () => undefined }));
vi.mock("@/app/pages/agent-settings/PermissionRow.herdr", () => ({
  default: () => recordedElement("permissionRow"),
}));

const t = new Proxy({}, { get: (_target, key) => String(key) });
const cx = { notify: () => undefined, focus_handle: () => ({ focus: () => undefined }) };

const agentDetailView = (owner: unknown, row: AgentSettingRow, cx: unknown) =>
  AgentDetailView({ owner, row, cx });

function owner(overrides: Record<string, unknown> = {}) {
  return {
    herdrEnv: true,
    permissions: { default: "own", overrides: {} },
    permissionNotice: null,
    programsError: null,
    button: (...args: unknown[]) => recordedElement("button", ...args),
    toggle: () => recordedElement("toggle"),
    uninstallSection: () => recordedElement("uninstallSection"),
    harnessView: () => recordedElement("harnessView"),
    ...overrides,
  } as never;
}

function row(overrides: Partial<AgentSettingRow> = {}): AgentSettingRow {
  return {
    key: "claude",
    name: "Claude",
    icon: "claude.svg",
    installed: true,
    enabled: true,
    run: ["claude"],
    supports: false,
    customized: false,
    builtin: true,
    defaultCmd: ["claude"],
    override: null,
    entryError: null,
    homepage: "https://claude.ai",
    permission: "own",
    ...overrides,
  } as AgentSettingRow;
}

function namesOf(value: unknown): string[] {
  const names: string[] = [];
  const walk = (n: ReturnType<typeof recordedElement>) => {
    names.push(n.name);
    for (const kid of children(n)) walk(kid);
  };
  walk(value as ReturnType<typeof recordedElement>);
  return names;
}

function textOf(value: unknown): string {
  const parts: string[] = [];
  const walk = (n: ReturnType<typeof recordedElement>) => {
    parts.push(JSON.stringify(calls(n, "child").flat()));
    parts.push(JSON.stringify(calls(n, "children").flat(2)));
    for (const kid of children(n)) walk(kid);
  };
  walk(value as ReturnType<typeof recordedElement>);
  return parts.join(" ");
}

beforeEach(() => {
  setAgentConfigRuntime({ key: "shell", argv: [] });
});
afterEach(clearAgentConfigRuntime);

test("an unverified agent asks for a refresh and shows no guide", () => {
  const view = agentDetailView(
    owner(),
    row({ installed: undefined, homepage: "https://x" }),
    cx as never,
  );
  assert.match(textOf(view), /Installation not yet verified/);
  assert.match(textOf(view), /Refresh to verify this CLI/);
  assert.doesNotMatch(textOf(view), /install-guide-link/);
});
test("a missing install shows the installation guide and the recheck hint", () => {
  const view = agentDetailView(owner(), row({ installed: false }), cx as never);
  assert.match(textOf(view), /Not installed/);
  assert.match(textOf(view), /After installation, Refresh to recheck the executable/);
  assert.match(textOf(view), /agent-settings--install-guide-link-claude/);
});

test("an installed agent without HERDR_ENV previews the bare command", () => {
  const view = agentDetailView(
    owner({ herdrEnv: false }),
    row({ key: "other", run: ["other", "--x"] }),
    cx as never,
  );
  assert.match(textOf(view), /Installed · Enabled/);
  assert.match(textOf(view), /other --x/);
  assert.match(textOf(view), /HERDR_ENV: not set/);
  assert.deepEqual(
    namesOf(view).filter((name) => name === "uninstallSection"),
    ["uninstallSection"],
  );
  assert.equal(namesOf(view).includes("harnessView"), false);
});

test("a FreeBuff row is unofficial, has no harness spec, and shows no uninstall section", () => {
  const view = agentDetailView(owner(), row({ key: "freebuff" }), cx as never);
  assert.match(textOf(view), /· Unofficial/);
  assert.equal(namesOf(view).includes("harnessView"), false);
  assert.equal(namesOf(view).includes("uninstallSection"), false);
});

test("a harness spec agent renders the harness view", () => {
  const view = agentDetailView(owner(), row({ key: "claude" }), cx as never);
  assert.equal(namesOf(view).includes("harnessView"), true);
});

test("harness keys match the launch spec keys", () => {
  assert.deepEqual([...HARNESS_KEYS], Object.keys(SPECS));
});

test.each([
  { key: "claude", expected: true },
  { key: "codex", expected: true },
  { key: "opencode", expected: true },
  { key: "pi", expected: true },
  { key: "deepai-code", expected: true },
  { key: "freebuff", expected: false },
  { key: "other", expected: false },
  { key: "", expected: false },
])("hasHarnessSpec($key) is $expected", ({ key, expected }) => {
  assert.equal(hasHarnessSpec(key), expected);
});

test("a programs error replaces the configuration with a fix hint", () => {
  const view = agentDetailView(
    owner({ programsError: "bad" }),
    row({ entryError: "bad" }),
    cx as never,
  );
  assert.match(textOf(view), /Fix programs\.json before previewing the command/);
  assert.equal(namesOf(view).includes("uninstallSection"), false);
});

test("a supported agent shows the permission row and a blocked notice", () => {
  const view = agentDetailView(
    owner({ permissionNotice: { tone: "blocked", text: "Permission needed" } }),
    row({ supports: true }),
    cx as never,
  );
  assert.ok(namesOf(view).includes("permissionRow"));
  assert.match(textOf(view), /Permission needed/);
});
test("an installed agent with HERDR_ENV shows the env prefix and the copy button", () => {
  const clickable = owner({
    button: (...args: unknown[]) => {
      const activate = args[3];
      if (typeof activate === "function") activate({}, cx);
      return recordedElement("button");
    },
  });
  const view = agentDetailView(clickable, row({ key: "other", run: ["other"] }), cx as never);
  assert.match(textOf(view), /HERDR_ENV=1/);
  assert.match(textOf(view), /env HERDR_ENV=1 other/);
  assert.equal(namesOf(view).includes("button"), true);
});
