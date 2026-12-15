import type { LayoutProps } from "@/settings/layouts/jsx-runtime";

type LayoutElementProps = Omit<LayoutProps, "children" | "floating"> & {
  children?: unknown;
  floating?: unknown;
};

declare module "orca-native/jsx-runtime" {
  namespace JSX {
    interface IntrinsicElements {
      block: LayoutElementProps;
      column: LayoutElementProps;
      row: LayoutElementProps;
      stack: LayoutElementProps;
    }
  }
}
