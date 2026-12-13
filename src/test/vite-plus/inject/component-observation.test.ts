import { afterEach, expect, test, vi } from "vite-plus/test";
import { MOD__HEADER_ID } from "@/settings/definitions/mod-ids";
import type { CoreRole } from "@/settings/definitions/core-mod-roles";
import { compileNativeJsx } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/compile";
import { getConsoleEntries } from "@/vite-plus/inject/observability/console-capture";
import { defineStyles, resolveStyles } from "@/app/runtime/styles";
import DebugOrca, {
  clearDevtoolsOverrides,
  debugComponentTree,
  devtoolsActions,
  observeComponent,
  observeNativeBuilder,
  setDevtoolsOverride,
} from "@/vite-plus/inject/entries/debug";

vi.hoisted(() => {
  vi.stubGlobal("__ORCA_COMPONENT_TREE_OPTIONS__", { sourceFiles: ["src/app/example.tsx"] });
});

debugComponentTree.setRecording(true);
const callSource = "src/app/example.tsx#L5:C3";
const definitionSource = "src/app/example.tsx#L1:C1";

class CaptureProbe extends DebugOrca {
  run(roleId: CoreRole, instanceId: number, render: () => unknown): unknown {
    return this.captureRender(roleId, instanceId, render as never);
  }
}

function recordingBuilder(): object {
  const builder: object = new Proxy(
    {},
    {
      get(_target, key) {
        if (key === "then" || typeof key === "symbol") return undefined;
        return () => builder;
      },
    },
  );
  return builder;
}

const widgetStyles = defineStyles("component-observation", {
  slots: { base: { padding: 4 } },
  variants: { size: { sm: { base: { height: 20 } }, md: { base: { height: 28 } } } },
  defaultVariants: { size: "md" },
});

function Widget(props: { id: string; size?: "sm" | "md"; ui?: { base?: { opacity?: number } } }) {
  resolveStyles(widgetStyles, { size: props.size }, props.ui);
  return observeNativeBuilder(recordingBuilder(), "div", callSource);
}

function renderWidget(instanceId: number, props: Record<string, unknown>, inner = false) {
  const probe = new CaptureProbe();
  try {
    probe.run(MOD__HEADER_ID, instanceId, () => {
      const component = inner
        ? (given: never) => observeComponent("Widget", definitionSource, Widget(given))
        : Widget;
      return observeComponent("Widget", callSource, component, props)(props);
    });
    return debugComponentTree
      .snapshot()
      .views.find((view) => view.runtimeInstanceId === instanceId);
  } finally {
    debugComponentTree.closeView(instanceId);
  }
}

afterEach(() => {
  clearDevtoolsOverrides();
});

test("a component call records its props, provenance and style layers on the builder", () => {
  const view = renderWidget(201, { id: "a", ui: { base: { opacity: 0.5 } } });
  expect(view?.jsxCallsites).toHaveLength(1);
  const { inspection } = view?.jsxCallsites[0] ?? {};
  expect(inspection?.provenance).toEqual({ id: "passed", ui: "ui", size: "default" });
  expect(inspection?.styles?.selection).toEqual({ size: "md" });
  expect(inspection?.styles?.slots.base?.layers).toEqual({
    padding: "component",
    height: "variant",
    opacity: "ui",
  });
});

test("a component marked both inside and at its call keeps only the call marker", () => {
  const view = renderWidget(202, { id: "b", size: "sm" }, true);
  expect(view?.jsxCallsites.map((site) => [site.sourceId, site.inspection?.provenance])).toEqual([
    [callSource, { id: "passed", size: "passed" }],
  ]);
});

test("a prop override reaches the component and its recorded props", () => {
  setDevtoolsOverride({ kind: "jsx", sourceId: callSource }, "size", "sm");
  const view = renderWidget(203, { id: "c" });
  const { inspection } = view?.jsxCallsites[0] ?? {};
  expect(inspection?.props).toMatchObject({ size: '"sm"' });
  expect(inspection?.styles?.selection).toEqual({ size: "sm" });
});

test("style resolutions outside a captured render are not recorded", () => {
  const result = Widget({ id: "d" });
  expect(result).toBeDefined();
  expect(debugComponentTree.snapshot().views.some((view) => view.runtimeInstanceId === 204)).toBe(
    false,
  );
});

test("the compiled debug call passes a single props object through the observer", () => {
  const { code } = compileNativeJsx("const el = <Widget id={makeId()} />;", "src/app/example.tsx", {
    profile: "debug",
    layout: false,
    arity: new Map(),
  });
  expect(code).toContain(
    '((__p) => observeComponent("Widget", "src/app/example.tsx#L1:C12", Widget, __p)(__p))({ id: makeId() })',
  );
});

test("opening an unobserved source reports to the console instead of running a command", () => {
  devtoolsActions.openInEditor("src/app/unknown.tsx#L1:C1");
  expect(getConsoleEntries().at(-1)).toMatchObject({ level: "error" });
  expect(getConsoleEntries().at(-1)?.text).toContain("Not an observed source location");
});

test("writing an unknown shared state key reports to the console", () => {
  devtoolsActions.setSharedState("component-observation.unknown", "1");
  expect(getConsoleEntries().at(-1)?.text).toContain("Unknown shared state key");
});
