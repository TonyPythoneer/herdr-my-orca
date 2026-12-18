declare module "@/devtools/components/DevtoolsView.herdr" {
  const component: (
    props: import("@/devtools/models/devtools-view.types").DevtoolsViewProps,
  ) => import("gpui-kit").NativeElement;
  export default component;
  export function escapeHtml(text: string): string;
}
