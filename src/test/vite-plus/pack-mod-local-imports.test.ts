import { it } from "vite-plus/test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { packModLocalImportsPlugin } from "../../../src/vite-plus/plugins/pack-mod-local-imports.ts";

const root = "/workspace";
const rows = [
  ["mods/orca-a/main.js", { source: "src/components/orca-a/main.ts", packId: "orca-a-main" }],
  [
    "mods/orca-a/right-sidebar-motion.js",
    { source: "src/shared/right-sidebar-motion.ts", packId: "right-sidebar-motion" },
  ],
  ["mods/orca-b/main.js", { source: "src/components/orca-b/main.ts", packId: "orca-b-main" }],
  [
    "mods/orca-b/right-sidebar-motion.js",
    { source: "src/shared/right-sidebar-motion.ts", packId: "right-sidebar-motion" },
  ],
] as const;

it("rewrites canonical shared imports to each consumer mod copy", () => {
  const plugin = packModLocalImportsPlugin({ rows, root });
  const code =
    'import { rightSidebarFrame } from "../../shared/right-sidebar-motion.js";\nexport { rightSidebarFrame };';
  assert.equal(
    plugin.renderChunk(code, { fileName: "typed/orca-a-main.js" }),
    'import { rightSidebarFrame } from "./right-sidebar-motion.js";\nexport { rightSidebarFrame };',
  );
  assert.equal(
    plugin.renderChunk(code, { fileName: "typed/orca-b-main.js" }),
    'import { rightSidebarFrame } from "./right-sidebar-motion.js";\nexport { rightSidebarFrame };',
  );
});

it("resolves generated product modules and nested pack imports by emitted path", () => {
  const generated = resolve(root, ".vite/product/product-assets.ts");
  const plugin = packModLocalImportsPlugin({
    rows: [
      [
        "mods/brain-new-tab-menu/new-tab-models.js",
        {
          source: "src/config/definitions/new-tab-models.ts",
          packId: "config/definitions/new-tab-models",
        },
      ],
      [
        "mods/brain-new-tab-menu/agent-launch-specs.js",
        { source: "src/config/definitions/agent-launch-specs.ts", packId: "agent-launch-specs" },
      ],
    ],
    root,
    aliasSources: new Map([[generated, "src/config/definitions/product-assets.ts"]]),
  });
  assert.equal(
    plugin.resolveId("../config/definitions/product-assets.js", `${root}/src/components/menu.ts`),
    generated,
  );
  assert.equal(
    plugin.renderChunk('import { SPECS } from "../../agent-launch-specs.js";', {
      fileName: "config/definitions/new-tab-models.js",
      modules: { [`${root}/src/config/definitions/new-tab-models.ts`]: {} },
    }),
    'import { SPECS } from "./agent-launch-specs.js";',
  );
});

it("rewrites Pack chunk ids to their mod-local delivered filenames", () => {
  const featureRows = [
    [
      "mods/orca-right-sidebar-header/main.js",
      {
        source: "src/components/right-sidebar/native-right-sidebar-header.ts",
        packId: "orca-right-sidebar-header-main",
      },
    ],
    [
      "mods/orca-right-sidebar-header/right-sidebar-tool-gating.js",
      {
        source: "src/composables/right-sidebar/right-sidebar-tool-gating.ts",
        packId: "orca-right-sidebar-header-right-sidebar-tool-gating",
      },
    ],
  ] as const;
  const plugin = packModLocalImportsPlugin({ rows: featureRows, root });
  const code =
    'import { visibleTools } from "./orca-right-sidebar-header-right-sidebar-tool-gating.js";';
  assert.equal(
    plugin.renderChunk(code, { fileName: "typed/orca-right-sidebar-header-main.js" }),
    'import { visibleTools } from "./right-sidebar-tool-gating.js";',
  );
});

it("rewrites preserved source-root imports for registered files to mod-local paths", () => {
  const plugin = packModLocalImportsPlugin({
    rows: [
      [
        "mods/orca-demo/main.js",
        { source: "src/components/orca-demo/main.ts", packId: "orca-demo-main" },
      ],
      [
        "mods/orca-demo/commands.js",
        { source: "src/components/orca-demo/commands.ts", packId: "orca-demo-commands" },
      ],
    ],
    root,
  });
  const code = 'import { COMMAND } from "./mods/orca-demo/commands.js";';
  assert.equal(
    plugin.renderChunk(code, { fileName: "typed/orca-demo-main.js" }),
    'import { COMMAND } from "./commands.js";',
  );
});

it("leaves nested imports alone when their basename matches a Pack id", () => {
  const plugin = packModLocalImportsPlugin({
    rows: [
      ["mods/demo/main.js", { source: "src/components/demo/main.ts", packId: "demo-main" }],
      [
        "mods/demo/demo-helper.js",
        { source: "src/components/demo/helper.ts", packId: "demo-helper" },
      ],
    ],
    root,
  });
  const code = 'import { old } from "./legacy/demo-helper.js";';
  assert.equal(plugin.renderChunk(code, { fileName: "typed/demo-main.js" }), null);
});

it("leaves external and unmigrated local imports unchanged", () => {
  const plugin = packModLocalImportsPlugin({ rows, root });
  const code = 'import { View } from "gpui-kit";\nimport { old } from "./legacy.js";';
  assert.equal(plugin.renderChunk(code, { fileName: "typed/orca-a-main.js" }), null);
  assert.equal(plugin.renderChunk(code, { fileName: "typed/unmanaged.js" }), null);
});

it("fails closed if a canonical source has no generated copy for the consumer mod", () => {
  const plugin = packModLocalImportsPlugin({ rows: rows.slice(0, 3), root });
  const code = 'import { rightSidebarFrame } from "../../shared/right-sidebar-motion.js";';
  assert.throws(
    () => plugin.renderChunk(code, { fileName: "typed/orca-b-main.js" }),
    /no generated output in mod orca-b/,
  );
});

it("importSource returns undefined for unknown node types", () => {
  const plugin = packModLocalImportsPlugin({ rows, root });
  const code = 'import("dynamic").then(() => {});';
  const result = plugin.renderChunk(code, { fileName: "typed/orca-a-main.js" });
  assert.equal(result, null);
});

it("relativeSource returns null when no candidate matches bySource", () => {
  const plugin = packModLocalImportsPlugin({ rows, root });
  const code = 'import { x } from "./nonexistent.js";';
  const result = plugin.renderChunk(code, { fileName: "typed/orca-a-main.js" });
  assert.equal(result, null);
});

it("outputSpecifier throws when a source resolves to multiple mod-local paths", () => {
  // Same packId maps to two outputs in different mods with different relative paths
  const ambiguousRows = [
    ["mods/orca-a/main.js", { source: "src/components/orca-a/main.ts", packId: "orca-a-main" }],
    ["mods/orca-b/main.js", { source: "src/components/orca-a/main.ts", packId: "orca-a-main" }],
    [
      "mods/orca-a/right-sidebar-motion.js",
      { source: "src/shared/right-sidebar-motion.ts", packId: "right-sidebar-motion" },
    ],
    [
      "mods/orca-b/shared/right-sidebar-motion.js",
      { source: "src/shared/right-sidebar-motion.ts", packId: "right-sidebar-motion" },
    ],
  ] as const;
  const plugin = packModLocalImportsPlugin({ rows: ambiguousRows, root });
  const code = 'import { rightSidebarFrame } from "../../shared/right-sidebar-motion.js";';
  assert.throws(
    () => plugin.renderChunk(code, { fileName: "typed/orca-a-main.js" }),
    /resolves to different mod-local paths/,
  );
});

it("derives unlisted transitive outputs from the native module graph and avoids collisions", () => {
  const root = mkdtempSync(join(tmpdir(), "mod-output-graph-"));
  const entryId = resolve(root, "src/components/orca-a/main.ts");
  const helperId = resolve(root, "src/services/helper.ts");
  const inventoryPath = join(root, ".vite/product/module-outputs.json");
  try {
    const plugin = packModLocalImportsPlugin({
      rows: [
        ["mods/orca-a/main.js", { source: "src/components/orca-a/main.ts", packId: "orca-a-main" }],
        ["mods/orca-a/helper.js", { source: "src/services/legacy.ts", packId: "helper" }],
      ],
      root,
      entries: [{ source: "src/components/orca-a/main.ts", output: "mods/orca-a/main.js" }],
      inventoryPath,
    });
    const graph = new Map([
      [entryId, { importedIds: [helperId], dynamicallyImportedIds: [] }],
      [helperId, { importedIds: [], dynamicallyImportedIds: [] }],
    ]);
    plugin.buildEnd.call({ getModuleInfo: (id: string) => graph.get(id) ?? null });
    plugin.generateBundle.call(
      {},
      {},
      {
        "services/helper.js": {
          type: "chunk",
          fileName: "services/helper.js",
          modules: { [helperId]: {} },
        },
      },
    );
    const inventory = JSON.parse(readFileSync(inventoryPath, "utf8"));
    assert.equal(inventory.app_prefix, "orca");
    assert.deepEqual(inventory.rows, [
      {
        source: "src/services/helper.ts",
        output: "mods/orca-a/services/helper.js",
        packId: "services/helper",
      },
    ]);
    assert.equal(
      plugin.renderChunk('import { value } from "../../services/helper.js";', {
        fileName: "typed/orca-a-main.js",
        modules: { [entryId]: {} },
      }),
      'import { value } from "./services/helper.js";',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
