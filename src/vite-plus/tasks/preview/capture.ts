import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { ORCA_LAYOUT } from "../../../config/layouts/orca.js";
import {
  acceptHostCalls,
  hiddenBlocks,
  PREVIEW_THEME,
  PREVIEW_VIEWPORT,
  previewContext,
  resetFixture,
  takeEffects,
  type HostEffect,
  type OverlayRequest,
} from "./host.js";
import { layoutTree, measureWidth, type Box, type Laid } from "./layout.js";
import { setEntityRenderer, toNode, type RecordedEvent, type RecordedNode } from "./record.js";

type LayoutDef = {
  id: string;
  type?: string;
  size?: { px?: number; weight?: number };
  min?: number;
  children?: LayoutDef[];
  floating?: LayoutDef[];
  active?: string;
  content?: {
    mod?: string;
    props?: unknown;
    tab?: string;
    pane?: { header?: { content?: { mod?: string }; height?: number } };
  };
};

type Slot = { def: LayoutDef; box: Box };

export type PreviewEntry = {
  id: string;
  group: "app" | "panel" | "surface";
  title: string;
  mod: string | null;
  source: string | null;
  parent: string | null;
  opener: { symbol: string; event: string; target: string } | null;
  frame: Laid;
  status: "complete" | "partial" | "failed";
  limits: string[];
};

type Mounted = { mod: string; root: RecordedNode | null; cx: unknown; limits: string[] };
type Opened = { request: OverlayRequest; opener: RecordedNode; event: RecordedEvent };

const ROOT_LAYOUT = ORCA_LAYOUT as unknown as LayoutDef;
const MAIN_STACK = "main-content";
const NATIVE_TERMINAL_LIMIT = "host terminal content is native-only";
const DISPATCHED = new Set([
  "on_click",
  "on_mouse_down",
  "on_mouse_up",
  "on_mouse_move",
  "on_hover",
]);
const SETTLE_MS = 120;

const delay = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

const syntheticNode = (
  kind: string,
  symbol: string,
  file: string | null,
  children: RecordedNode[] = [],
  text?: string,
): RecordedNode => ({
  kind,
  args: [],
  styles: [],
  states: {},
  children,
  events: [],
  text,
  owner: { file: file ?? "src/config/layouts/orca.ts", symbol, chain: [symbol] },
});

export function modSources(root: string): Map<string, string> {
  const { entries } = JSON.parse(readFileSync(join(root, "src/build-entries.json"), "utf8")) as {
    entries: { source: string; output: string }[];
  };
  return new Map(
    entries
      .filter((entry) => /^mods\/[^/]+\/main\.js$/.test(entry.output))
      .map((entry) => [entry.output.split("/")[1], entry.source]),
  );
}

function resolveSlots(
  def: LayoutDef,
  box: Box,
  active: Record<string, string>,
  slots: Slot[],
): void {
  if (def.type === "stack") {
    const chosen =
      def.children?.find((child) => child.id === (active[def.id] ?? def.active)) ??
      def.children?.[0];
    if (chosen) resolveSlots(chosen, box, active, slots);
    return;
  }
  if (def.content) {
    slots.push({ def, box });
    return;
  }
  const hidden = hiddenBlocks(active);
  const children = (def.children ?? []).filter((child) => !hidden.has(child.id));
  const horizontal = def.type === "row";
  const total = horizontal ? box.w : box.h;
  const fixed = children.reduce((sum, child) => sum + (child.size?.px ?? 0), 0);
  const weights = children.reduce(
    (sum, child) => sum + (child.size?.px ? 0 : (child.size?.weight ?? 1)),
    0,
  );
  let offset = 0;
  for (const child of children) {
    const share =
      child.size?.px ??
      Math.max(child.min ?? 0, ((total - fixed) * (child.size?.weight ?? 1)) / (weights || 1));
    const childBox = horizontal
      ? { x: box.x + offset, y: box.y, w: share, h: box.h }
      : { x: box.x, y: box.y + offset, w: box.w, h: share };
    offset += share;
    resolveSlots(child, childBox, active, slots);
  }
}

function stackParents(def: LayoutDef, parents = new Map<string, string>()): Map<string, string> {
  for (const child of def.children ?? []) {
    if (def.type === "stack") parents.set(child.id, def.id);
    stackParents(child, parents);
  }
  return parents;
}

function activeFor(slotId: string): Record<string, string> {
  const parents = stackParents(ROOT_LAYOUT);
  const active: Record<string, string> = {};
  let id: string | undefined = slotId;
  while (id) {
    const parent = parents.get(id);
    if (parent) active[parent] = id;
    id = parent;
  }
  return active;
}

async function settle(pending: Promise<unknown>[]): Promise<void> {
  for (let round = 0; round < 4 && pending.length; round++) {
    const batch = pending.splice(0).map((job) => job.catch(() => undefined));
    await Promise.race([Promise.all(batch), delay(SETTLE_MS)]);
  }
}

function errorText(error: unknown): string {
  const message = (error instanceof Error ? error.message : String(error))
    .split("\n")[0]
    .slice(0, 160);
  const frame =
    error instanceof Error
      ? error.stack
          ?.split("\n")
          .find((line) => line.includes("/src/") && !line.includes("/tasks/preview/"))
      : undefined;
  const where = frame?.match(/(src\/[^:)]+:\d+)/)?.[1];
  return where ? `${message} (${where})` : message;
}

export class PreviewCapture {
  readonly sources: Map<string, string>;
  private readonly root: string;

  constructor(root: string) {
    this.root = root;
    this.sources = modSources(root);
  }

  async mount(
    mod: string,
    props: unknown,
    active: Record<string, string>,
    shared?: Map<string, unknown>,
  ): Promise<Mounted> {
    resetFixture(props, active, shared);
    const source = this.sources.get(mod);
    if (!source)
      return {
        mod,
        root: null,
        cx: null,
        limits: [`${mod} has no source entry in src/build-entries.json`],
      };
    const limits: string[] = [];
    const pending: Promise<unknown>[] = [];
    let cx: unknown = null;
    const instantiate = (Class: new () => object, viewProps: unknown): object => {
      const view = new Class() as { init?: (p: unknown, c: unknown) => unknown };
      try {
        const started = view.init?.(viewProps ?? {}, cx);
        if (started instanceof Promise) pending.push(started);
      } catch (error) {
        limits.push(`init: ${errorText(error)}`);
      }
      return view;
    };
    cx = previewContext(pending, instantiate);
    setEntityRenderer((instance) =>
      (instance as { render?: (c: unknown) => unknown }).render?.(cx),
    );
    try {
      const module = (await import(pathToFileURL(join(this.root, source)).href)) as {
        default: new () => object;
      };
      acceptHostCalls(true);
      const view = instantiate(module.default, props) as { render(c: unknown): unknown };
      await settle(pending);
      acceptHostCalls(false);
      const nodes = toNode(view.render(cx));
      const root = nodes.length === 1 ? nodes[0] : syntheticNode("div", mod, source, nodes);
      return { mod, root, cx, limits };
    } catch (error) {
      return { mod, root: null, cx, limits: [...limits, `render: ${errorText(error)}`] };
    }
  }

  async dispatch(root: RecordedNode, cx: unknown): Promise<Opened[]> {
    const opened: Opened[] = [];
    const stack = [root];
    while (stack.length) {
      const node = stack.shift() as RecordedNode;
      stack.push(...node.children);
      for (const event of node.events) {
        if (!DISPATCHED.has(event.name)) continue;
        takeEffects();
        try {
          acceptHostCalls(true);
          const result = event.handler(...eventArgs(event), cx);
          if (result instanceof Promise)
            await Promise.race([result.catch(() => undefined), delay(40)]);
          acceptHostCalls(false);
        } catch (error) {
          acceptHostCalls(false);
          event.observed = [`throws: ${errorText(error)}`];
          continue;
        }
        const { effects, overlays } = takeEffects();
        event.observed = summarizeEffects(effects);
        for (const request of overlays)
          if (request?.mod) opened.push({ request, opener: node, event });
      }
    }
    return opened;
  }

  wrapSlot(def: LayoutDef, mounted: Mounted | null, box: Box): Laid {
    const mod = def.content?.mod ?? null;
    const file = mod ? (this.sources.get(mod) ?? null) : null;
    const slotNode = syntheticNode("slot", mod ? `${def.id} · ${mod}` : def.id, file);
    const slot = layoutTree(slotNode, box, PREVIEW_THEME.foreground);
    if (def.content?.pane) return this.terminalSlot(def, slot, mounted, box);
    if (mounted?.root) {
      slotNode.children.push(mounted.root);
      slot.children.push(layoutTree(mounted.root, box, PREVIEW_THEME.foreground));
    }
    return slot;
  }

  private terminalSlot(def: LayoutDef, slot: Laid, header: Mounted | null, box: Box): Laid {
    const headerHeight = def.content?.pane?.header?.height ?? 32;
    if (header?.root) {
      slot.node.children.push(header.root);
      slot.children.push(
        layoutTree(header.root, { ...box, h: headerHeight }, PREVIEW_THEME.foreground),
      );
    }
    const terminal = syntheticNode(
      "native",
      "host terminal",
      "src/config/layouts/orca.ts",
      [],
      "Host terminal · native-only, not captured",
    );
    slot.node.children.push(terminal);
    slot.children.push(
      layoutTree(
        terminal,
        { x: box.x, y: box.y + headerHeight, w: box.w, h: box.h - headerHeight },
        PREVIEW_THEME.muted,
      ),
    );
    return slot;
  }

  slotMod(def: LayoutDef): { mod: string; props: unknown } | null {
    const mod = def.content?.mod ?? def.content?.pane?.header?.content?.mod;
    return mod ? { mod, props: def.content?.props ?? {} } : null;
  }

  appSlots(active: Record<string, string>): Slot[] {
    const slots: Slot[] = [];
    resolveSlots(
      ROOT_LAYOUT,
      { x: 0, y: 0, ...{ w: PREVIEW_VIEWPORT.width, h: PREVIEW_VIEWPORT.height } },
      active,
      slots,
    );
    return slots;
  }

  async appEntry(page: LayoutDef): Promise<PreviewEntry> {
    const active = { [MAIN_STACK]: page.id };
    const appNode = syntheticNode("app", "application", "src/config/layouts/orca.ts");
    const limits: string[] = [];
    const children: Laid[] = [];
    const shared = new Map<string, unknown>();
    const slots = this.appSlots(active);
    for (const { def } of slots) {
      const target = this.slotMod(def);
      if (target) await this.mount(target.mod, target.props, active, shared);
    }
    for (const { def, box } of slots) {
      const target = this.slotMod(def);
      const mounted = target ? await this.mount(target.mod, target.props, active, shared) : null;
      for (const limit of mounted?.limits ?? []) limits.push(`${def.id}: ${limit}`);
      if (def.content?.pane) limits.push(`${def.id}: ${NATIVE_TERMINAL_LIMIT}`);
      const slot = this.wrapSlot(def, mounted, box);
      appNode.children.push(slot.node);
      children.push(slot);
    }
    const frame = layoutTree(
      appNode,
      { x: 0, y: 0, w: PREVIEW_VIEWPORT.width, h: PREVIEW_VIEWPORT.height },
      PREVIEW_THEME.foreground,
    );
    frame.children = children;
    frame.style.bg = PREVIEW_THEME.canvas;
    return {
      id: `app/${page.id}`,
      group: "app",
      title: `App · ${page.id}`,
      mod: null,
      source: "src/config/layouts/orca.ts",
      parent: null,
      opener: null,
      frame,
      status: limits.length ? "partial" : "complete",
      limits,
    };
  }

  async panelEntries(): Promise<{ entries: PreviewEntry[]; surfaces: PreviewEntry[] }> {
    const entries: PreviewEntry[] = [];
    const surfaces: PreviewEntry[] = [];
    const seen = new Set<string>();
    for (const def of panelDefs(ROOT_LAYOUT)) {
      const active = activeFor(def.id);
      const slot = this.appSlots(active).find((item) => item.def.id === def.id);
      const target = this.slotMod(def);
      if (!target) continue;
      const mounted = await this.mount(target.mod, target.props, active);
      const box = slot ? { x: 0, y: 0, w: slot.box.w, h: slot.box.h } : this.floatingBox(mounted);
      const frame = this.wrapSlot(def, mounted, box);
      const id = `panels/${def.id}`;
      entries.push({
        id,
        group: "panel",
        title: def.id,
        mod: target.mod,
        source: this.sources.get(target.mod) ?? null,
        parent: null,
        opener: null,
        frame,
        status: !mounted.root
          ? "failed"
          : mounted.limits.length || def.content?.pane
            ? "partial"
            : "complete",
        limits: [...mounted.limits, ...(def.content?.pane ? [NATIVE_TERMINAL_LIMIT] : [])],
      });
      if (mounted.root) surfaces.push(...(await this.surfacesFrom(mounted, id, active, seen, 0)));
    }
    return { entries, surfaces };
  }

  private floatingBox(mounted: Mounted): Box {
    const w = mounted.root
      ? Math.min(PREVIEW_VIEWPORT.width, Math.max(120, measureWidth(mounted.root)))
      : 320;
    const height = mounted.root
      ? layoutTree(mounted.root, { x: 0, y: 0, w, h: 0 }, PREVIEW_THEME.foreground, true).box.h
      : 120;
    return { x: 0, y: 0, w, h: Math.max(40, Math.min(height, PREVIEW_VIEWPORT.height)) };
  }

  private async surfacesFrom(
    mounted: Mounted,
    parent: string,
    active: Record<string, string>,
    seen: Set<string>,
    depth: number,
  ): Promise<PreviewEntry[]> {
    if (!mounted.root || depth > 1) return [];
    const opened = await this.dispatch(mounted.root, mounted.cx);
    const result: PreviewEntry[] = [];
    for (const { request, opener, event } of opened) {
      const symbol = opener.owner?.symbol ?? mounted.mod;
      const key = `${request.mod}--${symbol}--${event.name}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const surface = await this.mount(request.mod, request.props ?? {}, active);
      const width =
        typeof request.width === "number"
          ? request.width
          : surface.root
            ? Math.min(720, measureWidth(surface.root))
            : 320;
      const frame = surface.root
        ? layoutTree(surface.root, { x: 0, y: 0, w: width, h: 0 }, PREVIEW_THEME.foreground, true)
        : layoutTree(
            syntheticNode("native", request.mod, null, [], `${request.mod} did not render`),
            { x: 0, y: 0, w: width, h: 60 },
            PREVIEW_THEME.muted,
          );
      const id = `surfaces/${key.replace(/[^a-zA-Z0-9-]+/g, "-")}`;
      result.push({
        id,
        group: "surface",
        title: `${request.mod} ← ${symbol}`,
        mod: request.mod,
        source: this.sources.get(request.mod) ?? null,
        parent,
        opener: {
          symbol,
          event: event.name + (event.detail.length ? `(${event.detail.join(", ")})` : ""),
          target: event.target,
        },
        frame,
        status: !surface.root ? "failed" : surface.limits.length ? "partial" : "complete",
        limits: [
          `opened as ${request.kind ?? "overlay"}; anchor position is not captured`,
          ...surface.limits,
        ],
      });
      result.push(...(await this.surfacesFrom(surface, id, active, seen, depth + 1)));
    }
    return result;
  }

  mainPages(): LayoutDef[] {
    const find = (def: LayoutDef): LayoutDef | null =>
      def.id === MAIN_STACK ? def : ((def.children ?? []).map(find).find(Boolean) ?? null);
    return find(ROOT_LAYOUT)?.children ?? [];
  }
}

function panelDefs(def: LayoutDef, result: LayoutDef[] = []): LayoutDef[] {
  if (def.content) result.push(def);
  for (const child of def.children ?? []) panelDefs(child, result);
  for (const floating of def.floating ?? []) panelDefs(floating, result);
  return result;
}

function mouseEvent(button: unknown) {
  return {
    button: typeof button === "string" ? button : "left",
    pressed_button: typeof button === "string" ? button : "left",
    position: { x: 40, y: 12 },
    local_position: { x: 8, y: 8 },
    bounds: { origin: { x: 0, y: 0 }, size: { width: 120, height: 32 } },
    delta: { x: 0, y: 1 },
    click_count: 1,
    standard_click: true,
    modifiers: { shift: false, alt: false, control: false, platform: false },
  };
}

function eventArgs(event: RecordedEvent): unknown[] {
  if (event.name === "on_hover") return [true];
  return [mouseEvent(event.detail[0])];
}

function summarizeEffects(effects: HostEffect[]): string[] {
  return effects
    .filter((effect) => effect.kind !== "exec")
    .map((effect) => {
      const detail = effect.detail as Record<string, unknown> | null;
      if (effect.kind === "openOverlay")
        return `openOverlay(${String(detail?.mod)}${detail?.kind ? `, ${String(detail.kind)}` : ""})`;
      if (effect.kind === "run") return `run(${String(detail?.name)})`;
      if (effect.kind === "setShared") return `setShared(${String(detail?.key)})`;
      return effect.kind;
    })
    .filter((text, index, all) => all.indexOf(text) === index)
    .slice(0, 4);
}
