declare module "*.herdr" {
  const component: (props?: Record<string, unknown>) => import("gpui-kit").NativeElement;
  export default component;
  export const roles: Record<string, unknown>;
  export const lazyRoles: Record<string, () => Promise<{ default: unknown }>>;
  export const entries: { mod: string; file: string; source: string }[];
}
