import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite-plus";
import type { BuildProfile } from "@/vite-plus/config/build-profile";
import { COMPONENT_EXCLUDED_PREFIXES, sourcePath } from "@/vite-plus/config/instrumentation";
import {
  compileNativeJsx,
  type NativeJsxDiagnostic,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/compile";
import { shrinkChunk } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/shrink-chunk";
import type {
  StyleModule,
  StyleReader,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/style-lowering";

export type NativeJsxPluginOptions = { root: string; profile: BuildProfile };

const LAYOUT_PATHS = ["src/app/runtime/native-orca.tsx"];
const LAYOUT_PREFIXES = ["src/settings/layouts/"];

let arityCache: ReadonlyMap<string, number> | undefined;

function methodArity(): ReadonlyMap<string, number> {
  if (!arityCache) {
    const file = fileURLToPath(
      new URL("../../../../app/runtime/method-arity.json", import.meta.url),
    );
    const entries = JSON.parse(readFileSync(file, "utf8")) as Record<string, number>;
    arityCache = new Map(Object.entries(entries));
  }
  return arityCache;
}

function nativeSourcePath(root: string, id: string): string | null {
  const file = sourcePath(id);
  const path = (isAbsolute(file) ? relative(root, file) : file).split(sep).join("/");
  if (!path.startsWith("src/")) return null;
  if (path.endsWith(".d.ts")) return null;
  if (!path.endsWith(".tsx") && !path.endsWith(".ts")) return null;
  return path;
}

function observedProfile(path: string, profile: BuildProfile): BuildProfile {
  return COMPONENT_EXCLUDED_PREFIXES.some((prefix) => path.startsWith(prefix))
    ? "production"
    : profile;
}

function isLayoutPath(path: string): boolean {
  return LAYOUT_PATHS.includes(path) || LAYOUT_PREFIXES.some((prefix) => path.startsWith(prefix));
}

function diagnosticsFile(root: string, profile: BuildProfile): string {
  const base = profile === "production" ? ".vite" : `.vite/${profile}`;
  return join(root, base, "native-jsx-diagnostics.json");
}

function styleReader(root: string): StyleReader {
  return (file: string): StyleModule | undefined => {
    if (!file.startsWith("src/")) return undefined;
    try {
      return { file, code: readFileSync(join(root, file), "utf8") };
    } catch {
      return undefined;
    }
  };
}

function diagnosticKey(diagnostic: NativeJsxDiagnostic): string {
  return [
    diagnostic.rule,
    diagnostic.file,
    diagnostic.line,
    diagnostic.column,
    diagnostic.message,
  ].join("\u0000");
}

function mightContainNativeJsx(code: string, profile: BuildProfile): boolean {
  if (code.includes("$theme")) return true;
  if (/<[A-Za-z_\/>]/.test(code)) return true;
  if (profile === "debug" && (code.includes("gpui-kit") || code.includes("gpui-base"))) return true;
  return false;
}

export default function nativeJsxPlugin({ root, profile }: NativeJsxPluginOptions): Plugin {
  const collected = new Map<string, NativeJsxDiagnostic>();
  let testMode = false;
  return {
    name: "orca:native-jsx",
    enforce: "pre",
    configResolved(config) {
      testMode = config.mode === "test";
    },
    buildStart() {
      collected.clear();
    },
    buildEnd() {
      const file = diagnosticsFile(root, profile);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, `${JSON.stringify([...collected.values()], null, 2)}\n`);
    },
    renderChunk(code) {
      return profile === "production" ? shrinkChunk(code) : null;
    },
    transform: {
      filter: { id: /\.(?:ts|tsx)(?:[?#].*)?$/ },
      handler(code, id) {
        const path = nativeSourcePath(root, id);
        if (!path) return null;
        const effectiveProfile = observedProfile(path, profile);
        if (testMode && effectiveProfile !== "debug" && path.startsWith("src/test/")) return null;
        if (!mightContainNativeJsx(code, effectiveProfile)) return null;
        const result = compileNativeJsx(code, path, {
          profile: effectiveProfile,
          layout: isLayoutPath(path),
          arity: methodArity(),
          readStyleFile: styleReader(root),
        });
        const blocking = result.diagnostics.find(
          (diagnostic) =>
            diagnostic.rule === "spread" ||
            diagnostic.rule === "theme-token" ||
            diagnostic.rule === "style-static",
        );
        if (blocking) return this.error(blocking.message);
        for (const diagnostic of result.diagnostics)
          collected.set(diagnosticKey(diagnostic), diagnostic);
        if (result.code === code) return null;
        return testMode ? { code: result.code } : { code: result.code, map: result.map };
      },
    },
  };
}
