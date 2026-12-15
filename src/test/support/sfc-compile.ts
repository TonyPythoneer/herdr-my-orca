import { readFileSync } from "node:fs";
import { compileSfc } from "@/vite-plus/plugins/herdr-app-framework-compiler/sfc/compile";
import { methodArity } from "@/vite-plus/plugins/herdr-app-framework-compiler/sfc/generate-types";

export const ID = "src/app/example.tsx";

export type SfcTestProfile = "production" | "profiling" | "debug";

const ARITY = methodArity(readFileSync("src/types/herdr/host.d.ts", "utf8"));

const cache = new Map<string, ReturnType<typeof compileSfc>>();

export const normalize = (code: string): string => code.replace(/\s+/g, " ").trim();

export function compile(
  source: string,
  profile: SfcTestProfile = "production",
  id: string = ID,
): ReturnType<typeof compileSfc> {
  const key = JSON.stringify([source, profile, id]);
  const cached = cache.get(key);
  if (cached) return cached;
  const result = compileSfc(source, id, { profile, layout: false, arity: ARITY });
  cache.set(key, result);
  return result;
}
