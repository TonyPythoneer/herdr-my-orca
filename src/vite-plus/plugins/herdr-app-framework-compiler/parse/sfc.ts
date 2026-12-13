import { baseParse, type RootNode, type SourceLocation } from "@vue/compiler-core";
import { parse } from "@vue/compiler-sfc";
import { HerdrCompileError } from "@/vite-plus/plugins/herdr-app-framework-compiler/errors";

export type HerdrSfc = {
  file: string;
  name: string;
  template: RootNode;
  script: { content: string; line: number } | null;
};

type SourcePosition = SourceLocation["start"];

function shiftPosition(position: SourcePosition, start: SourcePosition): void {
  const line = position.line;
  position.line = start.line + line - 1;
  if (line === 1) {
    position.column = start.column + position.column - 1;
  }
  position.offset = start.offset + position.offset;
}

function shiftLocs(value: unknown, start: SourcePosition, seen: Set<object>): void {
  if (!value || typeof value !== "object" || seen.has(value)) {
    return;
  }
  seen.add(value);
  if (Array.isArray(value)) {
    for (const item of value) {
      shiftLocs(item, start, seen);
    }
    return;
  }
  const record = value as Record<string, unknown>;
  const loc = record.loc as SourceLocation | undefined;
  if (loc) {
    shiftPosition(loc.start, start);
    shiftPosition(loc.end, start);
  }
  for (const child of Object.values(record)) {
    shiftLocs(child, start, seen);
  }
}

export function parseHerdr(source: string, file: string): HerdrSfc {
  const { descriptor } = parse(source, { filename: file });
  if (!descriptor.template) {
    throw new HerdrCompileError(file, 1, 1, "a .herdr file needs a <template>");
  }
  if (descriptor.script) {
    throw new HerdrCompileError(file, 1, 1, 'use <script setup lang="ts">');
  }
  if (descriptor.scriptSetup && descriptor.scriptSetup.attrs.lang !== "ts") {
    throw new HerdrCompileError(file, 1, 1, 'use <script setup lang="ts">');
  }
  const template = baseParse(descriptor.template.content);
  shiftLocs(template, descriptor.template.loc.start, new Set());
  const base = file.split(/[\\/]/).pop() ?? file;
  const name = base.endsWith(".herdr") ? base.slice(0, -".herdr".length) : base;
  return {
    file,
    name,
    template,
    script: descriptor.scriptSetup
      ? { content: descriptor.scriptSetup.content, line: descriptor.scriptSetup.loc.start.line }
      : null,
  };
}
