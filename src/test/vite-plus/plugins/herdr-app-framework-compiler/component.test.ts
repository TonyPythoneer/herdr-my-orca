import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "vite-plus/test";
import { methodArity } from "@/vite-plus/compiler/native-jsx/generate-types";
import { HerdrCompileError } from "@/vite-plus/plugins/herdr-app-framework-compiler/errors";
import {
  compileComponent,
  type ComponentKind,
  type CompiledComponent,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/generate/component";
import { parseHerdr } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/sfc";

function compile(script: string, template: string, kind: ComponentKind): CompiledComponent {
  const source = `<script setup lang="ts">\n${script}\n</script>\n<template>${template}</template>`;
  const sfc = parseHerdr(source, "Label.herdr");
  return compileComponent(sfc, { kind, profile: "production", arity: methodArity("") });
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
      "export default class Label {",
      "init(props, cx)",
      "render(cx)",
      "close(cx)",
      "update(props)",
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
    name: "view state references are rewritten to fields",
    kind: "view",
    script: "let open = false; function toggle() { open = !open; }",
    template: "<div>{{ open ? 'y' : 'n' }}</div>",
    fragments: ["private open", "this.open = false", "this.open = !this.open", "this.open"],
    absent: "",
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
  expect(normalize(compiled.code)).toContain("export default class KeepAwake");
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
    '<KeepAwakeMenu v-for="option in options"',
  );
  const sfc = parseHerdr(source, KEEP_AWAKE);
  expect(
    messageOf(() =>
      compileComponent(sfc, { kind: "view", profile: "production", arity: methodArity("") }),
    ),
  ).toBe(`${KEEP_AWAKE}:133:16 v-for is not a Herdr directive; use h-for`);
});
