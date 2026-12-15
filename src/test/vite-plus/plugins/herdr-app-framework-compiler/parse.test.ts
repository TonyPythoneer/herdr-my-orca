import { expect, test } from "vite-plus/test";
import type { ElementNode } from "@vue/compiler-core";
import { HerdrCompileError } from "@/vite-plus/plugins/herdr-app-framework-compiler/errors";
import { parseHerdr } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/sfc";
import {
  readDirectives,
  type HerdrDirective,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/template";

function elementOf(template: string): ElementNode {
  const sfc = parseHerdr(`<template>\n${template}\n</template>`, "x.herdr");
  return sfc.template.children[0] as ElementNode;
}

function rowOf(directive: HerdrDirective): string[] {
  if (directive.kind === "else") {
    return ["else"];
  }
  if (directive.kind === "slot") {
    return ["slot", directive.name];
  }
  if (directive.kind === "bind" || directive.kind === "on") {
    return [directive.kind, directive.name, directive.expression];
  }
  return [directive.kind, directive.expression];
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
  { name: "h-if", template: '<div h-if="ok" />', row: ["if", "ok"] },
  { name: "h-else-if", template: '<div h-else-if="maybe" />', row: ["else-if", "maybe"] },
  { name: "h-else", template: "<div h-else />", row: ["else"] },
  { name: "h-for", template: '<div h-for="item in items" />', row: ["for", "item in items"] },
  { name: "bind", template: '<div :gap="8" />', row: ["bind", "gap", "8"] },
  { name: "on", template: '<div @click="f" />', row: ["on", "click", "f"] },
  { name: "slot", template: "<Card #header />", row: ["slot", "header"] },
])("$name", ({ template, row }) => {
  expect(readDirectives(elementOf(template), "x.herdr").map(rowOf)).toEqual([row]);
});

test.each([
  {
    name: "v-if",
    template: '<div v-if="ok" />',
    message: "x.herdr:2:6 v-if is not a Herdr directive; use h-if",
  },
  {
    name: "v-model",
    template: '<div v-model="v" />',
    message: "x.herdr:2:6 v-model is not a Herdr directive",
  },
  {
    name: "h-show",
    template: '<div h-show="ok" />',
    message: "x.herdr:2:6 unknown directive h-show",
  },
  {
    name: "event modifiers",
    template: '<div @click.stop="f" />',
    message: "x.herdr:2:6 event modifiers are not supported",
  },
])("$name", ({ template, message }) => {
  expect(messageOf(() => readDirectives(elementOf(template), "x.herdr"))).toBe(message);
});

test.each([
  {
    name: "no template",
    source: '<script setup lang="ts">const props = defineProps<{ label: string }>();</script>',
    message: "x.herdr:1:1 a .herdr file needs a <template>",
  },
  {
    name: "script without setup",
    source:
      '<script lang="ts">const props = defineProps<{ label: string }>();</script><template><div /></template>',
    message: 'x.herdr:1:1 use <script setup lang="ts">',
  },
])("$name", ({ source, message }) => {
  expect(messageOf(() => parseHerdr(source, "x.herdr"))).toBe(message);
});

test("valid file", () => {
  const sfc = parseHerdr(
    '<script setup lang="ts">const props = defineProps<{ label: string }>();</script>\n<template><div /></template>',
    "x.herdr",
  );
  expect({ name: sfc.name, script: sfc.script && { line: sfc.script.line } }).toEqual({
    name: "x",
    script: { line: 1 },
  });
});
