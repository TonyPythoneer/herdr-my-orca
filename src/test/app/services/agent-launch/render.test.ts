import { APP_PREFIX } from "@/settings/definitions/app";
import { afterEach, test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { SPECS, defaultValues } from "@/app/services/agent/agent-launch";
import {
  agentLaunchOptionsView,
  input,
  installHost,
  nodeOf,
  resetHost,
  textOf,
  type AgentLaunchOptionsKey,
} from "@/test/app/overlays/agent-launch-options/host";

vi.mock("@/test/stubs/gpui-kit.ts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/test/stubs/gpui-kit.ts")>();
  const { recordedElement } = await import("@/test/stubs/gpui-recording");
  return {
    ...actual,
    View: class {},
    div: () => recordedElement("div"),
    svg: (path: string) => recordedElement("svg", path),
    image: (path: string) => recordedElement("image", path),
  };
});
const capturedVirtual = vi.hoisted(
  () =>
    ({
      current: null as {
        count: number;
        render: (range: { start: number; end: number }) => unknown[];
      } | null,
    }) as {
      current: {
        count: number;
        render: (range: { start: number; end: number }) => unknown[];
      } | null;
    },
);

vi.mock("@/test/stubs/gpui-base.ts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/test/stubs/gpui-base")>();
  const { recordedElement } = await import("@/test/stubs/gpui-recording");
  return {
    ...actual,
    v_flex: () => recordedElement("v_flex"),
    h_flex: () => recordedElement("h_flex"),
    Button: { new: (id: string) => recordedElement("Button").id(id) },
    Scrollbar: { vertical: (...args: unknown[]) => recordedElement("Scrollbar.vertical", ...args) },
    HoverCard: { new: (...args: unknown[]) => recordedElement("HoverCard.new", ...args) },
    Textarea: { new: (...args: unknown[]) => recordedElement("Textarea.new", ...args) },
    Input: { new: (...args: unknown[]) => recordedElement("Input.new", ...args) },
    v_virtual_list: (
      id: string,
      count: number,
      sizes: number[],
      key: (index: number) => string,
      render: (range: { start: number; end: number }) => unknown[],
    ) => {
      capturedVirtual.current = { count, render };
      return recordedElement("v_virtual_list", id, count, sizes, key, render);
    },
  };
});

const MODELS = [
  {
    id: "m1",
    label: "Model One",
    efforts: ["low", "high"],
    fallbackEffort: "high",
    group: "free",
    free: true,
  },
  { id: "m2", label: "Model Two", efforts: [], fallbackEffort: "high", group: "paid" },
];

type ViewState = Record<string, unknown> & { open?: string | null };

function groupOf(option: unknown): unknown {
  return typeof option === "object" && option !== null && "group" in option
    ? (option.group ?? null)
    : null;
}

function view(key: AgentLaunchOptionsKey, state: ViewState = {}) {
  installHost({ files: new Map(), props: () => ({ key, space: "s1", name: key, argv: [key] }) });
  const spec = SPECS[key];
  const editors = Object.fromEntries(
    Object.entries(spec.options)
      .filter(([, option]) => option.type === "editor")
      .map(([id]) => [
        id,
        { input: input(id === "agents" ? "{}" : "hello"), dirty: false, error: null },
      ]),
  );
  const { open = null, ...rest } = state;
  return agentLaunchOptionsView(key, {
    values: {
      ...defaultValues(spec),
      model: "m1",
      effort: "high",
      advisorModel: "opus",
    },
    editors,
    models: MODELS,
    hidden: new Set(["m2"]),
    favorites: new Set<string>(),
    showHidden: false,
    error: "",
    providerId: "none",
    providers: { omlx: { name: "oMLX", host: "http://h/v1", models: ["x"], iconPath: "" } },
    open,
    styles: ["default", "Explanatory"],
    naming: false,
    nameError: false,
    styleInput: input(),
    modelGroup: groupOf(spec.options.model),
    ...rest,
  });
}

const CASES: Record<string, () => ReturnType<typeof view>> = {
  codex: () => view("codex"),
  "codex, provider list open": () => view("codex", { open: "provider" }),
  "codex, model list open": () => view("codex", { open: "model", showHidden: true }),
  claude: () => view("claude"),
  "claude, effort list open": () => view("claude", { open: "effort" }),
  pi: () =>
    view("pi", {
      values: { ...defaultValues(SPECS.pi), model: "m1", effort: "high", off: ["session"] },
    }),
  "pi, thinking list open": () =>
    view("pi", {
      open: "effort",
      values: { ...defaultValues(SPECS.pi), model: "m1", effort: "high" },
    }),
  opencode: () => view("opencode"),
  "opencode, model list open": () => view("opencode", { open: "model" }),
  "opencode, paid model list open": () =>
    view("opencode", { open: "model", modelGroup: "paid", showHidden: true }),
  "opencode, all models list open": () => view("opencode", { open: "model", modelGroup: "all" }),
};

type Json = unknown;

function childOf(call: Json): Json {
  if (!Array.isArray(call) || call[0] !== "child") return null;
  const payload: Json = call[1];
  return Array.isArray(payload) ? payload[0] : undefined;
}

function isBotChild(child: Json): boolean {
  if (typeof child !== "object" || child === null || !("c" in child) || !Array.isArray(child.c))
    return false;
  return child.c.some(
    (method: Json) =>
      Array.isArray(method) &&
      method[0] === "id" &&
      Array.isArray(method[1]) &&
      method[1][0] === "agent-launch-options--open-agent-settings-button",
  );
}

function stripRobot(node: Json, found: { count: number; icons: string[] }): void {
  if (Array.isArray(node)) {
    for (let i = node.length - 1; i >= 0; i--) {
      const call: Json = node[i];
      const child = childOf(call);
      if (isBotChild(child)) {
        found.icons.push(textOf(child));
        found.count++;
        node.splice(i, 1);
      } else stripRobot(call, found);
    }
  } else if (typeof node === "object" && node !== null) {
    for (const value of Object.values(node)) stripRobot(value, found);
  }
}

afterEach(() => resetHost());

test("each popup renders its model controls and settings shortcut", () => {
  for (const [name, make] of Object.entries(CASES)) {
    const recorded: Json = JSON.parse(textOf(make().render()));
    const found = { count: 0, icons: [] as string[] };
    stripRobot(recorded, found);
    assert.equal(found.count, 1, name + " has exactly one robot shortcut");
    assert.ok(found.icons[0]?.includes(`mods/${APP_PREFIX}/assets/bot.svg`), name + " robot icon");
    const virtual = capturedVirtual.current;
    const rowsText = virtual
      ? JSON.stringify(virtual.render({ start: 0, end: virtual.count }).map((row) => nodeOf(row)))
      : "";
    const text = JSON.stringify(recorded) + rowsText;
    assert.ok(text.includes('"Model"'), name + " renders its model control");
    if (name === "codex, model list open") {
      assert.ok(
        text.includes("Model One") && text.includes("Model Two"),
        name + " renders model choices",
      );
    }
    if (name === "opencode, model list open") {
      assert.ok(
        text.includes("Model One") && !text.includes("Model Two"),
        "OpenCode's Free filter excludes Paid models",
      );
    }
    if (name === "opencode, paid model list open")
      assert.ok(text.includes("Model Two"), "OpenCode's Paid filter renders paid models");
    if (name === "claude, effort list open" || name === "pi, thinking list open") {
      assert.ok(text.includes("low") && text.includes("high"), name + " renders effort choices");
    }
    if (name === "opencode, group list open")
      assert.ok(text.includes("free") && text.includes("paid"), "OpenCode renders model groups");
  }
});
