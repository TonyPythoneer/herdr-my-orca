import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { it, test, vi } from "vite-plus/test";
import { APP_PREFIX } from "@/settings/definitions/app";
import { callsOf as kitCalls } from "@/test/stubs/gpui-kit";
import { callsOf as baseCalls } from "@/test/stubs/gpui-base";
import { loadBuildEntries } from "@/vite-plus/tasks/deploy/build-manifests";
import { runPiProviderContract } from "@/test/support/pi-provider-contract";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const candidate = process.env.HERDR_DELIVERY_CANDIDATE ?? join(root, "dist");
const entries = loadBuildEntries(root);

it("delivers every mod file under one mods directory", () => {
  const directories = readdirSync(join(candidate, "mods"), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
  assert.deepEqual(directories, [APP_PREFIX]);
});

for (const entry of entries) {
  it(`loads ${entry.output} against the TypeScript host stubs`, async () => {
    await import(pathToFileURL(join(candidate, entry.output)).href);
  });
}

it("the built Pi provider satisfies the registration contract", async () => {
  const pi = entries.find(({ file }) => file === "pi-provider.js");
  assert.ok(pi, "missing Pi provider entry");
  const provider = (await import(pathToFileURL(join(candidate, pi.output)).href)).default;
  runPiProviderContract(provider);
});

it("the emitted core selects separate role instances and rejects unknown roles", async () => {
  const { default: Core } = await import(
    pathToFileURL(join(candidate, `mods/${APP_PREFIX}/main.js`)).href
  );
  const first = new Core();
  const second = new Core();
  const invalid = new Core();
  const role = `${APP_PREFIX}-right-sidebar-placeholders`;
  try {
    const mount = (instance: InstanceType<typeof Core>, tab: string): void => {
      const props = { role, tab };
      vi.stubGlobal("__herdrProps", () => props);
      instance.init(props);
    };
    mount(first, "workspaces");
    mount(second, "ports");
    invalid.init({ role: "constructor" });

    const collectedIds = (node: unknown): unknown[] =>
      typeof node === "object" && node !== null
        ? [...kitCalls(node), ...baseCalls(node)].flatMap(([method, values]) =>
            method === "child" ? collectedIds(values[0]) : method === "id" ? values : [],
          )
        : [];

    vi.stubGlobal("__herdrProps", () => ({ role, tab: "workspaces" }));
    assert.ok(collectedIds(first.render()).includes("right-sidebar-placeholders--gap-workspaces"));
    vi.stubGlobal("__herdrProps", () => ({ role, tab: "ports" }));
    assert.ok(collectedIds(second.render()).includes("right-sidebar-placeholders--gap-ports"));
    first.close();
    assert.match(first.render(), /missing or unknown View role/);
    assert.ok(collectedIds(second.render()).includes("right-sidebar-placeholders--gap-ports"));
    assert.match(invalid.render(), /missing or unknown View role/);
  } finally {
    vi.unstubAllGlobals();
  }
});

it("mounting the emitted New Tab role neither opens Agent Launch Options nor launches an agent", async () => {
  const { default: Core } = await import(
    pathToFileURL(join(candidate, `mods/${APP_PREFIX}/main.js`)).href
  );
  const view = new Core();
  const input = { role: `${APP_PREFIX}-new-tab-menu` };
  const commands = vi.fn();
  const open = vi.fn();
  const jobs: Array<(context: unknown) => unknown> = [];
  const focus = vi.fn();
  const cx = { focus_handle: () => ({ focus }), notify() {}, spawn: (job) => jobs.push(job) };
  try {
    vi.stubGlobal("__herdrProps", () => input);
    vi.stubGlobal("__herdrRun", commands);
    vi.stubGlobal("__herdrOpenOverlay", open);
    view.init(input, cx);
    while (jobs.length > 0) {
      await jobs.shift()?.(cx);
    }
    assert.equal(focus.mock.calls.length, 1);
    assert.deepEqual(commands.mock.calls, []);
    assert.deepEqual(open.mock.calls, []);
    view.close(cx);
  } finally {
    vi.unstubAllGlobals();
  }
});

it("the emitted right sidebar role consumes its command and ignores another role's payload", async () => {
  const { default: Core } = await import(
    pathToFileURL(join(candidate, `mods/${APP_PREFIX}/main.js`)).href
  );
  const view = new Core();
  const input = { role: `${APP_PREFIX}-right-sidebar-header` };
  const commands = vi.fn();
  const inputQueue = [
    "header--new-tab",
    "right-sidebar-header--search",
    "right-sidebar-header--files",
  ];
  const jobs: Array<(context: unknown) => unknown> = [];
  const notify = vi.fn();
  const cx = { notify, spawn: (job) => jobs.push(job) };
  try {
    vi.stubGlobal("__herdrProps", () => input);
    vi.stubGlobal("__herdrRun", commands);
    vi.stubGlobal("__herdrNextCommand", async () => {
      if (inputQueue.length === 1) view.close(cx);
      return inputQueue.shift();
    });
    view.init(input, cx);
    await Promise.all(jobs.map((job) => job(cx)));
    assert.deepEqual(commands.mock.calls, [
      ["layout.show", { id: "right-sidebar" }],
      ["layout.select", { stack: "right-sidebar-content", child: "right-sidebar-explorer" }],
      [`${APP_PREFIX}.files--search`],
    ]);
    assert.equal(notify.mock.calls.length, 1);
  } finally {
    vi.unstubAllGlobals();
  }
});

const LAZY_ROLE_IDS = [
  `${APP_PREFIX}-agent-settings`,
  `${APP_PREFIX}-agent-launch-options`,
  `${APP_PREFIX}-files`,
  `${APP_PREFIX}-changes`,
  `${APP_PREFIX}-right-sidebar-agents`,
  `${APP_PREFIX}-usage-stats`,
  `${APP_PREFIX}-worktree`,
  `${APP_PREFIX}-diff`,
  `${APP_PREFIX}-tasks`,
  `${APP_PREFIX}-floating-workspace`,
  `${APP_PREFIX}-handoff`,
  `${APP_PREFIX}-split-menu`,
  `${APP_PREFIX}-welcome-page`,
  `${APP_PREFIX}-context-menu`,
  `${APP_PREFIX}-new-tab-menu`,
];

test.for(LAZY_ROLE_IDS)("the delivered lazy role %s loads and renders", async (role) => {
  const { default: Core } = await import(
    pathToFileURL(join(candidate, `mods/${APP_PREFIX}/main.js`)).href
  );
  const view = new Core();
  const jobs: Array<(context: unknown) => unknown> = [];
  const task = { cancel: vi.fn() };
  const cx = {
    notify: vi.fn(),
    spawn: (job: (context: unknown) => unknown) => jobs.push(job),
    focus_handle: () => ({ focus: vi.fn() }),
    sleep: () => Promise.resolve(),
    timer: { every: () => task, after: () => task },
  };
  try {
    vi.stubGlobal("__herdrProps", () => ({ role }));
    vi.stubGlobal("window", {
      appearance: () => "dark",
      viewport_size: () => ({ width: 1280, height: 800 }),
    });
    view.init({ role }, cx);
    assert.ok(jobs[0], `lazy role ${role} queued no load job`);
    await jobs[0](cx);
    const output: unknown = view.render(cx);
    assert.notStrictEqual(output, "");
    if (typeof output === "string") {
      assert.doesNotMatch(output, /failed to load|missing or unknown/);
    }
  } finally {
    vi.unstubAllGlobals();
  }
});

it("production delivers lazy chunks next to main.js", () => {
  const modDir = join(candidate, "mods", APP_PREFIX);
  const files = readdirSync(modDir);
  const chunks = files.filter((file) => /^lazy-[\w.-]+-[\w-]{8}\.js$/.test(file));
  assert.ok(chunks.length >= 13, `expected at least 13 lazy chunks, found ${chunks.length}`);
  const main = readFileSync(join(modDir, "main.js"), "utf8");
  const specifiers = [...main.matchAll(/import\(`([^`]+)`\)|import\("([^"]+)"\)/g)].map(
    (match) => match[1] ?? match[2] ?? "",
  );
  assert.ok(specifiers.length > 0, "main.js has no dynamic imports");
  for (const specifier of specifiers) {
    assert.ok(specifier.startsWith("./"), `dynamic import ${specifier} is not mod-local`);
    assert.ok(
      existsSync(join(modDir, specifier.slice(2))),
      `dynamic import ${specifier} does not resolve next to main.js`,
    );
  }
});
