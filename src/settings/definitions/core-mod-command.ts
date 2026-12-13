import { MOD__CORE_ID } from "@/settings/definitions/mod-ids";
import { isCoreRole, type CoreRole } from "@/settings/definitions/core-mod-roles";

function commandPrefix(role: CoreRole): string {
  return role.slice(MOD__CORE_ID.length + 1) + "--";
}

export function coreCommand(name: string): string {
  const dot = name.indexOf(".");
  if (dot < 0) return name;
  const role = name.slice(0, dot);
  if (!isCoreRole(role)) return name;
  return `${MOD__CORE_ID}.${commandPrefix(role)}${name.slice(dot + 1)}`;
}

export function roleCommand(role: CoreRole, payload: string): string | undefined {
  const prefix = commandPrefix(role);
  return payload.startsWith(prefix) ? payload.slice(prefix.length) : undefined;
}

export function isCoreCommand(name: string): boolean {
  const prefix = MOD__CORE_ID + ".";
  if (!name.startsWith(prefix)) return false;
  const payload = name.slice(prefix.length);
  const separator = payload.indexOf("--");
  return (
    separator > 0 &&
    isCoreRole(`${MOD__CORE_ID}-${payload.slice(0, separator)}`) &&
    payload.length > separator + 2
  );
}

export function shortcutMatchesAction(binding: string, command: string): boolean {
  return binding === command || binding === coreCommand(command);
}
