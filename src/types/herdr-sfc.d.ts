declare module "*.herdr" {
  const component: (props?: Record<string, unknown>) => import("gpui-kit").NativeElement;
  export default component;
  export const roles: Record<string, unknown>;
  export const lazyRoles: Record<string, () => Promise<{ default: unknown }>>;
  export const entries: { mod: string; file: string; source: string }[];
}

declare module "@/devtools/ui/DevtoolsView.herdr" {
  const component: (
    props: import("@/devtools/ui/devtools-view.types").DevtoolsViewProps,
  ) => import("gpui-kit").NativeElement;
  export default component;
  export function escapeHtml(text: string): string;
  export const TREE_ROWS_PER_PAGE: number;
}
