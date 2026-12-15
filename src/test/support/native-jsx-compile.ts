import { readFileSync } from "node:fs";
import { compileNativeJsx } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/compile";
import { methodArity } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/generate-types";

export const ID = "src/app/example.tsx";

export type NativeJsxTestProfile = "production" | "profiling" | "debug";

const ARITY = methodArity(readFileSync("src/types/herdr/host.d.ts", "utf8"));

const cache = new Map<string, ReturnType<typeof compileNativeJsx>>();

export const normalize = (code: string): string => code.replace(/\s+/g, " ").trim();

export function compile(
  source: string,
  profile: NativeJsxTestProfile = "production",
  id: string = ID,
): ReturnType<typeof compileNativeJsx> {
  const key = JSON.stringify([source, profile, id]);
  const cached = cache.get(key);
  if (cached) return cached;
  const result = compileNativeJsx(source, id, { profile, layout: false, arity: ARITY });
  cache.set(key, result);
  return result;
}
