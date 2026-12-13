import { mkdirSync, readFileSync, watch } from "node:fs";
import type { Plugin } from "vite-plus";
import {
  defineDockEntry,
  defineRpcFunction,
  type ViteDevToolsNodeContext,
} from "@vitejs/devtools-kit";
import { INSPECTION_LIMITS } from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/contract";
import {
  pruneRolldownSessions,
  readLatestSnapshot,
  resolveLookup,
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
        nodeId: state.view.nodeId ?? null,
      });
    },
  };
  void root;
  return state;
}

function registerRpc(ctx: ViteDevToolsNodeContext, root: string, state: PanelState): void {
  const rpc = ctx.rpc.register.bind(ctx.rpc) as (fn: unknown) => void;
  rpc(
    defineRpcFunction({
      name: "herdr:get-inspection",
      type: "query",
      handler: () => readLatestSnapshot(root),
    }),
  );
  rpc(
    defineRpcFunction({
      name: "herdr:select-module",
      type: "action",
      handler: (input: { id?: unknown }) => {
        const id = String(input?.id ?? "");
        state.render({
          ...state.view,
          loaded: readLatestSnapshot(root),
          moduleId: id || undefined,
        });
      },
    }),
  );
  rpc(
    defineRpcFunction({
      name: "herdr:select-node",
      type: "action",
      handler: (input: { id?: unknown }) => {
        const numeric = Number(input?.id);
        state.render({
          ...state.view,
          loaded: readLatestSnapshot(root),
          nodeId: Number.isInteger(numeric) ? numeric : undefined,
        });
      },
    }),
  );
  rpc(
    defineRpcFunction({
      name: "herdr:lookup",
      type: "action",
      handler: (input: LookupInput) => {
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
      },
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
