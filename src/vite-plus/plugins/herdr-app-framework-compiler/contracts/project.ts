import { NATIVE_TAGS } from "@/vite-plus/config/native-tags";

export const APP_ROOT = "src/app";

export const RESERVED_NAMES: ReadonlySet<string> = new Set([
  "HerdrPage",
  "TerminalPanel",
  ...Object.keys(NATIVE_TAGS),
]);

export type HerdrFile = { path: string; name: string };

export type HerdrGraph = {
  byName: ReadonlyMap<string, HerdrFile>;
  views: ReadonlySet<string>;
  edges: ReadonlyMap<string, readonly string[]>;
  unused: readonly string[];
};

export const LAYOUT_MAIN = "src/app/layouts/main.herdr";
export const APP_MAIN = "src/app/main.herdr";

export const isEntryPath = (path: string): boolean => path === LAYOUT_MAIN || path === APP_MAIN;
