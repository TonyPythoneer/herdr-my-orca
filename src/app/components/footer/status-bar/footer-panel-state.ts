import { footerPanelState } from "@/app/stores/workspace/sidebar-projects-state";

export function footerPanelIsOpen(mod: string): boolean {
  return typeof footerPanelState(mod).get() === "string";
}

export function trackFooterPanel(mod: string, overlay: string): () => void {
  const state = footerPanelState(mod);
  state.set(overlay);
  return () => {
    if (state.get() === overlay) state.set(null);
  };
}
