import { APP_PREFIX } from "../../config/definitions/app.js";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "vite-plus/test";
import { checkArchitecture } from "../../../src/vite-plus/tasks/check/architecture-contract.ts";

const errorsFor = (entries: [string, string][]): string[] =>
  checkArchitecture(new Map(entries)).errors;

const ruleErrors = (entries: [string, string][], rule: string): string[] =>
  errorsFor(entries).filter((error) => error.startsWith(`${rule}:`));

it("rejects config that value-imports implementation and accepts type-only references", () => {
  const rule = "config-imports-implementation";
  assert.equal(
    ruleErrors(
      [
        ["src/config/a.ts", 'import { x } from "../services/s.js";'],
        ["src/services/s.ts", "export const x = 1;"],
      ],
      rule,
    ).length,
    1,
  );
  assert.deepEqual(
    ruleErrors(
      [
        ["src/config/a.ts", 'import type { X } from "../services/s.js";'],
        ["src/services/s.ts", "export type X = 1;"],
      ],
      rule,
    ),
    [],
  );
});

it("rejects runtime layers that value-import tooling and accepts tooling importing runtime", () => {
  const rule = "runtime-imports-tooling";
  assert.equal(
    ruleErrors(
      [
        ["src/services/s.ts", 'import { t } from "../vite-plus/tasks/t.js";'],
        ["src/vite-plus/tasks/t.ts", "export const t = 1;"],
      ],
      rule,
    ).length,
    1,
  );
  assert.deepEqual(
    errorsFor([
      ["src/vite-plus/tasks/t.ts", 'import { s } from "../../services/s.js";'],
      ["src/services/s.ts", "export const s = 1;"],
    ]),
    [],
  );
});

it("rejects runtime value imports from tests and type declarations", () => {
  for (const layer of ["test", "types"]) {
    const errors = ruleErrors(
      [
        ["src/services/s.ts", `import { t } from "../${layer}/t.js";`],
        [`src/${layer}/t.ts`, "export const t = 1;"],
      ],
      "runtime-imports-tooling",
    );
    assert.equal(errors.length, 1, layer);
  }
});

it("rejects primitives that import product components and accepts primitives importing config", () => {
  const rule = "primitives-import-product";
  assert.equal(
    ruleErrors(
      [
        ["src/declarative-ui/native/p.ts", 'import { c } from "../definitions/c.js";'],
        ["src/declarative-ui/definitions/c.ts", "export const c = 1;"],
      ],
      rule,
    ).length,
    1,
  );
  assert.deepEqual(
    errorsFor([
      ["src/declarative-ui/native/p.ts", 'import { k } from "../../config/k.js";'],
      ["src/config/k.ts", "export const k = 1;"],
    ]),
    [],
  );
});

it("rejects primitives that import business services and accepts type-only references", () => {
  const rule = "primitives-import-product";
  assert.equal(
    ruleErrors(
      [
        ["src/declarative-ui/native/p.ts", 'import { s } from "../../services/s.js";'],
        ["src/services/s.ts", "export const s = 1;"],
      ],
      rule,
    ).length,
    1,
  );
  assert.deepEqual(
    errorsFor([
      ["src/declarative-ui/native/p.ts", 'import type { S } from "../../services/s.js";'],
      ["src/services/s.ts", "export type S = number;"],
    ]),
    [],
  );
});

it("rejects composables that value-import components and accepts their type-only use", () => {
  const rule = "composables-import-components";
  assert.equal(
    ruleErrors(
      [
        ["src/composables/x/c.ts", 'import { v } from "../../declarative-ui/definitions/v.js";'],
        ["src/declarative-ui/definitions/v.ts", "export const v = 1;"],
      ],
      rule,
    ).length,
    1,
  );
  assert.deepEqual(
    errorsFor([
      ["src/composables/x/c.ts", 'import type { V } from "../../declarative-ui/definitions/v.js";'],
      ["src/declarative-ui/definitions/v.ts", "export type V = 1;"],
    ]),
    [],
  );
});

it("rejects services that value-import components and accepts service-to-service imports", () => {
  const rule = "services-import-components";
  assert.equal(
    ruleErrors(
      [
        ["src/services/s/a.ts", 'import { d } from "../../declarative-ui/definitions/d/d.js";'],
        ["src/declarative-ui/definitions/d/d.ts", "export const d = 1;"],
      ],
      rule,
    ).length,
    1,
  );
  assert.deepEqual(
    errorsFor([
      ["src/services/s/a.ts", 'import { b } from "../t/b.js";'],
      ["src/services/t/b.ts", "export const b = 1;"],
    ]),
    [],
  );
});

it("rejects a dynamic import that reaches a forbidden layer", () => {
  assert.equal(
    ruleErrors(
      [
        [
          "src/services/s.ts",
          'export const load = () => import("../declarative-ui/definitions/c.js");',
        ],
        ["src/declarative-ui/definitions/c.ts", "export const c = 1;"],
      ],
      "services-import-components",
    ).length,
    1,
  );
});

it("rejects services and composables that value-import a UI library, including re-exports", () => {
  const rule = "non-ui-layer-renders";
  assert.equal(
    ruleErrors([["src/services/r.ts", 'import { h_flex } from "gpui-base";']], rule).length,
    1,
  );
  assert.equal(
    ruleErrors([["src/composables/f.ts", 'export { div } from "gpui-kit";']], rule).length,
    1,
  );
  assert.deepEqual(
    errorsFor([
      [
        "src/services/r.ts",
        'import type { Context } from "gpui-kit";\nimport { exec } from "herdr";',
      ],
    ]),
    [],
  );
});

it("rejects services and composables that reach UI libraries through re-export chains", () => {
  for (const layer of ["services", "composables"])
    assert.equal(
      ruleErrors(
        [
          [`src/${layer}/render.ts`, 'import { row } from "../declarative-ui/native/exports.js";'],
          ["src/declarative-ui/native/exports.ts", 'export * from "./elements.js";'],
          ["src/declarative-ui/native/elements.ts", 'export { h_flex as row } from "gpui-base";'],
        ],
        "non-ui-layer-renders",
      ).length,
      1,
    );
});

it("rejects services that launder component imports through named and star re-exports", () => {
  for (const reExport of [
    'export * from "../declarative-ui/definitions/widget/widget.js";',
    'export { Widget } from "../declarative-ui/definitions/widget/widget.js";',
  ])
    assert.equal(
      ruleErrors(
        [
          ["src/services/exports.ts", reExport],
          ["src/declarative-ui/definitions/widget/widget.ts", "export const Widget = {};"],
        ],
        "services-import-components",
      ).length,
      1,
    );
  assert.ok(
    ruleErrors(
      [
        ["src/services/api.ts", 'export { Widget } from "./exports.js";'],
        [
          "src/services/exports.ts",
          'export * from "../declarative-ui/definitions/widget/widget.js";',
        ],
        ["src/declarative-ui/definitions/widget/widget.ts", "export const Widget = {};"],
      ],
      "services-import-components",
    ).some((error) =>
      error.startsWith("services-import-components: src/services/api.ts: indirectly imports"),
    ),
  );
});

it("rejects an import cycle among runtime modules and accepts a one-way chain", () => {
  const cycle = errorsFor([
    ["src/services/a.ts", 'import { b } from "./b.js";\nexport const a = b;'],
    ["src/services/b.ts", 'import { a } from "./a.js";\nexport const b = a;'],
  ]);
  assert.deepEqual(
    cycle.filter((error) => error.startsWith("circular-dependency:")),
    ["circular-dependency: src/services/a.ts <-> src/services/b.ts"],
  );
  assert.deepEqual(
    errorsFor([
      ["src/services/a.ts", 'import { b } from "./b.js";\nexport const a = b;'],
      ["src/services/b.ts", "export const b = 1;"],
    ]),
    [],
  );
});

it("rejects Python source under src", () => {
  assert.deepEqual(errorsFor([["src/services/x.py", "print(1)"]]), [
    "python-source-forbidden: src/services/x.py",
  ]);
  assert.deepEqual(errorsFor([[".github/scripts/x.py", "print(1)"]]), []);
});

it("rejects a Python command literal in runtime sources", () => {
  assert.deepEqual(
    errorsFor([["src/services/runner.ts", 'exec("python3", ["-c", "print(1)"]);']]),
    ["python-runtime-dependency: src/services/runner.ts:1"],
  );
});

it("rejects a Python shell invocation in runtime shell assets and strings", () => {
  assert.deepEqual(errorsFor([["src/services/install.sh", "python3 -c 'print(1)'"]]), [
    "python-runtime-dependency: src/services/install.sh:1",
  ]);
  assert.deepEqual(
    errorsFor([["src/services/launch.ts", "const snippet = `python3 -I script.py`;"]]),
    ["python-runtime-dependency: src/services/launch.ts:1"],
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
    errorsFor([["src/services/messages.ts", 'const message = "python-source-forbidden";']]),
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
    assert.deepEqual(errorsFor([[`src/services/${generic}/x.ts`, "export {};"]]), [
      `generic-architecture-directory: src/services/${generic}/x.ts`,
    ]);
  assert.deepEqual(errorsFor([["src/services/tabs/x.ts", "export {};"]]), []);
});

it("fails closed on source that cannot be parsed", () => {
  const errors = errorsFor([["src/services/broken.ts", "export const = ;"]]);
  assert.equal(errors.length, 1);
  assert.ok(errors[0].startsWith("unparseable: src/services/broken.ts:"));
});

it("rejects a relative import in src that resolves to no file and accepts one that resolves", () => {
  assert.deepEqual(
    errorsFor([["src/services/a.ts", 'import { x } from "./missing.js";\nexport const a = x;']]),
    ["unresolved-import: src/services/a.ts: ./missing.js"],
  );
  assert.deepEqual(
    errorsFor([
      ["src/services/a.ts", 'import { x } from "./b.js";\nexport const a = x;'],
      ["src/services/b.ts", "export const x = 1;"],
    ]),
    [],
  );
});

it("rejects composables that reach components through a multi-hop chain and accepts type-only chains", () => {
  const rule = "composables-import-components";
  assert.ok(
    ruleErrors(
      [
        ["src/composables/x/c.ts", 'import { a } from "../../services/a.js";'],
        ["src/services/a.ts", 'export { b } from "./b.js";'],
        ["src/services/b.ts", 'export * from "../declarative-ui/definitions/w/w.js";'],
        ["src/declarative-ui/definitions/w/w.ts", "export const b = 1;"],
      ],
      rule,
    ).some((error) => error.startsWith(`${rule}: src/composables/x/c.ts: indirectly imports`)),
  );
  assert.deepEqual(
    errorsFor([
      ["src/composables/x/c.ts", 'export type * from "../../declarative-ui/definitions/w/w.js";'],
      ["src/declarative-ui/definitions/w/w.ts", "export type B = 1;"],
    ]),
    [],
  );
});

it("rejects a dynamic import that reaches a UI library through another module", () => {
  assert.equal(
    ruleErrors(
      [
        ["src/services/s.ts", 'export const load = () => import("../declarative-ui/native/p.js");'],
        ["src/declarative-ui/native/p.ts", 'export { div } from "gpui-kit";'],
      ],
      "non-ui-layer-renders",
    ).length,
    1,
  );
});

it("rejects generic directories at any depth and the src/mods directory itself", () => {
  assert.deepEqual(errorsFor([["src/declarative-ui/definitions/panel/utils/x.ts", "export {};"]]), [
    "generic-architecture-directory: src/declarative-ui/definitions/panel/utils/x.ts",
  ]);
  assert.deepEqual(errorsFor([["src/shared/x.ts", "export {};"]]), [
    "generic-architecture-directory: src/shared/x.ts",
  ]);
  assert.deepEqual(errorsFor([["src/mods", "export {};"]]), [
    "mods-directory-reintroduced: src/mods",
  ]);
  assert.deepEqual(errorsFor([["src/declarative-ui/definitions/utilsx/x.ts", "export {};"]]), []);
});

it("treats feature ownership as a source layer with one-way dependencies", () => {
  assert.deepEqual(errorsFor([["src/features/search/search.ts", "export {}; "]]), []);
  for (const path of [
    "src/services/features/search.ts",
    "src/features/search/features/worker.ts",
    "src/declarative-ui/definitions/search/features/view.ts",
  ])
    assert.deepEqual(errorsFor([[path, "export {}; "]]), [
      `generic-architecture-directory: ${path}`,
    ]);

  assert.deepEqual(
    errorsFor([
      [
        "src/declarative-ui/definitions/file-explorer.ts",
        'import { Search } from "../../features/file-explorer/search.js";',
      ],
      [
        "src/features/file-explorer/search.ts",
        'import { parse } from "../../services/search-parser.js"; import { div } from "gpui-kit"; export const Search = parse(div);',
      ],
      ["src/services/search-parser.ts", "export const parse = (value: unknown) => value;"],
    ]),
    [],
  );

  assert.ok(
    ruleErrors(
      [
        ["src/services/search.ts", 'import { Search } from "../features/search/search.js";'],
        ["src/features/search/search.ts", "export const Search = 1;"],
      ],
      "services-import-features",
    ).length,
  );
  assert.ok(
    ruleErrors(
      [
        [
          "src/features/search/view.ts",
          'import { view } from "../../declarative-ui/definitions/view.js";',
        ],
        ["src/declarative-ui/definitions/view.ts", "export const view = 1;"],
      ],
      "features-import-components",
    ).length,
  );
  assert.ok(
    ruleErrors(
      [
        ["src/features/search/view.ts", 'import { state } from "../workspace/state.js";'],
        ["src/features/workspace/state.ts", "export const state = 1;"],
      ],
      "features-import-features",
    ).length,
  );
});
