import { APP_PREFIX } from "@/settings/definitions/app";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "vitest";
import { checkArchitecture } from "@/vite-plus/tasks/check/architecture-contract";

const errorsFor = (entries: [string, string][]): string[] =>
  checkArchitecture(new Map(entries)).errors;

const ruleErrors = (entries: [string, string][], rule: string): string[] =>
  errorsFor(entries).filter((error) => error.startsWith(`${rule}:`));

it("accepts vitest and rejects vite-plus imports in tests", () => {
  const rule = "vite-plus-test-import";
  assert.deepEqual(errorsFor([["src/test/x.test.ts", 'import { test } from "vitest";']]), []);
  assert.deepEqual(
    errorsFor([["src/test/x.test.ts", 'import { serialize } from "vitest/browser";']]),
    [],
  );
  assert.deepEqual(errorsFor([["src/test/x.test.ts", 'export { test } from "vitest";']]), []);
  assert.deepEqual(
    errorsFor([["src/test/x.test.ts", 'export const load = () => import("vitest");']]),
    [],
  );
  assert.deepEqual(errorsFor([["src/test/x.test.ts", 'import { test } from "vite-plus/test";']]), [
    `${rule}: src/test/x.test.ts: imports vite-plus/test`,
  ]);
  assert.deepEqual(
    errorsFor([["src/test/x.test.ts", 'import { defineConfig } from "vite-plus";']]),
    [`${rule}: src/test/x.test.ts: imports vite-plus`],
  );
  assert.deepEqual(errorsFor([["src/test/x.test.ts", 'export { test } from "vite-plus/test";']]), [
    `${rule}: src/test/x.test.ts: imports vite-plus/test`,
  ]);
  assert.deepEqual(
    errorsFor([["src/test/x.test.ts", 'export const load = () => import("vite-plus/test");']]),
    [`${rule}: src/test/x.test.ts: imports vite-plus/test`],
  );
  assert.deepEqual(
    errorsFor([[".github/scripts/x.test.ts", 'import { test } from "vitest";']]),
    [],
  );
  assert.deepEqual(
    errorsFor([[".github/scripts/x.test.ts", 'import { test } from "vite-plus/test";']]),
    [`${rule}: .github/scripts/x.test.ts: imports vite-plus/test`],
  );
});

it("rejects vitest imports from product source and accepts them in test files", () => {
  const rule = "vitest-in-product";
  assert.deepEqual(ruleErrors([["src/app/x.ts", 'import { test } from "vitest";']], rule), [
    `${rule}: src/app/x.ts: imports vitest`,
  ]);
  assert.deepEqual(
    ruleErrors([["src/app/x.ts", 'import { serialize } from "vitest/browser";']], rule),
    [`${rule}: src/app/x.ts: imports vitest/browser`],
  );
  assert.deepEqual(
    ruleErrors([["src/test/helper.ts", 'import { test } from "vitest";']], rule),
    [],
  );
  assert.deepEqual(ruleErrors([["src/app/x.test.ts", 'import { test } from "vitest";']], rule), []);
});

it("rejects config that value-imports implementation and accepts type-only references", () => {
  const rule = "config-imports-runtime";
  assert.equal(
    ruleErrors(
      [
        ["src/settings/a.ts", 'import { x } from "@/app/services/s.js";'],
        ["src/app/services/s.ts", "export const x = 1;"],
      ],
      rule,
    ).length,
    1,
  );
  assert.deepEqual(
    ruleErrors(
      [
        ["src/settings/a.ts", 'import type { X } from "@/app/services/s.js";'],
        ["src/app/services/s.ts", "export type X = 1;"],
      ],
      rule,
    ),
    [],
  );
});

it.each([
  ["value import of a native element factory", 'import { div } from "gpui-kit";', 1],
  [
    "type-only import from a native UI library",
    'import type { NativeElement } from "gpui-kit";',
    0,
  ],
] as const)("checks UI TypeScript element imports: %s", (_name, source, expectedCount) => {
  assert.equal(
    ruleErrors([["src/app/x.ts", source]], "ui-ts-builds-elements").length,
    expectedCount,
  );
});

it("allows UI TypeScript element imports under components", () => {
  assert.equal(
    ruleErrors(
      [["src/app/components/x.ts", 'import { div } from "gpui-kit";']],
      "ui-ts-builds-elements",
    ).length,
    0,
  );
});

it("rejects runtime layers that value-import tooling and accepts tooling importing runtime", () => {
  const rule = "runtime-imports-tooling";
  assert.equal(
    ruleErrors(
      [
        ["src/app/services/s.ts", 'import { t } from "@/vite-plus/tasks/t.js";'],
        ["src/vite-plus/tasks/t.ts", "export const t = 1;"],
      ],
      rule,
    ).length,
    1,
  );
  assert.deepEqual(
    errorsFor([
      ["src/vite-plus/tasks/t.ts", 'import { s } from "@/app/services/s.js";'],
      ["src/app/services/s.ts", "export const s = 1;"],
    ]),
    [],
  );
});

it("rejects product imports from injected runtime", () => {
  assert.deepEqual(
    ruleErrors(
      [
        ["src/app/components/x.ts", 'import { record } from "@/devtools/services/recorder";'],
        ["src/devtools/services/recorder.ts", "export const record = () => {};"],
      ],
      "product-imports-inject",
    ),
    ["product-imports-inject: src/app/components/x.ts: imports src/devtools/services/recorder.ts"],
  );
});

it.each([
  {
    name: "devtools UI value-imports observability",
    files: [
      [
        "src/devtools/components/a.ts",
        'import { getStateWrites } from "@/devtools/services/state-writes";',
      ] as [string, string],
      ["src/devtools/services/state-writes.ts", "export const getStateWrites = () => [];"] as [
        string,
        string,
      ],
    ],
    expected: [
      "devtools-components-imports-host: src/devtools/components/a.ts: imports src/devtools/services/state-writes.ts",
    ] as string[],
  },
  {
    name: "devtools UI type-imports observability",
    files: [
      [
        "src/devtools/components/a.ts",
        'import type { StateWrite } from "@/devtools/services/state-writes";',
      ] as [string, string],
      ["src/devtools/services/state-writes.ts", "export type StateWrite = unknown;"] as [
        string,
        string,
      ],
    ],
    expected: [] as string[],
  },
  {
    name: "devtools UI value-imports entries",
    files: [
      [
        "src/devtools/components/a.ts",
        'import { debugComponentTree } from "@/devtools/runtime/debug";',
      ] as [string, string],
      ["src/devtools/runtime/debug.ts", "export const debugComponentTree = () => {};"] as [
        string,
        string,
      ],
    ],
    expected: [
      "devtools-components-imports-host: src/devtools/components/a.ts: imports src/devtools/runtime/debug.ts",
    ] as string[],
  },
  {
    name: "devtools UI value-imports the shared-state exception",
    files: [
      [
        "src/devtools/components/a.ts",
        'import { defineState } from "@/app/stores/shared-state";',
      ] as [string, string],
      ["src/app/stores/shared-state.ts", "export const defineState = () => {};"] as [
        string,
        string,
      ],
    ],
    expected: [] as string[],
  },
  {
    name: "devtools UI value-imports product stores",
    files: [
      ["src/devtools/components/a.ts", 'import { usage } from "@/app/stores/usage/usage";'] as [
        string,
        string,
      ],
      ["src/app/stores/usage/usage.ts", "export const usage = 1;"] as [string, string],
    ],
    expected: [
      "devtools-components-imports-host: src/devtools/components/a.ts: imports src/app/stores/usage/usage.ts",
    ] as string[],
  },
  {
    name: "devtools store value-imports observability",
    files: [
      [
        "src/devtools/services/a.ts",
        'import { getStateWrites } from "@/devtools/services/state-writes";',
      ] as [string, string],
      ["src/devtools/services/state-writes.ts", "export const getStateWrites = () => [];"] as [
        string,
        string,
      ],
    ],
    expected: [] as string[],
  },
])("enforces devtools UI host imports: $name", ({ files, expected }) => {
  assert.deepEqual(ruleErrors(files, "devtools-components-imports-host"), expected);
});

it("rejects runtime value imports from tests and type declarations", () => {
  for (const layer of ["test", "types"]) {
    const errors = ruleErrors(
      [
        ["src/app/services/s.ts", `import { t } from "@/${layer}/t.js";`],
        [`src/${layer}/t.ts`, "export const t = 1;"],
      ],
      "runtime-imports-tooling",
    );
    assert.equal(errors.length, 1, layer);
  }
});

it("rejects primitives that import product components and accepts primitives importing config", () => {
  const rule = "ui-primitives-import-product";
  assert.equal(
    ruleErrors(
      [
        ["src/app/components/button.tsx", 'import { s } from "@/app/stores/s.js";'],
        ["src/app/stores/s.ts", "export const s = 1;"],
      ],
      rule,
    ).length,
    1,
  );
  assert.deepEqual(
    errorsFor([
      ["src/app/components/button.tsx", 'import { k } from "@/settings/k.js";'],
      ["src/settings/k.ts", "export const k = 1;"],
    ]),
    [],
  );
});

it("rejects primitives that import business services and accepts type-only references", () => {
  const rule = "ui-primitives-import-product";
  assert.equal(
    ruleErrors(
      [
        ["src/app/components/button.tsx", 'import { s } from "@/app/services/s.js";'],
        ["src/app/services/s.ts", "export const s = 1;"],
      ],
      rule,
    ).length,
    1,
  );
  assert.deepEqual(
    errorsFor([
      ["src/app/components/button.tsx", 'import type { S } from "@/app/services/s.js";'],
      ["src/app/services/s.ts", "export type S = number;"],
    ]),
    [],
  );
});

it("rejects models that value-import implementation and accepts type-only imports", () => {
  const rule = "models-import-implementation";
  assert.equal(
    ruleErrors(
      [
        ["src/app/models/x/c.ts", 'import { v } from "@/app/components/v.js";'],
        ["src/app/components/v.ts", "export const v = 1;"],
      ],
      rule,
    ).length,
    1,
  );
  assert.deepEqual(
    errorsFor([
      ["src/app/models/x/c.ts", 'import type { V } from "@/app/components/v.js";'],
      ["src/app/components/v.ts", "export type V = 1;"],
    ]),
    [],
  );
});

it("rejects services that value-import UI and accepts service-to-service imports", () => {
  const rule = "services-import-ui";
  assert.equal(
    ruleErrors(
      [
        ["src/app/services/s/a.ts", 'import { d } from "@/app/components/d/d.js";'],
        ["src/app/components/d/d.ts", "export const d = 1;"],
      ],
      rule,
    ).length,
    1,
  );
  assert.deepEqual(
    errorsFor([
      ["src/app/services/s/a.ts", 'import { b } from "../t/b.js";'],
      ["src/app/services/t/b.ts", "export const b = 1;"],
    ]),
    [],
  );
});

it("resolves source aliases for layer contracts and reports missing alias targets", () => {
  const forbiddenImport = ruleErrors(
    [
      ["src/app/services/s.ts", 'import { c } from "@/app/components/c.js";'],
      ["src/app/components/c.tsx", "export const c = 1;"],
    ],
    "services-import-ui",
  );
  assert.equal(forbiddenImport.length, 1);
  assert.deepEqual(
    errorsFor([["src/app/services/s.ts", 'import { missing } from "@/app/missing.js";']]),
    ["unresolved-import: src/app/services/s.ts: @/app/missing.js"],
  );
});

it("rejects a dynamic import that reaches a forbidden layer", () => {
  assert.equal(
    ruleErrors(
      [
        ["src/app/services/s.ts", 'export const load = () => import("@/app/components/c.js");'],
        ["src/app/components/c.tsx", "export const c = 1;"],
      ],
      "services-import-ui",
    ).length,
    1,
  );
});

it("rejects state, service, and model layers that value-import a UI library", () => {
  const rule = "non-ui-layer-renders";
  assert.equal(
    ruleErrors([["src/app/services/r.ts", 'import { h_flex } from "gpui-base";']], rule).length,
    1,
  );
  assert.equal(
    ruleErrors([["src/app/stores/f.ts", 'export { div } from "gpui-kit";']], rule).length,
    1,
  );
  assert.deepEqual(
    errorsFor([
      [
        "src/app/services/r.ts",
        'import type { Context } from "gpui-kit";\nimport { exec } from "herdr";',
      ],
    ]),
    [],
  );
});

it("rejects non-UI layers that reach UI libraries through re-export chains", () => {
  for (const layer of ["services", "models", "stores", "storage"])
    assert.equal(
      ruleErrors(
        [
          [`src/app/${layer}/render.ts`, 'import { row } from "@/app/components/exports.js";'],
          ["src/app/components/exports.ts", 'export * from "./elements.js";'],
          ["src/app/components/elements.ts", 'export { h_flex as row } from "gpui-base";'],
        ],
        "non-ui-layer-renders",
      ).length,
      1,
    );
});

it("rejects services that launder UI imports through named and star re-exports", () => {
  for (const reExport of [
    'export * from "@/app/components/widget/widget.js";',
    'export { Widget } from "@/app/components/widget/widget.js";',
  ])
    assert.equal(
      ruleErrors(
        [
          ["src/app/services/exports.ts", reExport],
          ["src/app/components/widget/widget.ts", "export const Widget = {};"],
        ],
        "services-import-ui",
      ).length,
      1,
    );
  assert.ok(
    ruleErrors(
      [
        ["src/app/services/api.ts", 'export { Widget } from "./exports.js";'],
        ["src/app/services/exports.ts", 'export * from "@/app/components/widget/widget.js";'],
        ["src/app/components/widget/widget.ts", "export const Widget = {};"],
      ],
      "services-import-ui",
    ).some((error) =>
      error.startsWith("services-import-ui: src/app/services/api.ts: indirectly imports"),
    ),
  );
});

it("rejects an import cycle among runtime modules and accepts a one-way chain", () => {
  const cycle = errorsFor([
    ["src/app/services/a.ts", 'import { b } from "./b.js";\nexport const a = b;'],
    ["src/app/services/b.ts", 'import { a } from "./a.js";\nexport const b = a;'],
  ]);
  assert.deepEqual(
    cycle.filter((error) => error.startsWith("circular-dependency:")),
    ["circular-dependency: src/app/services/a.ts <-> src/app/services/b.ts"],
  );
  assert.deepEqual(
    errorsFor([
      ["src/app/services/a.ts", 'import { b } from "./b.js";\nexport const a = b;'],
      ["src/app/services/b.ts", "export const b = 1;"],
    ]),
    [],
  );
});

it("rejects Python source under src", () => {
  assert.deepEqual(errorsFor([["src/app/services/x.py", "print(1)"]]), [
    "python-source-forbidden: src/app/services/x.py",
  ]);
  assert.deepEqual(errorsFor([[".github/scripts/x.py", "print(1)"]]), []);
});

it("rejects a Python command literal in runtime sources", () => {
  assert.deepEqual(
    errorsFor([["src/app/services/runner.ts", 'exec("python3", ["-c", "print(1)"]);']]),
    ["python-runtime-dependency: src/app/services/runner.ts:1"],
  );
});

it("rejects a Python shell invocation in runtime shell assets and strings", () => {
  assert.deepEqual(errorsFor([["src/app/services/install.sh", "python3 -c 'print(1)'"]]), [
    "python-runtime-dependency: src/app/services/install.sh:1",
  ]);
  assert.deepEqual(
    errorsFor([["src/app/services/launch.ts", "const snippet = `python3 -I script.py`;"]]),
    ["python-runtime-dependency: src/app/services/launch.ts:1"],
  );
});

it("allows Python in test fixtures and in the checker's own messages", () => {
  assert.deepEqual(
    errorsFor([["src/test/services/runner.test.ts", 'exec("python3", ["-c", "print(1)"]);']]),
    [],
  );
  const checker = readFileSync(
    new URL("../../vite-plus/tasks/check/architecture-contract.ts", import.meta.url),
    "utf8",
  );
  assert.deepEqual(
    errorsFor([["src/vite-plus/tasks/check/architecture-contract.ts", checker]]).filter((error) =>
      error.startsWith("python-"),
    ),
    [],
  );
  assert.deepEqual(
    errorsFor([["src/app/services/messages.ts", 'const message = "python-source-forbidden";']]),
    [],
  );
});

it("rejects stylesheets that import state and accepts config and the styles runtime", () => {
  const rule = "styles-purity";
  assert.equal(
    ruleErrors(
      [
        ["src/app/components/x.styles.ts", 'import { s } from "@/app/stores/s.js";'],
        ["src/app/stores/s.ts", "export const s = 1;"],
      ],
      rule,
    ).length,
    1,
  );
  assert.deepEqual(
    errorsFor([
      [
        "src/app/components/x.styles.ts",
        'import { defineStyles } from "@/app/runtime/styles.js";\nimport { X } from "@/settings/ui-settings/x.js";',
      ],
      ["src/app/runtime/styles.ts", "export const defineStyles = 1;"],
      ["src/settings/ui-settings/x.ts", "export const X = 1;"],
    ]),
    [],
  );
});

it("rejects a reintroduced src/mods directory", () => {
  assert.deepEqual(errorsFor([[`src/mods/${APP_PREFIX}-x/main.ts`, "export {};"]]), [
    `mods-directory-reintroduced: src/mods/${APP_PREFIX}-x/main.ts`,
  ]);
  assert.deepEqual(errorsFor([[`mods/${APP_PREFIX}-x/main.js`, "export {};"]]), []);
});

it("rejects generic architecture directories under src and accepts semantic owners", () => {
  for (const generic of ["shared", "common", "helpers", "utils", "containers", "misc"])
    assert.deepEqual(errorsFor([[`src/app/services/${generic}/x.ts`, "export {};"]]), [
      `generic-architecture-directory: src/app/services/${generic}/x.ts`,
    ]);
  assert.deepEqual(errorsFor([["src/app/services/tabs/x.ts", "export {};"]]), []);
});

it("fails closed on source that cannot be parsed", () => {
  const errors = errorsFor([["src/app/services/broken.ts", "export const = ;"]]);
  assert.equal(errors.length, 1);
  assert.ok(errors[0].startsWith("unparseable: src/app/services/broken.ts:"));
  const testErrors = errorsFor([["src/test/broken.test.ts", "export const = ;"]]);
  assert.equal(testErrors.length, 1);
  assert.ok(testErrors[0].startsWith("unparseable: src/test/broken.test.ts:"));
});

it("rejects a relative import in src that resolves to no file and accepts one that resolves", () => {
  assert.deepEqual(
    errorsFor([
      ["src/app/services/a.ts", 'import { x } from "./missing.js";\nexport const a = x;'],
    ]),
    ["unresolved-import: src/app/services/a.ts: ./missing.js"],
  );
  assert.deepEqual(
    errorsFor([
      ["src/app/services/a.ts", 'import { x } from "./b.js";\nexport const a = x;'],
      ["src/app/services/b.ts", "export const x = 1;"],
    ]),
    [],
  );
});

it("resolves internal JSON modules through the src alias", () => {
  assert.deepEqual(
    errorsFor([
      [
        "src/vite-plus/runtime.ts",
        'import methods from "@/vite-plus/plugins/herdr-app-framework-compiler/sfc/methods.json";',
      ],
      ["src/vite-plus/plugins/herdr-app-framework-compiler/sfc/methods.json", "{}"],
    ]),
    [],
  );
});

it("rejects stores that reach UI through a multi-hop chain and accepts type-only chains", () => {
  const rule = "stores-import-ui";
  assert.ok(
    ruleErrors(
      [
        ["src/app/stores/x/c.ts", 'import { a } from "../../services/a.js";'],
        ["src/app/services/a.ts", 'export { b } from "./b.js";'],
        ["src/app/services/b.ts", 'export * from "@/app/components/w/w.js";'],
        ["src/app/components/w/w.ts", "export const b = 1;"],
      ],
      rule,
    ).some((error) => error.startsWith(`${rule}: src/app/stores/x/c.ts: indirectly imports`)),
  );
  assert.deepEqual(
    errorsFor([
      ["src/app/stores/x/c.ts", 'export type * from "@/app/components/w/w.js";'],
      ["src/app/components/w/w.ts", "export type B = 1;"],
    ]),
    [],
  );
});

it("rejects a dynamic import that reaches a UI library through another module", () => {
  assert.equal(
    ruleErrors(
      [
        [
          "src/app/services/s.ts",
          'export const load = () => import("@/app/components/button.tsx");',
        ],
        ["src/app/components/button.tsx", 'export { div } from "gpui-kit";'],
      ],
      "non-ui-layer-renders",
    ).length,
    1,
  );
});

it("rejects generic directories at any depth and the src/mods directory itself", () => {
  assert.deepEqual(errorsFor([["src/app/components/panel/utils/x.ts", "export {};"]]), [
    "generic-architecture-directory: src/app/components/panel/utils/x.ts",
  ]);
  assert.deepEqual(errorsFor([["src/shared/x.ts", "export {};"]]), [
    "generic-architecture-directory: src/shared/x.ts",
  ]);
  assert.deepEqual(errorsFor([["src/mods", "export {};"]]), [
    "mods-directory-reintroduced: src/mods",
  ]);
  assert.deepEqual(errorsFor([["src/app/components/utilsx/x.ts", "export {};"]]), []);
});

it("keeps product state in stores and UI code in the UI tree", () => {
  assert.deepEqual(errorsFor([["src/app/stores/agent/state.ts", "export {}; "]]), []);
  assert.deepEqual(errorsFor([["src/app/pages/welcome/page.ts", "export {}; "]]), []);
  assert.deepEqual(
    errorsFor([
      ["src/app/models/agent.ts", 'import { view } from "@/app/pages/welcome/page.js";'],
      ["src/app/pages/welcome/page.ts", "export const view = 1;"],
    ]).filter((error) => error.startsWith("models-import-implementation:")).length,
    1,
  );
});

const rulesOf = (entries: [string, string][]): string[] =>
  [...new Set(errorsFor(entries).map((error) => error.split(":")[0]!))].sort();

it.each([
  {
    name: "ui may read stores",
    files: [
      ["src/app/components/footer/a.ts", 'import { s } from "@/app/stores/s";'] as [string, string],
      ["src/app/stores/s.ts", "export const s = 1;"] as [string, string],
    ],
    rules: [] as string[],
  },
  {
    name: "stores may not import ui",
    files: [
      ["src/app/stores/s.ts", 'import { a } from "@/app/components/footer/a";'] as [string, string],
      ["src/app/components/footer/a.ts", "export const a = 1;"] as [string, string],
    ],
    rules: ["stores-import-ui"],
  },
  {
    name: "apis may not import stores",
    files: [
      ["src/app/apis/native/herdr/async-state.ts", 'import { s } from "@/app/stores/s";'] as [
        string,
        string,
      ],
      ["src/app/stores/s.ts", "export const s = 1;"] as [string, string],
    ],
    rules: ["apis-import-application"],
  },
  {
    name: "layout may not import ui",
    files: [
      ["src/app/layouts/x.ts", 'import { a } from "@/app/components/footer/a";'] as [
        string,
        string,
      ],
      ["src/app/components/footer/a.ts", "export const a = 1;"] as [string, string],
    ],
    rules: ["app-imports-native-ui"],
  },
  {
    name: "settings may not import runtime",
    files: [
      ["src/settings/keys.ts", 'import { s } from "@/app/stores/s";'] as [string, string],
      ["src/app/stores/s.ts", "export const s = 1;"] as [string, string],
    ],
    rules: ["config-imports-runtime"],
  },
  {
    name: "old paths unchanged",
    files: [
      ["src/app/stores/s.ts", 'import { a } from "@/app/components/a";'] as [string, string],
      ["src/app/components/a.ts", "export const a = 1;"] as [string, string],
    ],
    rules: ["stores-import-ui"],
  },
])("reads src/app layers: $name", ({ files, rules }) => {
  assert.deepEqual(rulesOf(files), rules);
});

const herdr = (script: string, template = "<div />"): string =>
  `<script setup lang="ts">${script}</script>\n<template>${template}</template>`;

it.each([
  {
    name: "layout herdr script may not import stores",
    files: [
      ["src/app/layouts/main.herdr", herdr('import { s } from "@/app/stores/s";')] as [
        string,
        string,
      ],
      ["src/app/stores/s.ts", "export const s = 1;"] as [string, string],
    ],
    rules: ["app-imports-runtime-state"],
  },
  {
    name: "component herdr script may read stores",
    files: [
      ["src/app/components/footer/A.herdr", herdr('import { s } from "@/app/stores/s";')] as [
        string,
        string,
      ],
      ["src/app/stores/s.ts", "export const s = 1;"] as [string, string],
    ],
    rules: [] as string[],
  },
])("checks herdr script imports: $name", ({ files, rules }) => {
  assert.deepEqual(rulesOf(files), rules);
});
