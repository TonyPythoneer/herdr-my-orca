import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vite-plus/test";
import type { BuildProfile } from "@/vite-plus/config/build-profile";
import nativeJsxPlugin from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/plugin";

type Hooks = {
  buildStart: (this: unknown) => void;
  buildEnd: (this: unknown) => void;
  transform: { handler: (this: unknown, code: string, id: string) => unknown };
};

const SOURCES = {
  redundant: "const el = <div><h_flex /></div>;",
  unregistered: "const el = <div><span /></div>;",
  clean: "const el = <div px={2} />;",
  spread: "const el = <div {...p} />;",
  layoutLiteral: "const view = () => <div w={12} />;",
  negativeLiteral: "const view = () => <div left={-4} />;",
  zeroLiteral: "const view = () => <div min_w={0} />;",
  parameterDefault: "const view = ({ w = 12 }) => <div w={w} />;",
  unrelatedProp: "const view = () => <div px={12} />;",
  classMethod: "class View { render() { return <div w={12} />; } }",
  objectMethod: "const view = { render() { return <div w={12} />; } };",
  importedConstant: 'import { H_PX } from "@/c"; const view = () => <div h={H_PX} />;',
  namespaceMember: 'import * as L from "@/c"; const view = () => <div h={L.H_PX} />;',
  moduleConstant: "const H_PX = 4; const view = () => <div h={H_PX} />;",
  constantAsDefault: 'import { H_PX } from "@/c"; const view = ({ h = H_PX }) => <div h={h} />;',
  localMember: "const view = (o) => <div h={o.height} />;",
  constantInClass:
    'import { H_PX } from "@/c"; class View { render() { return <div h={H_PX} />; } }',
  constantOnSpacing: 'import { P_PX } from "@/c"; const view = () => <div px={P_PX} />;',
};

const roots: string[] = [];

function harness(profile: BuildProfile) {
  const root = mkdtempSync(join(tmpdir(), "native-jsx-diagnostics-"));
  roots.push(root);
  const plugin = nativeJsxPlugin({ root, profile }) as unknown as Hooks;
  const context = {
    error(message: string): never {
      throw new Error(message);
    },
  };
  return {
    root,
    buildStart: () => plugin.buildStart.call(context),
    buildEnd: () => plugin.buildEnd.call(context),
    transform: (code: string, file = "src/app/view.tsx") =>
      plugin.transform.handler.call(context, code, join(root, file)),
  };
}

function read(root: string, profile: BuildProfile): { rule: string; file: string }[] {
  const base = profile === "production" ? ".vite" : `.vite/${profile}`;
  return JSON.parse(readFileSync(join(root, base, "native-jsx-diagnostics.json"), "utf8"));
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("native-jsx diagnostics channel", () => {
  test.for([
    [SOURCES.redundant, ["R2"]],
    [SOURCES.unregistered, ["R2", "unregistered"]],
    [SOURCES.clean, []],
    [SOURCES.layoutLiteral, ["R4"]],
    [SOURCES.negativeLiteral, ["R4"]],
    [SOURCES.zeroLiteral, []],
    [SOURCES.parameterDefault, []],
    [SOURCES.unrelatedProp, []],
    [SOURCES.classMethod, []],
    [SOURCES.objectMethod, []],
    [SOURCES.importedConstant, ["R4"]],
    [SOURCES.namespaceMember, ["R4"]],
    [SOURCES.moduleConstant, ["R4"]],
    [SOURCES.constantAsDefault, []],
    [SOURCES.localMember, []],
    [SOURCES.constantInClass, []],
    [SOURCES.constantOnSpacing, []],
  ] as const)("records the diagnostics of a compiled view", ([source, rules]) => {
    const harnessed = harness("production");
    harnessed.buildStart();
    harnessed.transform(source);
    harnessed.buildEnd();
    const diagnostics = read(harnessed.root, "production");
    expect(diagnostics.map((diagnostic) => diagnostic.rule).sort()).toEqual([...rules].sort());
    for (const diagnostic of diagnostics) expect(diagnostic.file).toBe("src/app/view.tsx");
  });

  test("reports layout values only for files under src/ui", () => {
    const harnessed = harness("production");
    harnessed.buildStart();
    harnessed.transform(SOURCES.layoutLiteral, "src/vite-plus/inject/view.tsx");
    harnessed.buildEnd();
    expect(read(harnessed.root, "production")).toEqual([]);
  });

  test.for([
    ["production", ".vite"],
    ["debug", ".vite/debug"],
    ["profiling", ".vite/profiling"],
  ] as const)("writes the diagnostics beside the artifacts of each profile", ([profile, base]) => {
    const harnessed = harness(profile);
    harnessed.buildStart();
    harnessed.transform(SOURCES.unregistered);
    harnessed.buildEnd();
    const text = readFileSync(join(harnessed.root, base, "native-jsx-diagnostics.json"), "utf8");
    expect(JSON.parse(text)).toHaveLength(2);
  });

  test("writes an empty array for a clean build", () => {
    const harnessed = harness("production");
    harnessed.buildStart();
    harnessed.buildEnd();
    expect(read(harnessed.root, "production")).toEqual([]);
  });

  test("deduplicates repeated diagnostics within one build", () => {
    const harnessed = harness("production");
    harnessed.buildStart();
    harnessed.transform(SOURCES.unregistered);
    harnessed.transform(SOURCES.unregistered);
    harnessed.buildEnd();
    expect(read(harnessed.root, "production")).toHaveLength(2);
  });

  test("starts each build from an empty set", () => {
    const harnessed = harness("production");
    harnessed.buildStart();
    harnessed.transform(SOURCES.unregistered);
    harnessed.buildEnd();
    harnessed.buildStart();
    harnessed.buildEnd();
    expect(read(harnessed.root, "production")).toEqual([]);
  });

  test("fails the build on $theme in a .ts file without recording it", () => {
    const harnessed = harness("production");
    harnessed.buildStart();
    expect(() => harnessed.transform("const c = () => $theme.raised;", "src/app/view.ts")).toThrow(
      "$theme is only available in .tsx files",
    );
    harnessed.buildEnd();
    expect(read(harnessed.root, "production")).toEqual([]);
  });

  test("records a theme token diagnostic in .tsx and fails the build", () => {
    const harnessed = harness("production");
    harnessed.buildStart();
    expect(() => harnessed.transform("function f() { return <div bg={$theme.raisd} />; }")).toThrow(
      'unknown theme token "raisd"',
    );
    harnessed.buildEnd();
    expect(read(harnessed.root, "production")).toEqual([]);
  });

  test("fails the build on a non-static style without recording it", () => {
    const harnessed = harness("production");
    harnessed.buildStart();
    expect(() =>
      harnessed.transform("const view = () => <div style={styles.slots.base} />;"),
    ).toThrow("use dynamic(...) for runtime styles");
    harnessed.buildEnd();
    expect(read(harnessed.root, "production")).toEqual([]);
  });

  test("fails the build on a spread prop without recording it", () => {
    const harnessed = harness("production");
    harnessed.buildStart();
    expect(() => harnessed.transform(SOURCES.spread)).toThrow(
      "spread props are not supported on <div>; pass named props instead",
    );
    harnessed.buildEnd();
    expect(read(harnessed.root, "production")).toEqual([]);
  });
});

describe("observation scope", () => {
  test.for([
    ["src/app/view.tsx", true],
    ["src/vite-plus/inject/devtools/view.tsx", true],
    ["src/app/runtime/view.tsx", false],
  ] as const)("debug observation of %s is %s", ([file, observed]) => {
    const source =
      'import { h_flex } from "gpui-base";\nconst el = h_flex().gap(2);\n' + SOURCES.clean;
    const result = harness("debug").transform(source, file) as { code: string } | null;
    expect(result?.code.includes("observeNativeBuilder")).toBe(observed);
    expect(result?.code.includes("__orcaObserveNativeBuilder")).toBe(observed);
  });
});
