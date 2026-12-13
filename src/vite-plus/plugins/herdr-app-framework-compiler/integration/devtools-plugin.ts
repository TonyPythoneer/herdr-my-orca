import { mkdirSync, readFileSync, watch } from "node:fs";
import type { Plugin } from "vite-plus";
import {
  defineDockEntry,
  defineRpcFunction,
  type ViteDevToolsNodeContext,
} from "@vitejs/devtools-kit";
import { INSPECTION_LIMITS } from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/contract";
import {
  appBridgeDir,
  highlightSourceId,
  pruneRolldownSessions,
  readLatestSnapshot,
  resolveLookup,
  sourceIdForNode,
  type LookupInput,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/integration/devtools-data";
import {
  inspectionSpec,
  type PanelView,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/integration/devtools-panels";
import { snapshotPaths } from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/snapshot-writer";

type PanelUi = ReturnType<ViteDevToolsNodeContext["createJsonRenderer"]>;

function readBundleMap(file: string): ReturnType<typeof JSON.parse> {
  return JSON.parse(readFileSync(file, "utf8")) as ReturnType<typeof JSON.parse>;
}

function registerDock(ctx: ViteDevToolsNodeContext, ui: PanelUi): void {
  ctx.docks.register(
    defineDockEntry({
      id: "herdr-compiler",
      title: "HERDR Compiler",
      icon: "ph:bug-duotone",
      type: "json-render",
      view: ui.view,
    } as Parameters<typeof defineDockEntry>[0]),
  );
}

type PanelState = {
  view: PanelView;
  render: (next: PanelView) => void;
};

function makeRender(ui: PanelUi, initial: PanelView, root: string): PanelState {
  const state: PanelState = {
    view: initial,
    render(next: PanelView): void {
      state.view = next;
      ui.updateSpec(inspectionSpec(state.view));
      ui.updateState({
        selectedModuleId: state.view.moduleId ?? "",
        selectedNodeId: state.view.nodeId === undefined ? "" : String(state.view.nodeId),
      });
    },
  };
  void root;
  return state;
}

function selectModule(state: PanelState, root: string, id: string): void {
  state.render({
    ...state.view,
    loaded: readLatestSnapshot(root),
    moduleId: id || undefined,
  });
}

function selectNode(state: PanelState, root: string, raw: unknown): void {
  const numeric = Number(raw);
  const nodeId =
    Number.isInteger(numeric) && raw !== "" && raw !== null && raw !== undefined
      ? numeric
      : undefined;
  const loaded = readLatestSnapshot(root);
  state.render({ ...state.view, loaded, nodeId });
  try {
    highlightSourceId(appBridgeDir(), sourceIdForNode(loaded, state.view.moduleId, nodeId));
  } catch {
    // panel state already updated; bridge is best effort
  }
}

function lookupPosition(state: PanelState, root: string, input: LookupInput): void {
  const loaded = readLatestSnapshot(root);
  let lookup: PanelView["lookup"];
  try {
    lookup = resolveLookup(loaded, input, readBundleMap);
  } catch (error) {
    lookup = {
      ok: false,
      message: error instanceof Error ? error.message : String(error),
    };
  }
  state.render({ ...state.view, loaded, lookup });
}

function registerRpc(ctx: ViteDevToolsNodeContext, root: string, state: PanelState): void {
  const rpc = ctx.rpc.register.bind(ctx.rpc) as (fn: unknown) => void;
  rpc(
    defineRpcFunction({
      name: "herdr:get-inspection",
      type: "query",
      setup: () => ({ handler: () => readLatestSnapshot(root) }),
    }),
  );
  rpc(
    defineRpcFunction({
      name: "herdr:select-module",
      type: "action",
      setup: () => ({
        handler: (input: { id?: unknown }) => selectModule(state, root, String(input?.id ?? "")),
      }),
    }),
  );
  rpc(
    defineRpcFunction({
      name: "herdr:select-node",
      type: "action",
      setup: () => ({
        handler: (input: { id?: unknown }) => selectNode(state, root, input?.id),
      }),
    }),
  );
  rpc(
    defineRpcFunction({
      name: "herdr:lookup",
      type: "action",
      setup: () => ({
        handler: (input: LookupInput) => lookupPosition(state, root, input),
      }),
    }),
  );
}

function setupDevtools(root: string, ctx: ViteDevToolsNodeContext): void {
  const paths = snapshotPaths(root);
  mkdirSync(paths.dir, { recursive: true });
  pruneRolldownSessions(root, INSPECTION_LIMITS.rolldownSessions);
  const initial: PanelView = { loaded: readLatestSnapshot(root) };
  const ui = ctx.createJsonRenderer(inspectionSpec(initial));
  registerDock(ctx, ui);
  const state = makeRender(ui, initial, root);
  registerRpc(ctx, root, state);
  watch(paths.dir, { recursive: true }, () => {
    state.render({ ...state.view, loaded: readLatestSnapshot(root) });
  });
}

export function herdrDevtools(options: { root: string }): Plugin {
  const { root } = options;
  return {
    name: "orca:herdr-devtools",
    devtools: {
      setup(ctx: ViteDevToolsNodeContext): void {
        setupDevtools(root, ctx);
      },
    },
  };
}
