import {
  nextCommand as hostNextCommand,
  openOverlay as hostOpenOverlay,
  props as hostProps,
  run as hostRun,
} from "herdr";
import { coreCommand, roleCommand } from "@/settings/definitions/core-mod-command";
import { coreModRef, isCoreRole, readCoreRole } from "@/settings/definitions/core-mod-roles";
import {
  MOD__CONTEXT_MENU_ID,
  MOD__NEW_TAB_MENU_ID,
  MOD__PANE_HEADER_ID,
  MOD__SPLIT_MENU_ID,
} from "@/settings/definitions/mod-ids";

let coreRouting = false;

export function enableCoreRouting(): void {
  coreRouting = true;
}

const overlays = {
  [MOD__CONTEXT_MENU_ID]: { width: 240 },
  [MOD__NEW_TAB_MENU_ID]: { kind: "window", width: 288 },
  [MOD__PANE_HEADER_ID]: { kind: "popup", width: 300 },
  [MOD__SPLIT_MENU_ID]: { kind: "popup", width: 380, height: 420 },
} satisfies Record<string, Partial<Parameters<typeof hostOpenOverlay>[0]>>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function layoutWithCoreRoles(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(layoutWithCoreRoles);
  if (!isRecord(value)) return value;
  if (isCoreRole(value.mod))
    return { ...value, ...coreModRef(value.mod, isRecord(value.props) ? value.props : undefined) };
  return Object.fromEntries(
    Object.entries(value).map(([key, child]) => [key, layoutWithCoreRoles(child)]),
  );
}

function pointerAt(): { x: number; y: number } | undefined {
  const host = globalThis as unknown as { window?: { mouse_position(): { x: number; y: number } } };
  return host.window?.mouse_position();
}

export const openOverlay: typeof hostOpenOverlay = (spec) => {
  if (!coreRouting) return hostOpenOverlay(spec);
  const role = isCoreRole(spec.mod) ? spec.mod : undefined;
  const defaults =
    role && Object.hasOwn(overlays, role)
      ? Object.entries(overlays).find(([id]) => id === role)?.[1]
      : undefined;
  const at =
    role === MOD__NEW_TAB_MENU_ID && (spec.at === undefined || spec.at === "pointer")
      ? pointerAt()
      : undefined;
  return hostOpenOverlay({
    ...defaults,
    ...spec,
    ...(at ? { at } : {}),
    ...(role ? coreModRef(role, spec.props) : {}),
    ...(spec.layout ? { layout: layoutWithCoreRoles(spec.layout) } : {}),
  });
};

export const run: typeof hostRun = (name, args) => {
  if (!coreRouting) return args === undefined ? hostRun(name) : hostRun(name, args);
  if (name === "mod.open" && isCoreRole(args?.name)) {
    openOverlay({ mod: args.name });
    return null;
  }
  const target = args?.mod;
  if (isCoreRole(target)) {
    return hostRun(name, {
      ...args,
      ...coreModRef(target, isRecord(args?.props) ? args?.props : undefined),
    });
  }
  return args === undefined ? hostRun(coreCommand(name)) : hostRun(coreCommand(name), args);
};

export async function nextCommand(): Promise<string> {
  if (!coreRouting) return hostNextCommand();
  const input: unknown = hostProps();
  const role = readCoreRole(input);
  if (!role) return hostNextCommand();
  for (;;) {
    const payload = await hostNextCommand();
    if (payload === "focus") return payload;
    const command = roleCommand(role, payload);
    if (command !== undefined) return command;
  }
}
