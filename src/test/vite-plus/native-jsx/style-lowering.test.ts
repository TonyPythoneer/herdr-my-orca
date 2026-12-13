import { describe, expect, test } from "vite-plus/test";
import { parseSync } from "vite-plus";
import { compileNativeJsx } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/compile";
import {
  lowerStyle,
  type StyleReader,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/style-lowering";
import { applyStyle, resolveStyles } from "@/app/runtime/styles";
import type { Style } from "@/app/runtime/style-properties";

const SETTINGS = `
export const BUTTON__WIDTH_PX = 99;
export const BUTTON__HEIGHT_PX = 30;
`;

const STYLES = `
import { defineStyles } from "@/app/runtime/styles";
import { BUTTON__HEIGHT_PX } from "@/settings/ui-settings/button";
export const buttonStyles = defineStyles("button", {
  slots: {
    base: {
      width: "full",
      paddingX: 8,
      radius: 6,
      background: "surface",
      hover: { background: "surface_hover" },
    },
    icon: { size: 16, color: "muted" },
  },
  variants: {
    variant: {
      solid: { base: { background: "accent" } },
      ghost: { base: { background: "clear" } },
    },
    size: {
      sm: { base: { height: 24 } },
      md: { base: { height: BUTTON__HEIGHT_PX } },
    },
  },
  compoundVariants: [{ variant: "solid", size: "sm", ui: { base: { radius: 4 } } }],
  defaultVariants: { variant: "ghost", size: "md" },
});
`;

const FILES: Record<string, string> = {
  "src/app/components/button.styles.ts": STYLES,
  "src/settings/ui-settings/button.ts": SETTINGS,
};

const reader: StyleReader = (file) =>
  FILES[file] === undefined ? undefined : { file, code: FILES[file] };

const source = (code: string) => ({
  file: "src/app/components/button.tsx",
  code,
  read: reader,
});

const PRELUDE = 'import { buttonStyles } from "./button.styles";\n';

describe("lowerStyle", () => {
  test.each([
    {
      name: "lowers a static slot",
      code: `${PRELUDE}const el = <div style={buttonStyles.slots.base} />;`,
      expected:
        ".w_full().px(8).rounded(6).bg(__theme.surface).hover((el) => el.bg(__theme.surface_hover))",
    },
    {
      name: "lowers a literal resolveStyles selection",
      code: `${PRELUDE}import { resolveStyles } from "@/app/runtime/styles";\nconst s = resolveStyles(buttonStyles, { variant: "solid", size: "sm" });\nconst el = <div style={s.base} />;`,
      expected:
        ".w_full().h(24).px(8).rounded(4).bg(__theme.accent).hover((el) => el.bg(__theme.surface_hover))",
    },
    {
      name: "resolves a ui-settings constant",
      code: `${PRELUDE}import { resolveStyles } from "@/app/runtime/styles";\nconst s = resolveStyles(buttonStyles, { variant: "ghost", size: "md" });\nconst el = <div style={s.base} />;`,
      expected:
        ".w_full().h(30).px(8).rounded(6).bg(__theme.clear).hover((el) => el.bg(__theme.surface_hover))",
    },
  ])("$name", ({ code, expected }) => {
    const expression = expressionOf(code);
    const lowered = lowerStyle(source(code), expression);
    expect(lowered).toEqual({ chain: expected });
  });

  test("emits an applicator for a dynamic selection", () => {
    const code = `${PRELUDE}import { resolveStyles } from "@/app/runtime/styles";\nconst s = resolveStyles(buttonStyles, { variant, size });\nconst el = <div style={s.base} />;`;
    const lowered = lowerStyle(source(code), expressionOf(code));
    expect("applicator" in lowered).toBe(true);
    if (!("applicator" in lowered)) return;
    expect(lowered.applicator.params).toEqual(["variant", "size"]);
    expect(lowered.applicator.code).toContain('if (variant === "solid")');
    expect(lowered.applicator.code).toContain('else if (size === "md")');
    expect(lowered.applicator.code).toContain(".h(30)");
  });

  test("emits a runtime application for dynamic()", () => {
    const code = `${PRELUDE}const el = <div style={dynamic(props.style)} />;`;
    expect(lowerStyle({ ...source(code), element: "builder" }, expressionOf(code))).toEqual({
      runtime: "applyStyle(builder, props.style, __theme)",
    });
  });

  test("emits a guarded runtime application when ui is passed", () => {
    const code = `${PRELUDE}import { resolveStyles } from "@/app/runtime/styles";\nconst s = resolveStyles(buttonStyles, { variant: "solid", size: "sm" }, props.ui);\nconst el = <div style={s.base} />;`;
    const lowered = lowerStyle({ ...source(code), element: "builder" }, expressionOf(code));
    expect("runtime" in lowered).toBe(true);
    if (!("runtime" in lowered)) return;
    expect(lowered.runtime).toContain("props.ui === undefined ? builder");
    expect(lowered.runtime).toContain(
      'applyStyle(builder, resolveStyles(buttonStyles, { variant: "solid", size: "sm" }, props.ui).base, __theme)',
    );
  });

  test.each([
    {
      name: "reports a computed key",
      code: `${PRELUDE}const el = <div style={buttonStyles.slots[name]} />;`,
      message: "computed",
    },
    {
      name: "reports a non-literal value that is not a ui-settings constant",
      code: `${PRELUDE}import { resolveStyles } from "@/app/runtime/styles";\nconst s = resolveStyles(buttonStyles, { variant: someValue(), size: "sm" });\nconst el = <div style={s.base} />;`,
      message: "selection values must be",
    },
    {
      name: "reports an unknown identifier",
      code: `${PRELUDE}const el = <div style={other.base} />;`,
      message: "is not a stylesheet",
    },
  ])("$name", ({ code, message }) => {
    const lowered = lowerStyle(source(code), expressionOf(code));
    expect("diagnostic" in lowered).toBe(true);
    if (!("diagnostic" in lowered)) return;
    expect(lowered.diagnostic).toContain(message);
    expect(lowered.diagnostic).toContain("dynamic(");
  });

  test("reports a spread inside a styles file", () => {
    FILES["src/app/components/spread.styles.ts"] =
      'import { defineStyles } from "@/app/runtime/styles";\nexport const spreadStyles = defineStyles("spread", { slots: { ...base } });\n';
    const code =
      'import { spreadStyles } from "./spread.styles";\nconst el = <div style={spreadStyles.slots.base} />;';
    const lowered = lowerStyle(source(code), expressionOf(code));
    delete FILES["src/app/components/spread.styles.ts"];
    expect("diagnostic" in lowered).toBe(true);
    if (!("diagnostic" in lowered)) return;
    expect(lowered.diagnostic).toContain("spreads are not supported");
  });
});

function expressionOf(code: string): unknown {
  const parsed = parseSync("src/app/components/button.tsx", code, {
    lang: "tsx",
    sourceType: "module",
  });
  const elements: unknown[] = [];
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }
    if (typeof node !== "object" || node === null) return;
    const value = node as Record<string, unknown>;
    if (value.type === "JSXAttribute" && (value.name as { name: string }).name === "style")
      elements.push((value.value as { expression: unknown }).expression);
    for (const [key, child] of Object.entries(value)) if (key !== "loc") walk(child);
  };
  walk(parsed.program);
  const expression = elements[0];
  if (!expression) throw new Error("style expression not found");
  return expression;
}

describe("compileNativeJsx style prop", () => {
  const compile = (code: string) =>
    compileNativeJsx(code, "src/app/components/button.tsx", {
      profile: "production",
      layout: false,
      arity: new Map(),
      readStyleFile: reader,
    });

  test("lowers a static slot and hoists one theme read", () => {
    const code = `${PRELUDE}const view = () => <div style={buttonStyles.slots.base} />;`;
    const result = compile(code);
    expect(result.diagnostics).toEqual([]);
    expect(result.code).toContain(
      ".w_full().px(8).rounded(6).bg(__theme.surface).hover((el) => el.bg(__theme.surface_hover))",
    );
    expect(result.code).not.toContain(".style(");
    expect(result.code.split("const __theme = __orcaTheme();").length - 1).toBe(1);
    expect(result.code).toContain('import { theme as __orcaTheme } from "herdr";');
  });

  test("hoists one theme read per function", () => {
    const code = `${PRELUDE}const view = () => <div style={buttonStyles.slots.base}><div style={buttonStyles.slots.icon} /></div>;`;
    const result = compile(code);
    expect(result.code.split("const __theme = __orcaTheme();").length - 1).toBe(1);
  });

  test("reports a computed key as style-static", () => {
    const code = `${PRELUDE}const view = () => <div style={buttonStyles.slots[name]} />;`;
    const result = compile(code);
    expect(result.diagnostics.map((diagnostic) => diagnostic.rule)).toEqual(["style-static"]);
    expect(result.diagnostics[0].message).toContain("dynamic(");
  });

  test("lowers a literal resolveStyles selection without runtime helpers", () => {
    const code = `${PRELUDE}import { resolveStyles } from "@/app/runtime/styles";\nconst s = resolveStyles(buttonStyles, { variant: "solid", size: "sm" });\nconst view = () => <div style={s.base} />;`;
    const result = compile(code);
    expect(result.code).toContain(".w_full().h(24).px(8).rounded(4)");
    expect(result.code).not.toContain("applyStyle(");
  });

  test("emits an applicator for a dynamic selection", () => {
    const code = `${PRELUDE}import { resolveStyles } from "@/app/runtime/styles";\nconst view = ({ variant, size }) => {\n  const s = resolveStyles(buttonStyles, { variant, size });\n  return <div style={s.base} />;\n};`;
    const result = compile(code);
    expect(result.code).toContain("function __style_base_");
    expect(result.code).toContain('if (variant === "solid")');
    expect(result.code).not.toContain("applyStyle(");
  });
});

type Log = [string, ...unknown[]][];

function recorder(log: Log): unknown {
  const target = {};
  return new Proxy(target, {
    get: (_target, property) => {
      const name = String(property);
      if (name === "hover")
        return (handler: (inner: unknown) => unknown) => {
          log.push(["hover"]);
          return handler(recorder(log));
        };
      return (...args: unknown[]) => {
        log.push([name, ...args]);
        return recorder(log);
      };
    },
  });
}

function theme(): Record<string, string> {
  return {
    surface: "#111111",
    surface_hover: "#222222",
    accent: "#333333",
    clear: "#00000000",
    muted: "#444444",
  };
}

describe("lowered chain equals applyStyle", () => {
  const styles = resolveStylesExport();
  const themeValues = theme();

  for (const variant of ["solid", "ghost"]) {
    for (const size of ["sm", "md"]) {
      const resolved = resolveStyles(styles, { variant, size });
      for (const [slot, style] of Object.entries(resolved)) {
        test(`matches ${slot} for ${variant}/${size}`, () => {
          const code = `${PRELUDE}import { resolveStyles } from "@/app/runtime/styles";\nconst s = resolveStyles(buttonStyles, { variant: "${variant}", size: "${size}" });\nconst el = <div style={s.${slot}} />;`;
          const lowered = lowerStyle(source(code), expressionOf(code));
          expect("chain" in lowered).toBe(true);
          if (!("chain" in lowered)) return;
          const loweredLog: Log = [];
          const applied = new Function("el", "__theme", `return el${lowered.chain}`);
          applied(recorder(loweredLog), themeValues);
          const appliedLog: Log = [];
          applyStyle(recorder(appliedLog) as never, style as Style, themeValues);
          expect(loweredLog).toEqual(appliedLog);
        });
      }
    }
  }

  test.each([
    { name: "changes only hover", ui: { base: { hover: { background: "accent" } } } },
    {
      name: "changes hover and a base property",
      ui: { base: { radius: 2, hover: { background: "muted" } } },
    },
  ])("matches a ui override that $name", ({ ui }) => {
    const code = `${PRELUDE}import { resolveStyles } from "@/app/runtime/styles";\nconst s = resolveStyles(buttonStyles, { variant: "solid", size: "sm" }, ui);\nconst el = <div style={s.base} />;`;
    const expected = resolveStyles(styles, { variant: "solid", size: "sm" }, ui as never).base;
    const appliedLog: Log = [];
    applyStyle(recorder(appliedLog) as never, expected as Style, themeValues);
    const lowered = lowerStyle({ ...source(code), element: "builder" }, expressionOf(code));
    if (!("runtime" in lowered)) throw new Error("expected a guarded runtime application");
    const runtimeLog: Log = [];
    const guarded = new Function(
      "builder",
      "buttonStyles",
      "resolveStyles",
      "applyStyle",
      "__theme",
      "ui",
      `return ${lowered.runtime}`,
    );
    guarded(recorder(runtimeLog), styles, resolveStyles, applyStyle, themeValues, ui);
    expect(runtimeLog).toEqual(appliedLog);
  });
});

function resolveStylesExport() {
  return {
    name: "button",
    slots: {
      base: {
        width: "full" as const,
        paddingX: 8,
        radius: 6 as const,
        background: "surface" as const,
        hover: { background: "surface_hover" as const },
      },
      icon: { size: 16 as const, color: "muted" as const },
    },
    variants: {
      variant: {
        solid: { base: { background: "accent" as const } },
        ghost: { base: { background: "clear" as const } },
      },
      size: { sm: { base: { height: 24 as const } }, md: { base: { height: 30 as const } } },
    },
    compoundVariants: [{ variant: "solid", size: "sm", ui: { base: { radius: 4 as const } } }],
    defaultVariants: { variant: "ghost", size: "md" },
  };
}
