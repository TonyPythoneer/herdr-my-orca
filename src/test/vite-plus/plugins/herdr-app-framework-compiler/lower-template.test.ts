import { expect, test } from "vite-plus/test";
import { HerdrCompileError } from "@/vite-plus/plugins/herdr-app-framework-compiler/errors";
import { parseHerdr } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/sfc";
import { lowerTemplate } from "@/vite-plus/plugins/herdr-app-framework-compiler/transform/directives";

function lower(template: string): string {
  const sfc = parseHerdr(`<template>\n${template}\n</template>`, "x.herdr");
  return lowerTemplate(sfc).replace(/\s+/g, " ").trim();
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
    name: "interpolation",
    template: "<div>{{ props.label }}</div>",
    jsx: "<div>{props.label}</div>",
  },
  { name: "bound prop", template: '<div :gap="8" />', jsx: "<div gap={8} />" },
  {
    name: "brace expression prop",
    template: "<div flex_shrink={1} />",
    jsx: "<div flex_shrink={1} />",
  },
  { name: "flag", template: "<div flex_1 />", jsx: "<div flex_1 />" },
  { name: "static prop", template: '<div label="x" />', jsx: '<div label="x" />' },
  {
    name: "if chain",
    template: '<a h-if="ok" /><b h-else-if="maybe" /><c h-else />',
    jsx: "{ok ? <a /> : maybe ? <b /> : <c />}",
  },
  { name: "lone if", template: '<a h-if="ok" />', jsx: "{ok ? <a /> : null}" },
  {
    name: "else template interpolation",
    template: '<a h-if="ok" /><template h-else>{{ track }}</template>',
    jsx: "{ok ? <a /> : track}",
  },
  {
    name: "if template interpolation",
    template: '<template h-if="ok">{{ track }}</template><b h-else />',
    jsx: "{ok ? track : <b />}",
  },
  {
    name: "for",
    template: '<li h-for="item in items">{{ item }}</li>',
    jsx: "{items.map((item) => <li>{item}</li>)}",
  },
  {
    name: "for with index",
    template: '<li h-for="(item, i) in items" />',
    jsx: "{items.map((item, i) => <li />)}",
  },
  { name: "host event", template: '<div @click="onToggle" />', jsx: "<div on_click={onToggle} />" },
  {
    name: "leading argument",
    template: `<div @mouse_down="['left', onPress]" />`,
    jsx: "<div on_mouse_down={['left', onPress]} />",
  },
  {
    name: "key event on GpuiBaseButton",
    template: '<GpuiBaseButton @key_down="onKey" />',
    jsx: "<GpuiBaseButton on_key_down={onKey} />",
  },
  {
    name: "component event",
    template: '<Menu @choose="pick" />',
    jsx: "<Menu on_choose={pick} />",
  },
  {
    name: "component slot",
    template: "<Card><template #header><b /></template><i /></Card>",
    jsx: "<Card header={<b />}><i /></Card>",
  },
  {
    name: "host element prop",
    template: "<GpuiBasePopover><template #trigger><b /></template></GpuiBasePopover>",
    jsx: "<GpuiBasePopover trigger={<b />} />",
  },
  { name: "default slot", template: "<slot />", jsx: "{props.children}" },
  { name: "named slot", template: '<slot name="header" />', jsx: "{props.header}" },
  {
    name: "emit",
    template: `<div @click="(e, cx) => emit('choose', mode)" />`,
    jsx: "<div on_click={(e, cx) => props.on_choose?.(mode, cx)} />",
  },
])("$name", ({ template, jsx }) => {
  expect(lower(template)).toBe(jsx);
});

test.each([
  {
    name: "key_down on svg",
    template: '<svg @key_down="f" />',
    message: "x.herdr:2:6 key_down is not wired on svg",
  },
  {
    name: "unknown event",
    template: '<div @tap="f" />',
    message: "x.herdr:2:6 tap is not a Herdr event",
  },
  {
    name: "emit outside handler",
    template: `<div :label="emit('x')" />`,
    message: "x.herdr:2:14 emit is only allowed inside a native event handler",
  },
  {
    name: "execute in template",
    template: "<div>{{ files.execute(cx) }}</div>",
    message: "x.herdr:2:9 execute() is not allowed in templates",
  },
  {
    name: "dangling else",
    template: "<b h-else />",
    message: "x.herdr:2:4 h-else needs a preceding h-if",
  },
])("$name", ({ template, message }) => {
  expect(messageOf(() => lower(template))).toBe(message);
});
