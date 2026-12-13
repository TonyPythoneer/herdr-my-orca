import type { JsonRenderElement, JsonRenderSpec } from "@vitejs/devtools/json-render";
import type {
  AstNodeView,
  ModuleInspection,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/contract";
import type {
  LoadedSnapshot,
  LookupResult,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/integration/devtools-data";

export type PanelView = {
  loaded: LoadedSnapshot;
  moduleId?: string;
  nodeId?: number;
  lookup?: LookupResult;
};

type Elements = Record<string, JsonRenderElement>;

function element(
  elements: Elements,
  key: string,
  type: string,
  props: Record<string, unknown>,
  extra?: Partial<JsonRenderElement>,
): string {
  elements[key] = { type, props, ...extra } as JsonRenderElement;
  return key;
}

function spanText(span: { start: number; end: number }): string {
  return `${span.start}:${span.end}`;
}

function bannerText(view: PanelView): string {
  if (view.loaded.state === "none") return "No debug build yet. Run vp run build:debug.";
  if (view.loaded.state === "unreadable") return `Snapshot unreadable: ${view.loaded.error}`;
  if (view.loaded.stale)
    return `Stale: sources changed after build ${view.loaded.snapshot.buildId.slice(0, 8)}`;
  if (view.loaded.snapshot.status === "failed") {
    return `Build failed: ${view.loaded.snapshot.diagnostics.length} diagnostics`;
  }
  return `Build ${view.loaded.snapshot.buildId.slice(0, 8)} - ${view.loaded.snapshot.profile}`;
}

function selectedModule(view: PanelView): ModuleInspection | undefined {
  if (view.loaded.state !== "ready") return undefined;
  return (
    view.loaded.snapshot.modules.find((module) => module.id === view.moduleId) ??
    view.loaded.snapshot.modules[0]
  );
}

type FlatRow = { id: number; kind: string; tag: string; depth: number; span: string };

function flatten(view: AstNodeView, depth = 0, rows: FlatRow[] = []): FlatRow[] {
  rows.push({
    id: view.id,
    kind: view.kind,
    tag: view.tag ?? "",
    depth,
    span: spanText(view.span),
  });
  for (const child of view.children) flatten(child, depth + 1, rows);
  return rows;
}

function nodeLabel(row: FlatRow): string {
  const indent = "  ".repeat(row.depth);
  const head = row.kind === "ELEMENT" && row.tag ? `<${row.tag}>` : row.kind;
  return `${indent}${head} #${row.id}`;
}

function treeRow(elements: Elements, view: PanelView, row: FlatRow): string {
  const selected = view.nodeId === row.id;
  return element(
    elements,
    `ast-row-${row.id}`,
    "Button",
    {
      label: `${selected ? "▸ " : ""}${nodeLabel(row)}`,
      variant: selected ? "primary" : "ghost",
    },
    {
      on: {
        press: {
          action: "herdr:select-node",
          params: { id: String(row.id) },
        },
      },
    },
  );
}

function nodeDetails(
  elements: Elements,
  view: PanelView,
  module: ModuleInspection | undefined,
  row: FlatRow,
): string {
  const sourceId = module?.nodeSources?.find((item) => item.nodeId === row.id)?.sourceId;
  const data: Record<string, unknown> = {
    id: String(row.id),
    kind: row.kind,
    tag: row.tag || "-",
    span: row.span,
    depth: String(row.depth),
    sourceId: sourceId ?? "-",
  };
  void view;
  return element(elements, "node-details", "KeyValueTable", { data });
}

function moduleSelect(elements: Elements, view: PanelView, rows: Array<{ id: string }>): string {
  return element(
    elements,
    "modules-select",
    "Select",
    {
      value: { $bindState: "/selectedModuleId" },
      label: "Selected module",
      options: rows.map((row) => ({ value: row.id, label: row.id })),
    },
    {
      on: {
        change: {
          action: "herdr:select-module",
          params: { id: { $state: "/selectedModuleId" } },
        },
      },
    },
  );
  void view;
}

function lookupText(view: PanelView): string {
  if (!view.lookup) return "";
  return view.lookup.ok
    ? `${view.lookup.original.source} ${view.lookup.original.line}:${view.lookup.original.column}`
    : view.lookup.message;
}

function modulesPanel(elements: Elements, view: PanelView): string {
  const rows =
    view.loaded.state === "ready"
      ? view.loaded.snapshot.modules.map((module) => ({
          id: module.id,
          status: module.diagnostics.length > 0 ? "diagnostics" : "built",
          ms: module.timings.reduce((sum, timing) => sum + timing.ms, 0),
          diagnostics: module.diagnostics.length,
        }))
      : [];
  return element(
    elements,
    "panel-modules",
    "Stack",
    { direction: "column", gap: 8 },
    {
      children: [
        moduleSelect(elements, view, rows),
        element(elements, "modules-table", "DataTable", {
          columns: [
            { key: "id", label: "Module" },
            { key: "status", label: "Status" },
            { key: "ms", label: "Stage ms" },
            { key: "diagnostics", label: "Diagnostics" },
          ],
          rows,
        }),
      ],
    },
  );
}

function astPanel(
  elements: Elements,
  view: PanelView,
  module: ModuleInspection | undefined,
): string {
  const children: string[] = [];
  if (module?.ast) {
    const rows = flatten(module.ast);
    const rowKeys = rows.map((row) => treeRow(elements, view, row));
    children.push(
      element(
        elements,
        "ast-tree",
        "Card",
        { title: module.id, border: true },
        { children: rowKeys },
      ),
    );
    const node = rows.find((row) => row.id === view.nodeId);
    if (node) children.push(nodeDetails(elements, view, module, node));
  } else {
    children.push(
      element(elements, "ast-empty", "Text", { text: "No AST for the selected module." }),
    );
  }
  return element(elements, "panel-ast", "Stack", { direction: "column", gap: 8 }, { children });
}

function transformsPanel(elements: Elements, module: ModuleInspection | undefined): string {
  const rows = (module?.transforms ?? []).map((record) => ({
    order: record.order,
    pass: record.pass,
    op: record.op,
    nodeId: record.nodeId ?? "",
    span: spanText(record.span),
  }));
  return element(
    elements,
    "panel-transforms",
    "Stack",
    { direction: "column", gap: 8 },
    {
      children: [
        element(elements, "transforms-table", "DataTable", {
          columns: [
            { key: "order", label: "Order" },
            { key: "pass", label: "Pass" },
            { key: "op", label: "Op" },
            { key: "nodeId", label: "Node" },
            { key: "span", label: "Span" },
          ],
          rows,
        }),
      ],
    },
  );
}

function sourceMapPanel(
  elements: Elements,
  view: PanelView,
  module: ModuleInspection | undefined,
): string {
  const children: string[] = [];
  if (module) {
    children.push(
      element(elements, "generated-code", "CodeBlock", {
        code: module.generated.code,
        language: "typescript",
        filename: module.id,
      }),
    );
  }
  children.push(
    element(elements, "lookup-line", "TextInput", {
      value: { $bindState: "/lookupLine" },
      label: "Line",
    }),
  );
  children.push(
    element(elements, "lookup-column", "TextInput", {
      value: { $bindState: "/lookupColumn" },
      label: "Column",
    }),
  );
  children.push(
    element(
      elements,
      "lookup-button",
      "Button",
      { label: "Look up" },
      {
        on: {
          press: {
            action: "herdr:lookup",
            params: {
              moduleId: module?.id ?? "",
              target: "module",
              line: { $state: "/lookupLine" },
              column: { $state: "/lookupColumn" },
            },
          },
        },
      },
    ),
  );
  children.push(element(elements, "lookup-result", "Text", { text: lookupText(view) }));
  return element(
    elements,
    "panel-sourcemap",
    "Stack",
    { direction: "column", gap: 8 },
    { children },
  );
}

function diagnosticsPanel(elements: Elements, view: PanelView): string {
  const module = selectedModule(view);
  const source =
    view.loaded.state === "ready" && view.loaded.snapshot.diagnostics.length > 0
      ? view.loaded.snapshot.diagnostics
      : (module?.diagnostics ?? []);
  const rows = source.map((diagnostic) => ({
    rule: diagnostic.rule,
    file: diagnostic.file,
    line: diagnostic.line,
    column: diagnostic.column,
    message: diagnostic.message,
    nodeId: diagnostic.nodeId ?? "",
  }));
  return element(
    elements,
    "panel-diagnostics",
    "Stack",
    { direction: "column", gap: 8 },
    {
      children: [
        element(elements, "diagnostics-table", "DataTable", {
          columns: [
            { key: "rule", label: "Rule" },
            { key: "file", label: "File" },
            { key: "line", label: "Line" },
            { key: "column", label: "Column" },
            { key: "message", label: "Message" },
          ],
          rows,
        }),
      ],
    },
  );
}

export function inspectionSpec(view: PanelView): JsonRenderSpec {
  const elements: Elements = {};
  const module = selectedModule(view);
  const panels = [
    modulesPanel(elements, view),
    astPanel(elements, view, module),
    transformsPanel(elements, module),
    sourceMapPanel(elements, view, module),
    diagnosticsPanel(elements, view),
  ];
  element(elements, "banner", "Text", { text: bannerText(view), variant: "subheading" });
  element(
    elements,
    "tabs",
    "Tabs",
    {
      tabs: [
        { value: "modules", label: "Modules" },
        { value: "ast", label: "AST" },
        { value: "transforms", label: "Transforms" },
        { value: "sourcemap", label: "Source Map" },
        { value: "diagnostics", label: "Diagnostics" },
      ],
      defaultValue: "modules",
    },
    { children: panels },
  );
  element(
    elements,
    "root",
    "Stack",
    { direction: "column", gap: 12 },
    { children: ["banner", "tabs"] },
  );
  return {
    root: "root",
    elements,
    state: {
      lookupLine: "1",
      lookupColumn: "0",
      selectedModuleId: module?.id ?? "",
      selectedNodeId: view.nodeId === undefined ? "" : String(view.nodeId),
    },
  } as JsonRenderSpec;
}
