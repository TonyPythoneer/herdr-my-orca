import { expect, test } from "vite-plus/test";
import { baseParse, NodeTypes, type ElementNode } from "@vue/compiler-core";
import { parse } from "@vue/compiler-sfc";
import { createUnplugin } from "unplugin";

test.each([
  {
    name: "h-if stays a plain attribute",
    template: '<div h-if="ok" />',
    prop: ["h-if", NodeTypes.ATTRIBUTE],
  },
  {
    name: "v-if is a Vue directive",
    template: '<div v-if="ok" />',
    prop: ["if", NodeTypes.DIRECTIVE],
  },
  {
    name: ":label is a bind directive",
    template: '<div :label="x" />',
    prop: ["bind", NodeTypes.DIRECTIVE],
  },
  {
    name: "@click is an on directive",
    template: '<div @click="f" />',
    prop: ["on", NodeTypes.DIRECTIVE],
  },
])("$name", ({ template, prop }) => {
  const { descriptor } = parse(`<template>${template}</template>`);
  const [element] = baseParse(descriptor.template!.content).children as ElementNode[];
  expect(element.props.map((p) => [p.name, p.type])).toEqual([prop]);
});

test("unplugin produces a Vite plugin object", () => {
  const plugin = createUnplugin(() => ({
    name: "herdr-probe",
    transformInclude: (id: string) => id.endsWith(".herdr"),
    transform: (code: string) => code,
  })).vite();
  expect(plugin).toMatchObject({ name: "herdr-probe" });
});
