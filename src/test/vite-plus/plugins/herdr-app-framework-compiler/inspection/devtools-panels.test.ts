import { expect, test } from "vite-plus/test";
import { createRecorder } from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/recorder";
import { INSPECTION_SCHEMA } from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/contract";
import type { LoadedSnapshot } from "@/vite-plus/plugins/herdr-app-framework-compiler/integration/devtools-data";
import {
  inspectionSpec,
  type PanelView,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/integration/devtools-panels";
import {
  compileFixture,
  FIXTURE_SOURCE,
} from "@/test/vite-plus/plugins/herdr-app-framework-compiler/inspection/fixture-compiler";
import type { JsonRenderSpec } from "@vitejs/devtools/json-render";

type ElementRecord = { type: string; props: Record<string, unknown>; on?: Record<string, unknown> };

function elementsOf(spec: JsonRenderSpec): ElementRecord[] {
  return Object.values(spec.elements) as unknown as ElementRecord[];
}

function byType(spec: JsonRenderSpec, type: string): ElementRecord[] {
  return elementsOf(spec).filter((item) => item.type === type);
}

function bannerOf(spec: JsonRenderSpec): string {
  const banner = spec.elements.banner as unknown as ElementRecord;
  return String(banner.props.text);
}

function actionsOf(spec: JsonRenderSpec): string[] {
  const names: string[] = [];
  for (const item of elementsOf(spec)) {
    for (const binding of Object.values(item.on ?? {})) {
      const list = Array.isArray(binding) ? binding : [binding];
      for (const entry of list as Array<{ action?: unknown }>) {
        if (typeof entry?.action === "string") names.push(entry.action);
      }
    }
  }
  return names;
}

function readyLoaded(overrides?: {
  status?: "built" | "failed";
  stale?: boolean;
  withDiagnostics?: boolean;
}): LoadedSnapshot {
  const recorder = createRecorder();
  const fixture = compileFixture(FIXTURE_SOURCE, recorder);
  const diagnostics = overrides?.withDiagnostics
    ? [
        {
          rule: "unknown-prop",
          message: 'Unknown prop "x"',
          file: "fixture.herdr",
          line: 1,
          column: 30,
          nodeId: 2,
        },
      ]
    : [];
  return {
    state: "ready",
    stale: overrides?.stale ?? false,
    staleFiles: overrides?.stale ? ["fixture.herdr"] : [],
    snapshot: {
      schema: INSPECTION_SCHEMA,
      buildId: "abcdef1234567890",
      profile: "debug",
      builtAt: 1,
      status: overrides?.status ?? "built",
      entries: [{ name: "orca", bundleFile: "orca.js", bundleMapFile: "orca.js.map" }],
      modules: [
        {
          id: "fixture.herdr",
          source: "fixture.herdr",
          ast: fixture.ast,
          transforms: recorder.finish().transforms,
          truncated: false,
          timings: [{ stage: "parse", ms: 3 }],
          generated: { code: fixture.code, map: fixture.map },
          diagnostics,
        },
      ],
      diagnostics,
    },
  };
}

test.each([
  [{ state: "none" } as LoadedSnapshot, "No debug build yet. Run vp run build:debug."],
  [{ state: "unreadable", error: "x" } as LoadedSnapshot, "Snapshot unreadable: x"],
] as const)("banner for %j is %s", (loaded, expected) => {
  const view: PanelView = { loaded };
  expect(bannerOf(inspectionSpec(view))).toBe(expected);
});

test("banner for a stale snapshot", () => {
  const loaded = readyLoaded({ stale: true });
  const text = bannerOf(inspectionSpec({ loaded }));
  expect(text).toBe("Stale: sources changed after build abcdef12");
});

test("banner for a failed build", () => {
  const loaded = readyLoaded({ status: "failed", withDiagnostics: true });
  expect(bannerOf(inspectionSpec({ loaded }))).toBe("Build failed: 1 diagnostics");
});

test("Modules tab lists each module with status, total stage ms and diagnostics count", () => {
  const spec = inspectionSpec({ loaded: readyLoaded({ withDiagnostics: true }) });
  const table = byType(spec, "DataTable")[0]!;
  const rows = table.props.rows as Array<Record<string, unknown>>;
  expect(rows).toEqual([{ id: "fixture.herdr", status: "diagnostics", ms: 3, diagnostics: 1 }]);
});

test("AST tab shows a clickable indented tree in Nuxt style and sends select-node on press", () => {
  const spec = inspectionSpec({ loaded: readyLoaded() });
  const treeButtons = elementsOf(spec).filter(
    (item) =>
      item.type === "Button" &&
      (item.on?.press as { action?: string } | undefined)?.action === "herdr:select-node",
  );
  expect(treeButtons).toHaveLength(17);
  const labels = treeButtons.map((item) => String(item.props.label));
  expect(labels[0]).toContain("ROOT #0");
  expect(labels[1]).toContain("<v_flex> #1");
  expect(labels[7]).toContain("<text> #7");
  expect(labels[7]!.startsWith("    ")).toBe(true);
  const params = treeButtons.map(
    (item) => (item.on?.press as { params?: Record<string, unknown> }).params,
  );
  expect(params).toContainEqual({ id: "1" });
  expect(params).toContainEqual({ id: "7" });
  const selectActions = elementsOf(spec)
    .filter((item) => item.type === "Select")
    .map((item) => (item.on?.change as { action?: string }).action);
  expect(selectActions).toEqual(["herdr:select-module"]);
});

test("Diagnostics tab lists the diagnostics", () => {
  const spec = inspectionSpec({ loaded: readyLoaded({ withDiagnostics: true }) });
  const tables = byType(spec, "DataTable");
  const found = tables.some((table) => {
    const rows = (table.props.rows as Array<Record<string, unknown>>) ?? [];
    return rows.some((row) => row.rule === "unknown-prop");
  });
  expect(found).toBe(true);
});

test("Transforms tab lists records in order with pass, op, nodeId and span", () => {
  const spec = inspectionSpec({ loaded: readyLoaded() });
  const panels = byType(spec, "Tabs")[0]!;
  const children = (panels as unknown as { children: string[] }).children;
  const transformsKey = children[2]!;
  const panel = spec.elements[transformsKey] as unknown as ElementRecord;
  expect(panel.type).toBe("Stack");
  const allRows = elementsOf(spec)
    .filter((item) => item.type === "DataTable")
    .flatMap((item) => (item.props.rows as Array<Record<string, unknown>>) ?? []);
  const transformRows = allRows.filter((row) => "pass" in row && "op" in row);
  expect(transformRows.length).toBeGreaterThan(1);
  expect(new Set(transformRows.map((row) => row.pass))).toEqual(
    new Set(["lower-tags", "mark-events"]),
  );
  const orders = transformRows.map((row) => row.order);
  expect(orders).toEqual([...orders].sort((a, b) => Number(a) - Number(b)));
});

test("Source Map tab runs herdr:lookup with $state line and column", () => {
  const spec = inspectionSpec({ loaded: readyLoaded() });
  const button = byType(spec, "Button").find(
    (item) => (item.on?.press as { action?: string } | undefined)?.action === "herdr:lookup",
  )!;
  expect(button).toBeDefined();
  const on = button.on?.press as { action?: string; params?: Record<string, unknown> };
  expect(on.action).toBe("herdr:lookup");
  expect(on.params?.line).toEqual({ $state: "/lookupLine" });
  expect(on.params?.column).toEqual({ $state: "/lookupColumn" });
  const inputs = byType(spec, "TextInput");
  expect(inputs.map((input) => input.props.value)).toContainEqual({ $bindState: "/lookupLine" });
  expect(inputs.map((input) => input.props.value)).toContainEqual({ $bindState: "/lookupColumn" });
});

test("every action name starts with herdr:", () => {
  const spec = inspectionSpec({ loaded: readyLoaded({ withDiagnostics: true }) });
  const names = actionsOf(spec);
  expect(names.length).toBeGreaterThan(0);
  for (const name of names) expect(name.startsWith("herdr:")).toBe(true);
});
