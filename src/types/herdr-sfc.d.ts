declare module "*.herdr" {
  const component: (props: Record<string, unknown>) => unknown;
  export default component;
  export const roles: Record<string, unknown>;
  export const entries: { mod: string; file: string; source: string }[];
}
