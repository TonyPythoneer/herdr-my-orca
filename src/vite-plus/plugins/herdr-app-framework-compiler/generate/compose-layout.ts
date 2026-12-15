import {
  NodeTypes,
  type ElementNode,
  type SourceLocation,
  type TemplateChildNode,
} from "@vue/compiler-core";
import {
  APP_LAYOUT_TAG,
  APP_TAG,
  LAYOUT_NAME_PATTERN,
  SLOT_NAME_PATTERN,
  SLOT_TAG,
  SLOT_TEMPLATE_TAG,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/contracts/layout";
import { HerdrCompileError } from "@/vite-plus/plugins/herdr-app-framework-compiler/errors";
import {
  parseOxc,
  positionAt,
  type OxcNode,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/oxc";
import type { HerdrSfc } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/sfc";
import { readDirectives } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/template";
import { checkLayoutImports } from "@/vite-plus/plugins/herdr-app-framework-compiler/transform/layouts";

export type AppSelection = { name: string; element: ElementNode; file: string };
type LayoutDefinition = {
  name: string;
  root: ElementNode;
  slots: Map<string, ElementNode>;
};
type SlotProvider = { name: string; element: ElementNode; children: TemplateChildNode[] };

function failAt(file: string, loc: SourceLocation, text: string): never {
  throw new HerdrCompileError(file, loc.start.line, loc.start.column, text);
}

function locText(file: string, loc: SourceLocation): string {
  return `${file}:${loc.start.line}:${loc.start.column}`;
}

function rootElements(sfc: HerdrSfc): ElementNode[] {
  return sfc.template.children.filter(
    (child): child is ElementNode => child.type === NodeTypes.ELEMENT,
  );
}

function walkElements(nodes: readonly TemplateChildNode[], visit: (el: ElementNode) => void): void {
  for (const node of nodes) {
    if (node.type !== NodeTypes.ELEMENT) continue;
    visit(node);
    walkElements(node.children, visit);
  }
}

function elementsWithTag(sfc: HerdrSfc, tag: string): ElementNode[] {
  const found: ElementNode[] = [];
  walkElements(sfc.template.children, (el) => {
    if (el.tag === tag) found.push(el);
  });
  return found;
}

export function hasCompositionMarkers(sfc: HerdrSfc): boolean {
  return (
    elementsWithTag(sfc, APP_LAYOUT_TAG).length > 0 || elementsWithTag(sfc, SLOT_TAG).length > 0
  );
}

type StaticAttr = { value: string; loc: SourceLocation };

function staticAttribute(element: ElementNode, name: string): StaticAttr | undefined {
  const attr = element.props.find(
    (prop) => prop.type === NodeTypes.ATTRIBUTE && prop.name === name,
  );
  if (!attr || attr.type !== NodeTypes.ATTRIBUTE) return undefined;
  return { value: attr.value?.content ?? "", loc: attr.loc };
}

function readPatternName(
  file: string,
  element: ElementNode,
  attrName: string,
  pattern: RegExp,
  label: string,
): string {
  const attr = staticAttribute(element, attrName);
  if (!attr) {
    failAt(file, element.loc, `${label} needs a static ${attrName} attribute`);
  }
  if (!pattern.test(attr!.value)) {
    failAt(
      file,
      attr!.loc,
      `invalid ${label} name "${attr!.value}" (use lowercase letters, digits and hyphens, starting with a letter)`,
    );
  }
  return attr!.value;
}

function readLayoutDefinition(layout: HerdrSfc): LayoutDefinition {
  const roots = rootElements(layout);
  const declared = elementsWithTag(layout, APP_LAYOUT_TAG);
  if (declared.length === 0) {
    const at = roots[0] ?? null;
    if (at) {
      failAt(layout.file, at.loc, `layout root must be <${APP_LAYOUT_TAG} name="...">`);
    }
    throw new HerdrCompileError(
      layout.file,
      1,
      1,
      `layout root must be <${APP_LAYOUT_TAG} name="...">`,
    );
  }
  const root = declared[0]!;
  if (roots.length !== 1 || roots[0] !== root) {
    failAt(
      layout.file,
      root.loc,
      `<${APP_LAYOUT_TAG}> must be the only root element of the layout`,
    );
  }
  const nested = declared.slice(1);
  if (nested.length > 0) {
    failAt(
      layout.file,
      nested[0]!.loc,
      `<${APP_LAYOUT_TAG}> must be the layout root, not nested inside it`,
    );
  }
  const name = readPatternName(layout.file, root, "name", LAYOUT_NAME_PATTERN, "layout");
  const slots = new Map<string, ElementNode>();
  walkElements(root.children, (el) => {
    if (el.tag !== SLOT_TAG) return;
    const slotName = readPatternName(layout.file, el, "name", SLOT_NAME_PATTERN, "slot");
    const seen = slots.get(slotName);
    if (seen) {
      failAt(
        layout.file,
        el.loc,
        `duplicate slot "${slotName}" in layout "${name}" (first declared at ${locText(layout.file, seen.loc)})`,
      );
    }
    const fallback = el.children.some(
      (child) =>
        child.type === NodeTypes.ELEMENT ||
        child.type === NodeTypes.INTERPOLATION ||
        (child.type === NodeTypes.TEXT && child.content.trim() !== ""),
    );
    if (fallback) {
      failAt(layout.file, el.loc, `slot "${slotName}" must not have fallback content`);
    }
    slots.set(slotName, el);
  });
  return { name, root, slots };
}

export function appSelection(sfc: HerdrSfc): AppSelection | undefined {
  const apps = elementsWithTag(sfc, APP_TAG);
  if (apps.length === 0) return undefined;
  if (apps.length > 1) {
    failAt(sfc.file, apps[1]!.loc, `only one <${APP_TAG}> element is allowed in the App Entry`);
  }
  const element = apps[0]!;
  const roots = rootElements(sfc);
  if (roots.length !== 1 || roots[0] !== element) {
    failAt(sfc.file, element.loc, `<${APP_TAG}> must be the only root element of the App Entry`);
  }
  const name = readPatternName(sfc.file, element, "layout", LAYOUT_NAME_PATTERN, "layout");
  return { name, element, file: sfc.file };
}

function readProviders(app: HerdrSfc, selection: AppSelection): Map<string, SlotProvider> {
  const providers = new Map<string, SlotProvider>();
  for (const child of selection.element.children) {
    if (child.type !== NodeTypes.ELEMENT || child.tag !== SLOT_TEMPLATE_TAG) continue;
    const slot = readDirectives(child, app.file).find((d) => d.kind === "slot");
    if (!slot || slot.kind !== "slot") {
      failAt(
        app.file,
        child.loc,
        `template provider in <${APP_TAG}> needs a slot name (for example <template #header>)`,
      );
    }
    const name = slot!.name;
    if (!SLOT_NAME_PATTERN.test(name)) {
      failAt(
        app.file,
        slot!.loc,
        `invalid slot provider name "${name}" (use lowercase letters, digits and hyphens, starting with a letter)`,
      );
    }
    const seen = providers.get(name);
    if (seen) {
      failAt(
        app.file,
        child.loc,
        `duplicate provider for slot "${name}" (first provided at ${locText(app.file, seen.element.loc)})`,
      );
    }
    const hasContent = child.children.some((c) => c.type === NodeTypes.ELEMENT);
    if (!hasContent) {
      failAt(app.file, child.loc, `provider for slot "${name}" is empty`);
    }
    walkElements(child.children, (el) => {
      if (el.tag === SLOT_TAG || el.tag === APP_LAYOUT_TAG) {
        failAt(
          app.file,
          el.loc,
          `<${el.tag}> belongs in the layout file, not inside slot provider "${name}"`,
        );
      }
    });
    providers.set(name, { name, element: child, children: child.children });
  }
  walkElements(selection.element.children, (el) => {
    if (el === selection.element) return;
    if (el.tag === SLOT_TAG) {
      failAt(app.file, el.loc, `<${SLOT_TAG}> belongs in the layout file, not in the App Entry`);
    }
    if (el.tag === APP_LAYOUT_TAG) {
      failAt(
        app.file,
        el.loc,
        `<${APP_LAYOUT_TAG}> belongs in the layout file, not in the App Entry`,
      );
    }
  });
  return providers;
}

function validateProviders(
  layout: HerdrSfc,
  definition: LayoutDefinition,
  app: HerdrSfc,
  selection: AppSelection,
  providers: ReadonlyMap<string, SlotProvider>,
): void {
  const declared = [...definition.slots.keys()].join(", ");
  for (const provider of providers.values()) {
    if (!definition.slots.has(provider.name)) {
      failAt(
        app.file,
        provider.element.loc,
        `unknown slot "${provider.name}" for layout "${definition.name}" (declared at ${locText(layout.file, definition.root.loc)}: ${declared})`,
      );
    }
  }
  for (const [name, slot] of definition.slots) {
    if (!providers.has(name)) {
      failAt(
        layout.file,
        slot.loc,
        `slot "${name}" of layout "${definition.name}" is not provided by <${APP_TAG}> (selected at ${locText(app.file, selection.element.loc)})`,
      );
    }
  }
}

function composeChildren(
  nodes: readonly TemplateChildNode[],
  providers: ReadonlyMap<string, SlotProvider>,
): TemplateChildNode[] {
  const out: TemplateChildNode[] = [];
  for (const node of nodes) {
    if (node.type !== NodeTypes.ELEMENT) {
      out.push(node);
      continue;
    }
    if (node.tag === SLOT_TAG) {
      const name = staticAttribute(node, "name")?.value ?? "";
      const provider = providers.get(name);
      if (provider) out.push(...provider.children);
      continue;
    }
    out.push({ ...node, children: composeChildren(node.children, providers) });
  }
  return out;
}

function scriptPosition(sfc: HerdrSfc, offset: number): { line: number; column: number } {
  if (!sfc.script) return { line: 1, column: 1 };
  const pos = positionAt(sfc.script.content, offset);
  return { line: sfc.script.line + pos.line - 1, column: pos.column + 1 };
}

function failScript(sfc: HerdrSfc, offset: number, text: string): never {
  const at = scriptPosition(sfc, offset);
  throw new HerdrCompileError(sfc.file, at.line, at.column, text);
}

function importedName(spec: OxcNode, local: string): string {
  if (spec.type === "ImportNamespaceSpecifier") return "*";
  if (spec.type === "ImportDefaultSpecifier") return "default";
  if (spec.type !== "ImportSpecifier") return local;
  const name = spec.imported as { name?: unknown; value?: unknown } | undefined;
  if (typeof name?.name === "string") return name.name;
  if (typeof name?.value === "string") return name.value;
  return local;
}

function importSpecifiers(
  statement: OxcNode,
): Array<{ local: string; specifier: string; imported: string }> {
  const source = (statement.source as { value?: unknown } | undefined)?.value;
  if (typeof source !== "string") return [];
  const records: Array<{ local: string; specifier: string; imported: string }> = [];
  for (const spec of (statement.specifiers as OxcNode[] | undefined) ?? []) {
    const local = (spec.local as { name?: unknown } | undefined)?.name;
    if (typeof local !== "string") continue;
    records.push({ local, specifier: source, imported: importedName(spec, local) });
  }
  return records;
}

type ImportBinding = {
  local: string;
  specifier: string;
  imported: string;
  at: string;
};

function isLayoutAllowedImport(specifier: string, file: string): boolean {
  if (specifier === "@/settings" || specifier.startsWith("@/settings/")) return true;
  if (specifier === "@/config" || specifier.startsWith("@/config/")) return true;
  if (!specifier.startsWith(".")) return false;
  const segments = file.split("/").slice(0, -1);
  for (const part of specifier.split("/")) {
    if (part === "." || part === "") continue;
    if (part === "..") segments.pop();
    else segments.push(part);
  }
  const path = segments.join("/");
  return path.startsWith("src/settings/") || path.startsWith("src/config/");
}

function collectImports(
  sfc: HerdrSfc,
  seen: Map<string, ImportBinding>,
  lines: string[],
  keep?: (specifier: string, file: string) => boolean,
): void {
  if (!sfc.script) return;
  const parsed = parseOxc(sfc.script.content);
  if (parsed.errors.length > 0) throw new Error(parsed.errors[0]!.message);
  const body = (parsed.program.body as OxcNode[] | undefined) ?? [];
  for (const statement of body) {
    if (statement.type !== "ImportDeclaration") continue;
    for (const spec of importSpecifiers(statement)) {
      if (keep && !keep(spec.specifier, sfc.file)) continue;
      const prior = seen.get(spec.local);
      if (prior) {
        if (prior.specifier === spec.specifier && prior.imported === spec.imported) continue;
        const at = scriptPosition(sfc, statement.start);
        throw new HerdrCompileError(
          sfc.file,
          at.line,
          at.column,
          `import "${spec.local}" conflicts with ${prior.at} (both bind "${spec.local}")`,
        );
      }
      const at = scriptPosition(sfc, statement.start);
      seen.set(spec.local, { ...spec, at: `${sfc.file}:${at.line}:${at.column}` });
      lines.push(renderImport(spec));
    }
  }
}

function renderImport(spec: { local: string; specifier: string; imported: string }): string {
  if (spec.imported === "*")
    return `import * as ${spec.local} from ${JSON.stringify(spec.specifier)};`;
  if (spec.imported === "default")
    return `import ${spec.local} from ${JSON.stringify(spec.specifier)};`;
  const inner = spec.imported === spec.local ? spec.local : `${spec.imported} as ${spec.local}`;
  return `import { ${inner} } from ${JSON.stringify(spec.specifier)};`;
}

function mergeScripts(layout: HerdrSfc, app: HerdrSfc): HerdrSfc["script"] {
  if (app.script) {
    const parsed = parseOxc(app.script.content);
    if (parsed.errors.length > 0) throw new Error(parsed.errors[0]!.message);
    const body = (parsed.program.body as OxcNode[] | undefined) ?? [];
    for (const statement of body) {
      if (statement.type !== "ImportDeclaration") {
        failScript(
          app,
          statement.start,
          "only imports are allowed in the App Entry script when it provides layout slots",
        );
      }
    }
  }
  const seen = new Map<string, ImportBinding>();
  const lines: string[] = [];
  collectImports(layout, seen, lines);
  collectImports(app, seen, lines, isLayoutAllowedImport);
  let extra: string[] = [];
  if (layout.script) {
    const parsed = parseOxc(layout.script.content);
    const body = (parsed.program.body as OxcNode[] | undefined) ?? [];
    extra = body
      .filter((s) => s.type !== "ImportDeclaration")
      .map((s) => layout.script!.content.slice(s.start, s.end));
  }
  const content = [...lines, ...extra].join("\n");
  return content ? { content, line: 1 } : null;
}

export function composeLayout(app: HerdrSfc, layout: HerdrSfc): HerdrSfc {
  const definition = readLayoutDefinition(layout);
  const selection = appSelection(app);
  if (!selection) {
    failAt(
      layout.file,
      definition.root.loc,
      `layout "${definition.name}" is not selected by an <${APP_TAG} layout="..."> element in the App Entry`,
    );
  }
  if (selection!.name !== definition.name) {
    failAt(
      app.file,
      selection!.element.loc,
      `<${APP_TAG}> selects layout "${selection!.name}" but ${locText(layout.file, definition.root.loc)} declares layout "${definition.name}"`,
    );
  }
  checkLayoutImports(layout);
  const providers = readProviders(app, selection!);
  validateProviders(layout, definition, app, selection!, providers);
  const script = mergeScripts(layout, app);
  const root: ElementNode = {
    ...definition.root,
    children: composeChildren(definition.root.children, providers),
  };
  return {
    file: layout.file,
    name: layout.name,
    template: { ...layout.template, children: [root] },
    script,
  };
}
