import { mkdirSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type * as Host from "../components/agent-launch/host.js";
import type { AgentSettingsViewOwner } from "../../src/components/agent-settings/agent-settings-types.js";

type PreviewSurface = "launch" | "settings";
type RecordedCall = [string, unknown];
export type RecordedNode = { n: string; a: unknown[]; c: RecordedCall[] };
type ViewState = Record<string, unknown> & { open?: string | null };
type LaunchKey = Host.AgentLaunchOptionsKey;
export type PreviewFixtures = Awaited<ReturnType<typeof loadFixtures>>;

export type PreviewState = {
  name: string;
  surface: PreviewSurface;
  key: string;
  sources: string[];
  limits: string[];
  render: () => unknown;
};

export type PreviewRecord = {
  name: string;
  surface: PreviewSurface;
  sources: string[];
  coverage: { supported: string[]; limits: string[] };
  controls: Record<string, number>;
  events: { event: string; id: string | null }[];
  effects: { log: unknown[][]; files: string[] };
  tree: RecordedNode;
};

export type PreviewCatalog = { generator: string; states: PreviewRecord[] };

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
export const PREVIEW_OUTPUT = join(ROOT, "artifacts", "ui", "preview.json");
const LAUNCH_SOURCES = [
  "src/components/agent-launch/native-agent-launch-options.ts",
  "src/components/agent-launch/agent-config-view.ts",
  "src/services/agent-launch/agent-launch.ts",
  "test/components/agent-launch/host.ts",
  "test/services/agent-launch/render.golden.test.ts",
];
const SETTINGS_SOURCES = [
  "src/components/agent-settings/page-view.ts",
  "src/components/agent-settings/permission-menu.ts",
  "test/components/agent-settings/page-view.test.ts",
];
const SHARED_LIMITS = [
  "Layout geometry, text measurement, theme colors and pixels are not recorded; the tree is structural.",
  "Hover, focus and pressed visuals are not evaluated; only the recorded hover child is present.",
  "Registered handlers are recorded but not invoked; click, key, propagation and cancellation are covered by flow tests, not by this preview.",
  "Native popup placement, z-order and click-outside dismissal are NOT RUN.",
  "Live catalogs, provider endpoints and file IO are fixtures; exec, run and file writes are recorded in effects.log and effects.files, not executed.",
];
const STUB_FILES: Record<string, string> = {
  "gpui-kit": "test/stubs/gpui-kit.ts",
  "gpui-base": "test/stubs/gpui-base.ts",
  herdr: "test/stubs/herdr.ts",
};
const PREVIEW_BASE_URL = `${pathToFileURL(join(ROOT, "test/support/ui-preview.ts")).href}?stub=gpui-base`;
const GPUI_BASE_URL = pathToFileURL(join(ROOT, STUB_FILES["gpui-base"])).href;
const RECORDING_URL = pathToFileURL(join(ROOT, "test/stubs/gpui-recording.ts")).href;
const PREVIEW_BASE_SOURCE = `export * from ${JSON.stringify(GPUI_BASE_URL)};
import { recordedElement } from ${JSON.stringify(RECORDING_URL)};
export const Popover = { new: (...args) => recordedElement("Popover.new", ...args) };
export const Link = { new: (...args) => recordedElement("Link.new", ...args) };`;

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

type LaunchFixtures = PreviewFixtures["launch"];
type LaunchCase = [string, LaunchKey, (launch: LaunchFixtures) => ViewState];

export const LAUNCH_CASES: LaunchCase[] = [
  ["codex", "codex", () => ({})],
  ["codex, provider list open", "codex", () => ({ open: "provider" })],
  ["codex, model list open", "codex", () => ({ open: "model", showHidden: true })],
  ["claude", "claude", () => ({})],
  ["claude, effort list open", "claude", () => ({ open: "effort" })],
  [
    "pi",
    "pi",
    (launch) => ({
      values: {
        ...launch.defaultValues(launch.SPECS.pi),
        model: "m1",
        effort: "high",
        off: ["session"],
      },
    }),
  ],
  [
    "pi, thinking list open",
    "pi",
    (launch) => ({
      open: "effort",
      values: { ...launch.defaultValues(launch.SPECS.pi), model: "m1", effort: "high" },
    }),
  ],
  ["opencode", "opencode", () => ({})],
  ["opencode, model list open", "opencode", () => ({ open: "model" })],
  [
    "opencode, paid model list open",
    "opencode",
    () => ({ open: "model", modelGroup: "paid", showHidden: true }),
  ],
  ["opencode, group list open", "opencode", () => ({ open: "model", groupOpen: true })],
];

const SETTINGS_CASES: [string, string | null][] = [
  ["settings page, codex selected, no permission menu", null],
  ["settings page, codex selected, permission selector codex (page-view input)", "codex"],
];

function groupOf(option: unknown): unknown {
  return typeof option === "object" && option !== null && "group" in option
    ? (option.group ?? null)
    : null;
}

export function launchView(
  fixtures: Pick<PreviewFixtures, "host" | "launch">,
  key: LaunchKey,
  state: ViewState,
) {
  const { host, launch } = fixtures;
  const spec = launch.SPECS[key];
  const editors = Object.fromEntries(
    Object.entries(spec.options)
      .filter(([, option]) => option.type === "editor")
      .map(([id]) => [
        id,
        { input: host.input(id === "agents" ? "{}" : "hello"), dirty: false, error: null },
      ]),
  );
  const { open = null, values, ...rest } = state;
  return host.agentLaunchOptionsView(key, {
    values: values ?? {
      ...launch.defaultValues(spec),
      model: "m1",
      effort: "high",
      codexOff: key === "codex" ? ["apps"] : [],
      advisorModel: "opus",
    },
    editors,
    models: MODELS,
    hidden: new Set(["m2"]),
    showHidden: false,
    error: "",
    providerId: "none",
    providers: { omlx: { name: "oMLX", host: "http://h/v1", models: ["x"], iconPath: "" } },
    open,
    styles: ["default", "Explanatory"],
    naming: false,
    nameError: false,
    styleInput: host.input(),
    modelGroup: groupOf(spec.options.model),
    groupOpen: false,
    ...rest,
  });
}

function settingsOwner(permissionOpen: string | null): AgentSettingsViewOwner {
  return {
    allRows: () => ({ all: [] }),
    unofficialRows: () => [],
    permissionOpen,
    onPermissionKey: () => false,
    handleKeyDown: () => false,
    width: 800,
    refreshing: false,
    sidebarSelection: "codex",
    loading: false,
    agents: [],
    lastChecked: null,
    externalConflict: false,
    anyDirty: () => false,
    handle: {},
  } as unknown as AgentSettingsViewOwner;
}

export function launchStates(fixtures: Pick<PreviewFixtures, "host" | "launch">): PreviewState[] {
  return LAUNCH_CASES.map(([name, key, state]) => ({
    name,
    surface: "launch",
    key,
    sources: LAUNCH_SOURCES,
    limits: [],
    render: () => launchView(fixtures, key, state(fixtures.launch)).render(),
  }));
}

export function settingsStates(fixtures: PreviewFixtures): PreviewState[] {
  return SETTINGS_CASES.map(([name, permissionOpen]) => ({
    name,
    surface: "settings",
    key: "settings",
    sources: SETTINGS_SOURCES,
    limits: [
      "The page-view fixture supplies no agent rows and selects codex, so the global section and permission popovers are not rendered.",
      "The global section's gateway and permission controls need a full settings owner; they are NOT RUN here.",
    ],
    render: () =>
      fixtures.settings.settingsPageView(
        settingsOwner(permissionOpen),
        fixtures.theme as never,
        fixtures.host.cx,
      ),
  }));
}

function previewStates(fixtures: PreviewFixtures): PreviewState[] {
  return [...launchStates(fixtures), ...settingsStates(fixtures)];
}

function visitNodes(value: unknown, visit: (node: RecordedNode) => void): void {
  if (Array.isArray(value)) {
    value.forEach((item) => visitNodes(item, visit));
    return;
  }
  if (typeof value !== "object" || value === null) return;
  if (Array.isArray((value as RecordedNode).c)) visit(value as RecordedNode);
  Object.values(value).forEach((item) => visitNodes(item, visit));
}

export function controlsOf(tree: RecordedNode): Record<string, number> {
  const counts = new Map<string, number>();
  visitNodes(tree, (node) => {
    for (const [key, values] of node.c) {
      if (key === "id" && Array.isArray(values) && typeof values[0] === "string")
        counts.set(values[0], (counts.get(values[0]) ?? 0) + 1);
    }
  });
  return Object.fromEntries([...counts].sort(([a], [b]) => a.localeCompare(b)));
}

export function recordState(
  fixtures: Pick<PreviewFixtures, "host" | "runtime">,
  state: PreviewState,
): PreviewRecord {
  const { host, runtime } = fixtures;
  const live = runtime.setAgentConfigRuntime({ key: state.surface, argv: [] });
  host.installHost({
    props: () => ({ key: state.key, space: "s1", name: state.key, argv: [state.key] }),
  });
  try {
    const tree = host.nodeOf(state.render()) as RecordedNode;
    return {
      name: state.name,
      surface: state.surface,
      sources: state.sources,
      coverage: {
        supported: ["structural tree", "registered events", "control ids", "effects"],
        limits: [...SHARED_LIMITS, ...state.limits],
      },
      controls: controlsOf(tree),
      events: live.handlers.map(([event, , id]) => ({ event, id: id ?? null })),
      effects: { log: live.log, files: [...live.files.keys()] },
      tree,
    };
  } finally {
    runtime.clearAgentConfigRuntime();
    host.resetHost();
  }
}

let stubsRegistered = false;
function registerStubHooks(): void {
  if (stubsRegistered) return;
  stubsRegistered = true;
  registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === "gpui-base") return { url: PREVIEW_BASE_URL, shortCircuit: true };
      const file = STUB_FILES[specifier];
      return file
        ? { url: pathToFileURL(join(ROOT, file)).href, shortCircuit: true }
        : nextResolve(specifier, context);
    },
    load(url, context, nextLoad) {
      return url === PREVIEW_BASE_URL
        ? { format: "module", source: PREVIEW_BASE_SOURCE, shortCircuit: true }
        : nextLoad(url, context);
    },
  });
}

async function loadFixtures() {
  registerStubHooks();
  const host = await import("../components/agent-launch/host.js");
  const runtime = await import("./agent-config-runtime.js");
  const launch = await import("../../src/services/agent-launch/agent-launch.js");
  const settings = await import("../../src/components/agent-settings/page-view.js");
  return { host, runtime, launch, settings, theme: host.THEME };
}

export async function previewCatalog(): Promise<PreviewCatalog> {
  const fixtures = await loadFixtures();
  const states = previewStates(fixtures).map((state) => recordState(fixtures, state));
  return { generator: "test/support/ui-preview.ts", states };
}

function outputPath(argv: string[]): string {
  const at = argv.indexOf("--out");
  return at === -1 ? PREVIEW_OUTPUT : resolve(argv[at + 1] ?? PREVIEW_OUTPUT);
}

if (import.meta.main) {
  const catalog = await previewCatalog();
  const target = outputPath(process.argv.slice(2));
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, `${JSON.stringify(catalog, null, 2)}\n`);
  console.log(`ui-preview: ${catalog.states.length} states -> ${target}`);
}
