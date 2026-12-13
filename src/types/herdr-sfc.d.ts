declare module "*.herdr" {
  const component: (props: Record<string, unknown>) => unknown;
  export default component;
}
