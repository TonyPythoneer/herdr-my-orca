import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { MAIN_LAYOUT } from "../../../config/layouts/main.js";
import { readCoreRole, type CoreRole } from "../../../config/definitions/core-mod-roles.js";
import { MOD__CORE_ID } from "../../../config/definitions/mod-ids.js";
import { isGroupedEntry, loadBuildEntries, loadSourceEntries } from "../deploy/build-manifests.js";
import {
  hiddenBlocks,
  isFixtureIdentity,
  PREVIEW_THEME,
  PREVIEW_VIEWPORT,
  previewContext,
  resetFixture,
  runHostCalls,
  storageCheckpoint,
  takeEffects,
  type HostEffect,
  type OverlayRequest,
} from "./host.js";
import { layoutTree, measureWidth, type Box, type Laid } from "./layout.js";
import {
  cleanValue,
  setEntityRenderer,
  toNode,
  type RecordedEvent,
  type RecordedNode,
} from "./record.js";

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
    pane?: { header?: { content?: { mod?: string; props?: unknown }; height?: number } };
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
  opener: { symbol: string; id: string | null; event: string; target: string } | null;
  frame: Laid;
  status: "complete" | "partial" | "failed";
  limits: string[];
};

type Mounted = {
  mod: string;
  props: unknown;
  active: Record<string, string>;
  shared: Map<string, unknown>;
  root: RecordedNode | null;
  cx: unknown;
  limits: string[];
};
type FreshMount = Pick<Mounted, "root" | "cx" | "shared">;
export type Opened = {
  request: OverlayRequest;
  opener: RecordedNode;
  event: RecordedEvent;
  shared: Map<string, unknown>;
};
export type Replay = { opened: Opened[]; failures: string[] };

const ROOT_LAYOUT = MAIN_LAYOUT as unknown as LayoutDef;
const MAIN_STACK = "main-content";
const NATIVE_TERMINAL_LIMIT = "host terminal content is native-only";
export const REPLAYED_EVENTS = new Set(["on_click", "on_mouse_down", "on_mouse_move"]);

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
  owner: { file: file ?? "src/config/layouts/main.ts", symbol, chain: [symbol] },
});

export function modSources(root: string): Map<string, string> {
  return new Map(
    loadBuildEntries(root)
      .filter((entry) => /^mods\/[^/]+\/main\.js$/.test(entry.output))
      .map((entry) => [entry.output.split("/")[1], entry.source]),
  );
}

function stackChild(def: LayoutDef, active: Record<string, string>): LayoutDef | undefined {
  return (
    def.children?.find((child) => child.id === (active[def.id] ?? def.active)) ?? def.children?.[0]
  );
}

function flexWeight(child: LayoutDef): number {
  return child.size?.px ? 0 : (child.size?.weight ?? 1);
}

function childShare(child: LayoutDef, total: number, fixed: number, weights: number): number {
  return (
    child.size?.px ??
    Math.max(child.min ?? 0, ((total - fixed) * (child.size?.weight ?? 1)) / (weights || 1))
  );
}

function resolveSlots(
  def: LayoutDef,
  box: Box,
  active: Record<string, string>,
  slots: Slot[],
): void {
  if (def.type === "stack") {
    const chosen = stackChild(def, active);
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
  const weights = children.reduce((sum, child) => sum + flexWeight(child), 0);
  let offset = 0;
  for (const child of children) {
    const share = childShare(child, total, fixed, weights);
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
  private readonly roleSources: Map<string, string>;
  private readonly surfaceKeys = new Set<string>();
  private readonly surfaceIds = new Set<string>();

  constructor(root: string) {
    this.root = root;
    this.sources = modSources(root);
    this.roleSources = new Map(
      loadSourceEntries(root)
        .filter(isGroupedEntry)
        .map(({ output, source }) => [output.split("/")[1], source]),
    );
  }

  private sourceOf(mod: string, props: unknown): string | null {
    const role: CoreRole | undefined = mod === MOD__CORE_ID ? readCoreRole(props) : undefined;
    return (role ? this.roleSources.get(role) : this.sources.get(mod)) ?? null;
  }

  async mount(
    mod: string,
    props: unknown,
    active: Record<string, string>,
    shared = new Map<string, unknown>(),
  ): Promise<Mounted> {
    resetFixture(props, active, shared);
    const mounted = { mod, props, active, shared };
    const source = this.sources.get(mod);
    if (!source)
      return {
        ...mounted,
        root: null,
        cx: null,
        limits: [`${mod} has no source entry in src/build-entries.json`],
      };
    const limits: string[] = [];
    let cx: unknown = null;
    const instantiate = (Class: new () => object, viewProps: unknown): object => {
      const view = new Class() as { init?: (p: unknown, c: unknown) => unknown };
      try {
        const started = view.init?.(viewProps ?? {}, cx);
        if (started instanceof Promise)
          started.catch((error: unknown) => limits.push(`init: ${errorText(error)}`));
      } catch (error) {
        limits.push(`init: ${errorText(error)}`);
      }
      return view;
    };
    cx = previewContext(instantiate);
    setEntityRenderer((instance) =>
      (instance as { render?: (c: unknown) => unknown }).render?.(cx),
    );
    try {
      const module = (await import(pathToFileURL(join(this.root, source)).href)) as {
        default: new () => object;
      };
      const { started: view } = await runHostCalls(
        () => instantiate(module.default, props) as { render(c: unknown): unknown },
      );
      const nodes = toNode(view.render(cx));
      const root = nodes.length === 1 ? nodes[0] : syntheticNode("div", mod, source, nodes);
      return { ...mounted, root, cx, limits };
    } catch (error) {
      return { ...mounted, root: null, cx, limits: [...limits, `render: ${errorText(error)}`] };
    }
  }

  private async replay(mounted: Mounted): Promise<Replay> {
    if (!mounted.root) return { opened: [], failures: [] };
    const restoreStorage = storageCheckpoint();
    try {
      return await replayEvents(mounted.root, () => {
        restoreStorage();
        return this.mount(mounted.mod, mounted.props, mounted.active);
      });
    } finally {
      restoreStorage();
    }
  }

  wrapSlot(def: LayoutDef, mounted: Mounted | null, box: Box): Laid {
    const mod = def.content?.mod ?? null;
    const file = mod ? this.sourceOf(mod, def.content?.props) : null;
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
      "src/config/layouts/main.ts",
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
    const content = def.content?.pane?.header?.content ?? def.content;
    return content?.mod ? { mod: content.mod, props: content.props ?? {} } : null;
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
    const appNode = syntheticNode("app", "application", "src/config/layouts/main.ts");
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
      source: "src/config/layouts/main.ts",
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
    for (const def of panelDefs(ROOT_LAYOUT)) {
      const active = activeFor(def.id);
      const slot = this.appSlots(active).find((item) => item.def.id === def.id);
      const target = this.slotMod(def);
      if (!target) continue;
      const mounted = await this.mount(target.mod, target.props, active);
      const box = slot ? { x: 0, y: 0, w: slot.box.w, h: slot.box.h } : this.floatingBox(mounted);
      const frame = this.wrapSlot(def, mounted, box);
      const id = `panels/${def.id}`;
      const { opened, failures } = await this.replay(mounted);
      const limits = [
        ...mounted.limits,
        ...failures,
        ...(def.content?.pane ? [NATIVE_TERMINAL_LIMIT] : []),
      ];
      entries.push({
        id,
        group: "panel",
        title: def.id,
        mod: target.mod,
        source: this.sourceOf(target.mod, target.props),
        parent: null,
        opener: null,
        frame,
        status: captureStatus(mounted.root, limits),
        limits,
      });
      surfaces.push(...(await this.surfacesFrom(opened, mounted.mod, id, active, 1)));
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

  private claimSurfaceId(opening: string, request: OverlayRequest): string | null {
    const key = `${opening}--${JSON.stringify(
      withoutFixtureIdentity(cleanValue([request.kind, request.width, request.props])),
    )}`;
    if (this.surfaceKeys.has(key)) return null;
    this.surfaceKeys.add(key);
    const base = `surfaces/${opening.replace(/[^a-zA-Z0-9-]+/g, "-")}`;
    let id = base;
    for (let ordinal = 2; this.surfaceIds.has(id); ordinal++) id = `${base}-${ordinal}`;
    this.surfaceIds.add(id);
    return id;
  }

  private async surfacesFrom(
    opened: Opened[],
    ownerMod: string,
    parent: string,
    active: Record<string, string>,
    depth: number,
  ): Promise<PreviewEntry[]> {
    const result: PreviewEntry[] = [];
    for (const { request, opener, event, shared } of opened) {
      const symbol = opener.owner?.symbol ?? ownerMod;
      const role = request.mod === MOD__CORE_ID ? readCoreRole(request.props) : undefined;
      const surfaceName = role ?? request.mod;
      const id = this.claimSurfaceId(`${surfaceName}--${symbol}--${event.name}`, request);
      if (!id) continue;
      const surface = await this.mount(request.mod, request.props ?? {}, active, shared);
      const replay = depth > 1 ? { opened: [], failures: [] } : await this.replay(surface);
      const width = surfaceWidth(request.width, surface.root);
      const frame = surfaceFrame(surface.root, request.mod, width);
      const limits = [
        `opened as ${request.kind ?? "overlay"}; anchor position is not captured`,
        ...surface.limits,
        ...replay.failures,
      ];
      result.push({
        id,
        group: "surface",
        title: `${surfaceName} ← ${symbol}`,
        mod: request.mod,
        source: this.sourceOf(request.mod, request.props),
        parent,
        opener: {
          symbol,
          id: opener.id ?? null,
          event: event.name + (event.detail.length ? `(${event.detail.join(", ")})` : ""),
          target: event.target,
        },
        frame,
        status: captureStatus(surface.root, [...surface.limits, ...replay.failures]),
        limits,
      });
      result.push(...(await this.surfacesFrom(replay.opened, request.mod, id, active, depth + 1)));
    }
    return result;
  }

  mainPages(): LayoutDef[] {
    const find = (def: LayoutDef): LayoutDef | null =>
      def.id === MAIN_STACK ? def : ((def.children ?? []).map(find).find(Boolean) ?? null);
    return find(ROOT_LAYOUT)?.children ?? [];
  }
}

function surfaceWidth(requested: OverlayRequest["width"], root: RecordedNode | null): number {
  if (typeof requested === "number") return requested;
  return root ? Math.min(720, measureWidth(root)) : 320;
}

function surfaceFrame(root: RecordedNode | null, mod: string, width: number): Laid {
  if (root) return layoutTree(root, { x: 0, y: 0, w: width, h: 0 }, PREVIEW_THEME.foreground, true);
  return layoutTree(
    syntheticNode("native", mod, null, [], `${mod} did not render`),
    { x: 0, y: 0, w: width, h: 60 },
    PREVIEW_THEME.muted,
  );
}

function panelDefs(def: LayoutDef, result: LayoutDef[] = []): LayoutDef[] {
  if (def.content) result.push(def);
  for (const child of def.children ?? []) panelDefs(child, result);
  for (const floating of def.floating ?? []) panelDefs(floating, result);
  return result;
}

function captureStatus(root: RecordedNode | null, gaps: string[]): PreviewEntry["status"] {
  if (!root) return "failed";
  return gaps.length ? "partial" : "complete";
}

export function withoutFixtureIdentity(value: unknown): unknown {
  if (typeof value === "string") return isFixtureIdentity(value) ? "<fixture>" : value;
  if (Array.isArray(value)) {
    const items = value.map(withoutFixtureIdentity);
    return items.length && items.every((item) => item === "<fixture>") ? "<fixture>" : items;
  }
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, withoutFixtureIdentity(item)]),
  );
}

export async function replayEvents(
  root: RecordedNode,
  mountFresh: () => Promise<FreshMount>,
): Promise<Replay> {
  const opened: Opened[] = [];
  const failures = new Map<string, number>();
  const fail = (event: RecordedEvent, reason: string) => {
    event.replay = "failed";
    event.observed = [reason];
    failures.set(reason, (failures.get(reason) ?? 0) + 1);
  };
  const queue: [RecordedNode, number[]][] = [[root, []]];
  for (const [node, path] of queue) {
    node.children.forEach((child, index) => queue.push([child, [...path, index]]));
    for (const [index, event] of node.events.entries()) {
      if (!REPLAYED_EVENTS.has(event.name)) continue;
      const fresh = await mountFresh();
      const twin = path.reduce<RecordedNode | undefined>(
        (current, step) => current?.children[step],
        fresh.root ?? undefined,
      )?.events[index];
      const failure =
        twin?.name === event.name && twin.target === event.target
          ? await runHandler(twin, eventArgs(event), fresh.cx)
          : "not replayed: the event is missing from a fresh mount";
      if (failure) fail(event, failure);
      else opened.push(...recordExecuted(node, event, fresh.shared));
    }
  }
  return {
    opened,
    failures: [...failures].map(
      ([reason, count]) => `event replay failed for ${count} handler(s): ${reason}`,
    ),
  };
}

function recordExecuted(
  opener: RecordedNode,
  event: RecordedEvent,
  shared: Map<string, unknown>,
): Opened[] {
  const { effects, overlays } = takeEffects();
  event.replay = "executed";
  event.observed = summarizeEffects(effects);
  return overlays
    .filter((request) => request?.mod)
    .map((request) => ({ request, opener, event, shared }));
}

async function runHandler(
  event: RecordedEvent,
  args: unknown[],
  cx: unknown,
): Promise<string | null> {
  takeEffects();
  let failure: string | null = "not replayed: the handler was still pending at the host step limit";
  try {
    await runHostCalls(() => {
      const result = event.handler(...args, cx);
      if (!(result instanceof Promise)) failure = null;
      else
        result.then(
          () => (failure = null),
          (error: unknown) => (failure = `throws: ${errorText(error)}`),
        );
    });
  } catch (error) {
    return `throws: ${errorText(error)}`;
  }
  return failure;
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
