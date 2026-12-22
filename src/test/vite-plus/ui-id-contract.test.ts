import assert from "node:assert/strict";
import { it } from "vite-plus/test";
import { checkContract } from "@/vite-plus/tasks/check/ui-id-contract";

const definitions = "src/settings/definitions/ui-ids/";

it("reports duplicate names, duplicate values, unresolved imports and non-conforming values", () => {
  const report = checkContract(
    new Map([
      [
        `${definitions}header-ids.ts`,
        'export const HEADER__TAB_BAR_LIST_ID = "header--tab-bar-list";\nexport const HEADER__BAD_ID = "bad value";',
      ],
      [
        `${definitions}other-ids.ts`,
        'export const HEADER__TAB_BAR_LIST_ID = "header--other";\nexport const OTHER__SAME_ID = "header--tab-bar-list";',
      ],
      [
        "src/app/x.ts",
        'import { HEADER__TAB_BAR_LIST_ID, MISSING_ID } from "@/settings/definitions/ui-ids/header-ids.js";\nconst y = foo.id("header--literal");',
      ],
      ["src/app/z.ts", 'import { A_ID } from "../@/settings/definitions/ui-ids/absent-ids.js";'],
    ]),
  );
  assert.ok(
    report.errors.some((e) => e.includes("duplicate definition of HEADER__TAB_BAR_LIST_ID")),
  );
  assert.ok(report.errors.some((e) => e.includes('duplicate UI ID value "header--tab-bar-list"')));
  assert.ok(report.errors.some((e) => e.includes("MISSING_ID is not defined")));
  assert.ok(report.errors.some((e) => e.includes("unresolved UI ID module")));
  assert.deepEqual(report.legacyValues, [
    `${definitions}header-ids.ts: HEADER__BAD_ID = "bad value"`,
  ]);
  assert.deepEqual(report.hardcodedSites, ['src/app/x.ts: .id("header--literal")']);
});

it("accepts resolved, unique and conforming definitions with no hardcoded sites", () => {
  const report = checkContract(
    new Map([
      [
        `${definitions}header-ids.ts`,
        'export const HEADER__TAB_BAR_LIST_ID = "header--tab-bar-list";',
      ],
      [
        "src/app/x.ts",
        'import { HEADER__TAB_BAR_LIST_ID } from "@/settings/definitions/ui-ids/header-ids.js";\nconst y = foo.id(HEADER__TAB_BAR_LIST_ID);',
      ],
    ]),
  );
  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.legacyValues, []);
  assert.deepEqual(report.hardcodedSites, []);
  assert.equal(report.definitionCount, 1);
});

it("resolves extensionless UI ID imports from the src alias", () => {
  const report = checkContract(
    new Map([
      [
        `${definitions}header-ids.ts`,
        'export const HEADER__TAB_BAR_LIST_ID = "header--tab-bar-list";',
      ],
      [
        "src/app/x.ts",
        'import { HEADER__TAB_BAR_LIST_ID } from "@/settings/definitions/ui-ids/header-ids";\nconst y = foo.id(HEADER__TAB_BAR_LIST_ID);',
      ],
    ]),
  );
  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.legacyValues, []);
  assert.deepEqual(report.hardcodedSites, []);
});

it("accepts complete prefix constants that end with a separator", () => {
  const report = checkContract(
    new Map([
      [
        `${definitions}header-ids.ts`,
        'export const HEADER__MODEL_HOVER_CARD_TRIGGER_ID_PREFIX = "header--model-hover-card-trigger-";',
      ],
    ]),
  );
  assert.deepEqual(report.legacyValues, []);
  assert.deepEqual(report.errors, []);
});

it("checks feature owners for canonical UI IDs", () => {
  const report = checkContract(
    new Map([
      [`${definitions}search-ids.ts`, 'export const SEARCH__INPUT_ID = "search--input";'],
      [
        "src/app/components/right-sidebar/file-explorer/search-view.tsx",
        [
          'import { SEARCH__INPUT_ID } from "@/settings/definitions/ui-ids/search-ids";',
          'div().id("search--input");',
          "Input.new(state).accessibility_label(SEARCH__INPUT_ID);",
        ].join("\n"),
      ],
    ]),
  );

  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.hardcodedSites, [
    'src/app/components/right-sidebar/file-explorer/search-view.tsx: .id("search--input")',
  ]);
});

it("accepts a TypeScript alias to a defined UI ID export", () => {
  const report = checkContract(
    new Map([
      [
        `${definitions}header-ids.ts`,
        'export const HEADER__TAB_BAR_LIST_ID = "header--tab-bar-list";',
      ],
      [
        "src/app/x.ts",
        'import { HEADER__TAB_BAR_LIST_ID as LOCAL_ID } from "@/settings/definitions/ui-ids/header-ids.js";\nconst y = foo.id(LOCAL_ID);',
      ],
    ]),
  );
  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.legacyValues, []);
  assert.deepEqual(report.hardcodedSites, []);
});

it("rejects a TypeScript alias whose imported export is missing", () => {
  const report = checkContract(
    new Map([
      [
        `${definitions}header-ids.ts`,
        'export const HEADER__TAB_BAR_LIST_ID = "header--tab-bar-list";',
      ],
      [
        "src/app/x.ts",
        'import { MISSING_ID as LOCAL_ID } from "@/settings/definitions/ui-ids/header-ids.js";',
      ],
    ]),
  );
  assert.ok(report.errors.some((e) => e.includes("MISSING_ID is not defined in")));
});

it("rejects malformed exported definitions instead of silently omitting them", () => {
  const report = checkContract(
    new Map([
      [
        `${definitions}header-ids.ts`,
        'export const bad_name = "header--bad-name";\nexport const HEADER__DYNAMIC_ID = makeId();',
      ],
      [
        "src/app/x.ts",
        'import { HEADER__DYNAMIC_ID } from "@/settings/definitions/ui-ids/header-ids.js";',
      ],
    ]),
  );
  assert.ok(report.errors.some((error) => error.includes("constant name bad_name")));
  assert.ok(
    report.errors.some((error) =>
      error.includes("HEADER__DYNAMIC_ID must be a complete string literal"),
    ),
  );
  assert.ok(!report.errors.some((error) => error.includes("HEADER__DYNAMIC_ID is not defined")));
  assert.equal(report.definitionCount, 2);
});

it("rejects item as the unqualified semantic name and accepts qualified menu rows", () => {
  const report = checkContract(
    new Map([
      [
        `${definitions}menu-ids.ts`,
        [
          'export const MENU__ITEM_ID_PREFIX = "menu--item-";',
          'export const MENU__ITEM_ID = "menu--item";',
          'export const MENU__ROW_ID_PREFIX = "menu--menu-row-";',
        ].join("\\n"),
      ],
    ]),
  );
  assert.equal(report.errors.length, 2);
  assert.ok(report.errors.every((error) => error.includes("generic item semantic name")));
  assert.deepEqual(report.legacyValues, []);
});

it("rejects one-word generic semantic names as static ids and prefixes", () => {
  const report = checkContract(
    new Map([
      [
        `${definitions}menu-ids.ts`,
        [
          'export const MENU__ENTRY_ID_PREFIX = "menu--entry-";',
          'export const MENU__VALUE_ID = "menu--value";',
          'export const MENU__NODE_ID_PREFIX = "menu--node-";',
          'export const MENU__ENTRY_ACTION_ID_PREFIX = "menu--entry-action-";',
        ].join("\n"),
      ],
    ]),
  );
  assert.equal(report.errors.length, 3);
  assert.ok(report.errors.every((error) => error.includes("generic semantic name")));
});

it("a template that starts with a constant prefix is not a hardcoded id", () => {
  const report = checkContract(
    new Map([
      [
        "src/app/x/main.ts",
        "const a = foo.id(`${HEADER__CLOSE_TAB_ID_PREFIX}${tab.id}`);\nconst b = foo.id(`tab-${tab.id}`);\nconst c = foo.id(`${MOD}-close`);",
      ],
    ]),
  );
  assert.deepEqual(report.hardcodedSites, [
    "src/app/x/main.ts: .id(`tab-${tab.id}`)",
    "src/app/x/main.ts: .id(`${MOD}-close`)",
  ]);
});

it("builder ids passed as the first argument of a popover, hover card or icon button are checked too", () => {
  const report = checkContract(
    new Map([
      [
        "src/app/x/main.ts",
        "const p = Popover.new(`am-perm-pop-${spec.id}`);\nconst q = Button(`tab-scroll-${direction}`, label);\nconst r = Popover.new(`${PREFIX}${spec.id}`);",
      ],
    ]),
  );
  assert.deepEqual(report.hardcodedSites, [
    "src/app/x/main.ts: Popover.new(`am-perm-pop-${spec.id}`)",
    "src/app/x/main.ts: Button(`tab-scroll-${direction}`",
  ]);
});

it("checks first-argument ids for the repository's native builders and UI helpers", () => {
  const valid = checkContract(
    new Map([
      [
        `${definitions}controls.ts`,
        [
          'export const CONTROL__BUTTON_ID = "control--button";',
          'export const CONTROL__LINK_ID = "control--link";',
          'export const CONTROL__ICON_ID = "control--icon";',
          'export const CONTROL__DIALOG_ID = "control--dialog";',
          'export const CONTROL__OWNER_ID = "control--owner";',
          'export const CONTROL__FIELD_ID = "control--field";',
          'export const CONTROL__ROW_ID_PREFIX = "control--row-";',
        ].join("\n"),
      ],
      [
        "src/app/x/main.ts",
        [
          'import { CONTROL__BUTTON_ID, CONTROL__LINK_ID, CONTROL__ICON_ID, CONTROL__DIALOG_ID, CONTROL__OWNER_ID, CONTROL__FIELD_ID, CONTROL__ROW_ID_PREFIX } from "@/settings/definitions/ui-ids/controls";',
          "Button.new(CONTROL__BUTTON_ID);",
          "Link.new(CONTROL__LINK_ID);",
          'Button(CONTROL__ICON_ID, "Delete", "×");',
          'Button(CONTROL__DIALOG_ID, "Cancel", options);',
          'owner.button(CONTROL__OWNER_ID, "Retry");',
          'gatewayField(CONTROL__FIELD_ID, "Host", state);',
          "Link.new(`${CONTROL__ROW_ID_PREFIX}${row.id}`);",
        ].join("\n"),
      ],
    ]),
  );
  assert.deepEqual(valid.errors, []);
  assert.deepEqual(valid.hardcodedSites, []);

  const invalid = checkContract(
    new Map([
      [
        "src/app/x/main.ts",
        [
          'Button.new("header--refresh");',
          'Link.new("settings--repository");',
          'Button("header--close", "Close", "×");',
          'Button("dialog--cancel", "Cancel", options);',
          'owner.button("settings--retry", "Retry");',
          'gatewayField("provider--api-key", "API key", state);',
          'Input.new("Search");',
        ].join("\n"),
      ],
    ]),
  );
  assert.deepEqual(invalid.hardcodedSites, [
    'src/app/x/main.ts: Button.new("header--refresh")',
    'src/app/x/main.ts: Link.new("settings--repository")',
    'src/app/x/main.ts: Button("header--close")',
    'src/app/x/main.ts: Button("dialog--cancel")',
    'src/app/x/main.ts: owner.button("settings--retry")',
    'src/app/x/main.ts: gatewayField("provider--api-key")',
  ]);
});

it("rejects generic scope helpers, index-based runtime ids and non-canonical dynamic prefixes", () => {
  const report = checkContract(
    new Map([
      [
        "src/app/x/main.ts",
        [
          "const a = scopedId(ROW__ID);",
          "const b = foo.id(`${ROW__ITEM_ID_PREFIX}${rowIndex}`);",
          "const c = foo.id(`${rowKey}${model.id}`);",
          "const d = foo.id(`${ROW__ID_PREFIX}${rowIndex + 1}`);",
          "const e = foo.id(`${ROW__ID_PREFIX}${rows.findIndex((row) => row.id === id)}`);",
          "const f = foo.id(`${ROW__ID_PREFIX}${rows.indexOf(row)}`);",
        ].join("\n"),
      ],
    ]),
  );
  assert.ok(report.errors.some((e) => e.includes("generic scope helper scopedId")));
  assert.ok(report.errors.some((e) => e.includes("index-based runtime UI identity")));
  assert.ok(
    report.errors.some((e) => e.includes("does not start with a canonical *_PREFIX: rowKey")),
  );
});

it("accepts a stable domain identity that contains a number", () => {
  const report = checkContract(
    new Map([["src/app/x/main.ts", "const id = foo.id(`${TASK__ID_PREFIX}${taskId}`);"]]),
  );
  assert.deepEqual(report.errors, []);
});

it("accepts stable identities behind a canonical prefix, a surface-selected prefix or an injected prefix", () => {
  const report = checkContract(
    new Map([
      [
        "src/app/x/main.ts",
        [
          "const a = foo.id(`${AGENT_ROW__ID_PREFIX}${agent.id}`);",
          "const b = foo.id(`${AGENT_ROW__ID_PREFIX}${stableKey(row)}`);",
          "const c = foo.id(`${settingsContext ? AGENT_SETTINGS__SAVE_ID_PREFIX : AGENT_LAUNCH__SAVE_ID_PREFIX}${id}`);",
          "const e = Item({\n  visibilityIdPrefix: settings ? AGENT_SETTINGS__VISIBILITY_ID_PREFIX : AGENT_LAUNCH__VISIBILITY_ID_PREFIX,\n});",
          "const d = foo.id(`${visibilityIdPrefix}${model.id}`);",
        ].join("\n"),
      ],
    ]),
  );
  assert.deepEqual(report.errors, []);
});

it("accepts injected prefixes bound to canonical values and rejects other bindings and unbound uses", () => {
  const valid = checkContract(
    new Map([
      [
        "src/app/x/main.ts",
        "const v = ModelSelectionItem({\n  itemIdPrefix: settings ? A_SETTINGS__ITEM_ID_PREFIX : A_LAUNCH__ITEM_ID_PREFIX,\n});\nconst id = renderMenuItem(`${itemIdPrefix}${model.id}`);",
      ],
    ]),
  );
  assert.deepEqual(valid.errors, []);
  const invalid = checkContract(
    new Map([
      [
        "src/app/x/main.ts",
        "const v = ModelSelectionItem({\n  itemIdPrefix: rowKey,\n});\nconst id = foo.id(`${visibilityIdPrefix}${model.id}`);",
      ],
    ]),
  );
  assert.ok(
    invalid.errors.some((e) =>
      e.includes("must be bound to canonical *_PREFIX values, found: rowKey"),
    ),
  );
  assert.ok(
    invalid.errors.some((e) =>
      e.includes("injected prefix visibilityIdPrefix is used but never bound"),
    ),
  );
});

it("selection list and toggle switch builders are checked for hardcoded first-argument ids", () => {
  const report = checkContract(
    new Map([
      [
        "src/app/x/main.ts",
        'const a = selectionScrollArea("provider-list", rows);\nconst b = renderMenuItem(`provider-${id}`, t);\nconst c = this.scrollArea("models", rows);\nconst d = renderMenuItem(`${PREFIX}${id}`, t);',
      ],
    ]),
  );
  assert.deepEqual(report.hardcodedSites, [
    'src/app/x/main.ts: selectionScrollArea("provider-list")',
    "src/app/x/main.ts: renderMenuItem(`provider-${id}`",
    'src/app/x/main.ts: this.scrollArea("models")',
  ]);
});

it("rejects one colliding static ID as its only fault and accepts distinct values", () => {
  const collision = checkContract(
    new Map([
      [
        `${definitions}header-ids.ts`,
        'export const HEADER__TAB_BAR_LIST_ID = "header--tab-bar-list";\nexport const HEADER__TAB_LIST_ID = "header--tab-bar-list";',
      ],
    ]),
  );
  assert.equal(collision.errors.length, 1);
  assert.ok(collision.errors[0].includes('duplicate UI ID value "header--tab-bar-list"'));
  assert.deepEqual(collision.legacyValues, []);
  assert.deepEqual(collision.hardcodedSites, []);

  const distinct = checkContract(
    new Map([
      [
        `${definitions}header-ids.ts`,
        'export const HEADER__TAB_BAR_LIST_ID = "header--tab-bar-list";\nexport const HEADER__TAB_LIST_ID = "header--tab-list";',
      ],
    ]),
  );
  assert.deepEqual(distinct.errors, []);
});

it("rejects one index-based dynamic ID as its only fault and accepts a stable domain identity", () => {
  const indexed = checkContract(
    new Map([["src/app/x/main.ts", "const row = foo.id(`${ROW__ID_PREFIX}${rowIndex}`);"]]),
  );
  assert.equal(indexed.errors.length, 1);
  assert.ok(indexed.errors[0].includes("index-based runtime UI identity"));

  const stable = checkContract(
    new Map([["src/app/x/main.ts", "const row = foo.id(`${ROW__ID_PREFIX}${row.id}`);"]]),
  );
  assert.deepEqual(stable.errors, []);
});

it("applies the same rules to herdr script and template ids", () => {
  const valid = checkContract(
    new Map([
      [`${definitions}footer-ids.ts`, 'export const FOOTER__X_ID = "footer--x";'],
      [
        "src/app/components/footer/A.herdr",
        [
          'import { FOOTER__X_ID } from "@/settings/definitions/ui-ids/footer-ids";',
          '<script setup lang="ts">const props = defineProps<{ label: string }>();</script>',
          '<template><GpuiBaseButton :id="FOOTER__X_ID" @click="f" tooltip="X" /></template>',
        ].join("\n"),
      ],
    ]),
  );
  assert.deepEqual(valid.errors, []);
  assert.deepEqual(valid.hardcodedSites, []);

  const missing = checkContract(
    new Map([
      ["src/app/components/footer/A.herdr", '<template><GpuiBaseButton @click="f" /></template>'],
    ]),
  );
  assert.deepEqual(missing.errors, []);
  assert.deepEqual(missing.hardcodedSites, []);

  const hardcoded = checkContract(
    new Map([
      [
        "src/app/components/footer/A.herdr",
        '<script setup lang="ts">const x = foo.id("footer--literal");</script><template><div /></template>',
      ],
    ]),
  );
  assert.deepEqual(hardcoded.hardcodedSites, [
    'src/app/components/footer/A.herdr: .id("footer--literal")',
  ]);
});
