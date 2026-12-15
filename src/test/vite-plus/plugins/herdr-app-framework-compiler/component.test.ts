import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "vite-plus/test";
import { methodArity } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/generate-types";
import { HerdrCompileError } from "@/vite-plus/plugins/herdr-app-framework-compiler/errors";
import {
  compileComponent,
  type ComponentKind,
  type CompiledComponent,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/generate/component";
import { parseHerdr } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/sfc";
import type { BuildProfile } from "@/vite-plus/config/build-profile";

function compile(
  script: string,
  template: string,
  kind: ComponentKind,
  profile: BuildProfile = "production",
): CompiledComponent {
  const source = `<script setup lang="ts">\n${script}\n</script>\n<template>${template}</template>`;
  const sfc = parseHerdr(source, "Label.herdr");
  return compileComponent(sfc, { kind, profile, arity: methodArity("") });
}

function normalize(code: string): string {
  return code.replace(/\s+/g, " ").trim();
}

function messageOf(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    if (error instanceof HerdrCompileError) {
      return error.message;
    }
    throw error;
  }
  throw new Error("expected a HerdrCompileError");
}

test.each([
  {
    name: "function component",
    kind: "function",
    script: "const props = defineProps<{ label: string }>();",
    template: "<div>{{ props.label }}</div>",
    fragments: ["export default function Label(props)", "appendChild(div(), props.label)"],
    absent: "",
  },
  {
    name: "view component",
    kind: "view",
    script: "let open = false; onInit((cx) => {}); onClose((cx) => {});",
    template: "<div />",
    fragments: [
      "const Label = function () {",
      "export default Label;",
      "init(props, cx)",
      "render(cx)",
      "close(cx)",
      "__closeCallbacks",
    ],
    absent: "",
  },
  {
    name: "props macro erased",
    kind: "function",
    script: "const props = defineProps<{ a: number }>();",
    template: "<div />",
    fragments: [],
    absent: "defineProps",
  },
  {
    name: "emits macro erased",
    kind: "function",
    script: "const emit = defineEmits<{ x: [] }>();",
    template: "<div />",
    fragments: [],
    absent: "defineEmits",
  },
])("$name", ({ kind, script, template, fragments, absent }) => {
  const code = normalize(compile(script, template, kind as ComponentKind).code);
  for (const fragment of fragments) {
    expect(code).toContain(fragment);
  }
  if (absent) {
    expect(code).not.toContain(absent);
  }
});

test.each([
  {
    name: "named exports are hoisted to module level in a view",
    kind: "view",
    script: 'export const COPY = { label: "x" };\nconst local = COPY.label;\n',
    template: "<div>{{ local }}</div>",
    fragments: ["export const COPY", "const local = COPY.label"],
    absent: "export default Label; { export",
  },
  {
    name: "named exports are hoisted to module level in a function",
    kind: "function",
    script: 'export const COPY = { label: "x" };\nconst local = COPY.label;\n',
    template: "<div>{{ local }}</div>",
    fragments: ["export const COPY"],
    absent: "export default function Label(props) { export",
  },
  {
    name: "shorthand state properties expand to explicit fields",
    kind: "view",
    script: "let arrow = 1; const opts = { arrow };",
    template: "<div>{{ opts.arrow }}</div>",
    fragments: [
      "const opts = { arrow: arrow };",
      "defineViewState(__view, { arrow: [() => arrow, (value) => { arrow = value; }] });",
    ],
    absent: "get arrow()",
  },
  {
    name: "script jsx inside a view method",
    kind: "view",
    script: "let label = 'x'; function badge() { return <div>{label}</div>; }",
    template: "<div>{{ badge() }}</div>",
    fragments: ["badge() { return appendChild(div(), label); }", "__view.badge()"],
    absent: "",
  },
  {
    name: "script functions become view methods",
    kind: "view",
    script: "let count = 0; function inc() { count += 1; }\ninc();",
    template: "<div>{{ count }}</div>",
    fragments: ["inc() { count += 1; }", "__view.inc();", "count"],
    absent: "function inc",
  },
  {
    name: "state initializes as closure variables without a constructor",
    kind: "view",
    script: "let count = 0;",
    template: "<div>{{ count }}</div>",
    fragments: ["let count;"],
    absent: "constructor()",
  },
  {
    name: "view method calls to sibling script functions rewrite to __view",
    kind: "view",
    script:
      "let count = 0; function inc() { count += 1; } function incTwice() { inc(); inc(); }\nincTwice();",
    template: "<div>{{ count }}</div>",
    fragments: ["incTwice() { __view.inc(); __view.inc(); }", "__view.incTwice();"],
    absent: "{ inc();",
  },
  {
    name: "bare calls to imported names are not rewritten to methods",
    kind: "view",
    script:
      'import { foo } from "@/x"; let count = 0; function foo() { count += 1; } function bar() { return foo(); }\nbar();',
    template: "<div>{{ count }}</div>",
    fragments: ["bar() { return foo(); }", "__view.bar();", "foo() { count += 1; }"],
    absent: "return __view.foo()",
  },
  {
    name: "view method with destructured parameters keeps its body intact",
    kind: "view",
    script:
      "let count = 0; function add({ delta = 1 }: { delta?: number } = {}) { count += delta; return count; }\nadd({ delta: 2 });",
    template: "<div>{{ count }}</div>",
    fragments: ["add({ delta = 1 }", "count += delta; return count;", "__view.add({ delta: 2 });"],
    absent: "}: { delta?: number } = {}) { delta",
  },
  {
    name: "view state references stay bare closure variables",
    kind: "view",
    script: "let open = false; function toggle() { open = !open; }",
    template: "<div>{{ open ? 'y' : 'n' }}</div>",
    fragments: ["open = false;", "open = !open"],
    absent: "",
  },
  {
    name: "local declaration shadows state for later uses in the same block",
    kind: "view",
    script:
      "let error = 'state'; function read() { const error = 'local'; return error; } function readState() { return error; }",
    template: "<div>{{ error }}</div>",
    fragments: ["read() { const error = 'local'; return error; }", "return error;"],
    absent: "return __view.error; } readState",
  },
  {
    name: "for loop variable shadows state",
    kind: "view",
    script:
      "let item = 0; function total() { let sum = 0; for (const item of [1, 2]) { sum += item; } return sum + item; }",
    template: "<div>{{ item }}</div>",
    fragments: ["sum += item;", "return sum + item;"],
    absent: "sum += __view.item;",
  },
  {
    name: "this state use before a same-named local declaration stays on the view (TDZ guard)",
    kind: "view",
    script:
      "let saved = new Map(); function switchTo() { this.saved.set('k', 1); const saved = this.saved.get('k'); return saved; }",
    template: "<div>{{ saved }}</div>",
    fragments: [
      "switchTo() { __view.saved.set('k', 1); const saved = __view.saved.get('k'); return saved; }",
    ],
    absent: "switchTo() { saved.set('k', 1);",
  },
  {
    name: "type alias declarations keep their parameter names",
    kind: "view",
    script:
      "let at = 0; type Action = (args: string, at: number) => void; const run: Action = (_args, at) => { at = at; };",
    template: "<div>{{ at }}</div>",
    fragments: ["type Action = (args: string, at: number) => void;", "appendChild(div(), at)"],
    absent: "args: string, __view.at",
  },
  {
    name: "type property names are not rewritten as state",
    kind: "view",
    script:
      "let overlay = false; const read = (input: { overlay?: string; overlay(): void } | null) => overlay ? input?.overlay : undefined;",
    template: "<div>{{ read(null) }}</div>",
    fragments: ["overlay?: string", "overlay ? input?.overlay"],
    absent: "__view.overlay?:",
  },
])("$name", ({ kind, script, template, fragments, absent }) => {
  const code = normalize(compile(script, template, kind as ComponentKind).code);
  for (const fragment of fragments) {
    expect(code).toContain(fragment);
  }
  if (absent) {
    expect(code).not.toContain(absent);
  }
});

test.each([
  {
    profile: "production",
    fragments: [
      "defineViewState(__view, { count: [() => count, (value) => { count = value; }] });",
    ],
    absent: "get count()",
  },
  {
    profile: "debug",
    fragments: ["get count() { return count; }, set count(value) { count = value; },"],
    absent: "defineViewState",
  },
])(
  "$profile view state stays readable and writable from outside",
  ({ profile, fragments, absent }) => {
    const code = normalize(
      compile("let count = 1;", "<div>{{ count }}</div>", "view", profile as BuildProfile).code,
    );
    for (const fragment of fragments) expect(code).toContain(fragment);
    expect(code).not.toContain(absent);
  },
);

test.each([
  {
    name: "function component cannot hold state",
    kind: "function",
    script: "let x = 1;",
    message:
      "Label.herdr:2:1 function Components cannot hold state; bind this Component to a role or move the state to its View",
  },
  {
    name: "onInit in function component",
    kind: "function",
    script: "onInit(() => {})",
    message: "Label.herdr:2:1 onInit is only allowed in View Components",
  },
  {
    name: "createAsyncState in function component",
    kind: "function",
    script: "createAsyncState({ run: async () => 1, owner: null as never })",
    message: "Label.herdr:2:1 createAsyncState is only allowed in View Components",
  },
  {
    name: "defineProps without type literal",
    kind: "function",
    script: "const props = defineProps();",
    message: "Label.herdr:2:15 defineProps needs a type literal",
  },
  {
    name: "emit in script",
    kind: "function",
    script: 'function f() { emit("x"); }',
    message: "Label.herdr:2:16 emit is only allowed inside a native event handler",
  },
])("$name", ({ kind, script, message }) => {
  expect(messageOf(() => compile(script, "<div />", kind as ComponentKind))).toBe(message);
});

const KEEP_AWAKE = "src/app/components/footer/keep-awake/KeepAwake.herdr";
const KEEP_AWAKE_MENU = "src/app/components/footer/keep-awake/KeepAwakeMenu.herdr";

function readComponent(path: string): string {
  return readFileSync(fileURLToPath(new URL(`../../../../../${path}`, import.meta.url)), "utf8");
}

test("KeepAwake compiles as a View", () => {
  const sfc = parseHerdr(readComponent(KEEP_AWAKE), KEEP_AWAKE);
  const compiled = compileComponent(sfc, {
    kind: "view",
    profile: "production",
    arity: methodArity(""),
  });
  expect(compiled.kind).toBe("view");
  expect(normalize(compiled.code)).toContain("const KeepAwake = function () {");
  expect(normalize(compiled.code)).toContain("export default KeepAwake;");
});

test("KeepAwakeMenu compiles as a function", () => {
  const sfc = parseHerdr(readComponent(KEEP_AWAKE_MENU), KEEP_AWAKE_MENU);
  const compiled = compileComponent(sfc, {
    kind: "function",
    profile: "production",
    arity: methodArity(""),
  });
  expect(compiled.kind).toBe("function");
  expect(normalize(compiled.code)).toContain("export default function KeepAwakeMenu(props)");
});

test("KeepAwakeMenu with a let", () => {
  const source = readComponent(KEEP_AWAKE_MENU).replace(
    '<script setup lang="ts">',
    '<script setup lang="ts">\nlet x = 1;',
  );
  const sfc = parseHerdr(source, KEEP_AWAKE_MENU);
  expect(
    messageOf(() =>
      compileComponent(sfc, { kind: "function", profile: "production", arity: methodArity("") }),
    ),
  ).toBe(
    `${KEEP_AWAKE_MENU}:2:1 function Components cannot hold state; bind this Component to a role or move the state to its View`,
  );
});

test("KeepAwake with v-for", () => {
  const source = readComponent(KEEP_AWAKE).replace(
    '<KeepAwakeMenu h-if="this.menu"',
    '<KeepAwakeMenu v-for="option in options" h-if="this.menu"',
  );
  const sfc = parseHerdr(source, KEEP_AWAKE);
  expect(
    messageOf(() =>
      compileComponent(sfc, { kind: "view", profile: "production", arity: methodArity("") }),
    ),
  ).toBe(`${KEEP_AWAKE}:136:16 v-for is not a Herdr directive; use h-for`);
});
