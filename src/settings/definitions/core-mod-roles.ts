import * as MOD_IDS from "@/settings/definitions/mod-ids";

type ModId = (typeof MOD_IDS)[keyof typeof MOD_IDS];
export type CoreRole = Exclude<ModId, typeof MOD_IDS.MOD__CORE_ID>;

export function isCoreRole(role: unknown): role is CoreRole {
  return role !== MOD_IDS.MOD__CORE_ID && Object.values(MOD_IDS).some((id) => id === role);
}

export function readCoreRole(input: unknown): CoreRole | undefined {
  if (typeof input !== "object" || input === null || !("role" in input)) return;
  return isCoreRole(input.role) ? input.role : undefined;
}

export function coreModRef(role: CoreRole, props?: Record<string, unknown>) {
  return { mod: MOD_IDS.MOD__CORE_ID, props: { ...props, role } };
}
